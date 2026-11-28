import "dotenv/config";
import express from "express";
import multer from "multer";
import * as sdk from "microsoft-cognitiveservices-speech-sdk";
import { spawn } from "node:child_process";

const {
  SPEECH_ENDPOINT,
  SPEECH_KEY,
  SPEECH_VOICE,
  SPEECH_LANGUAGE,
  SPEECH_LENGUAGE,
  PORT = 3000,
} = process.env;

if (!SPEECH_ENDPOINT || !SPEECH_KEY) {
  console.error("Faltan definir SPEECH_ENDPOINT y SPEECH_KEY en .env");
  process.exit(1);
}

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }, //15 MB
});

app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

function crearSpeechConfig() {
  return sdk.SpeechConfig.fromEndpoint(new URL(SPEECH_ENDPOINT), SPEECH_KEY);
}

//Texto -> Buffer WAV (en memoria)
function generarWavBuffer(texto, voz) {
  return new Promise((resolve, reject) => {
    const speechConfig = crearSpeechConfig();
    speechConfig.speechSynthesisVoiceName = voz;
    speechConfig.speechSynthesisOutputFormat =
      sdk.SpeechSynthesisOutputFormat.Riff16Khz16BitMonoPcm;

    const synthesizer = new sdk.SpeechSynthesizer(speechConfig, null);

    synthesizer.speakTextAsync(
      texto,
      (result) => {
        synthesizer.close();
        if (result.reason === sdk.ResultReason.SynthesizingAudioCompleted) {
          resolve(Buffer.from(result.audioData));
        } else {
          reject(new Error(result.errorDetails || "No se pudo sintetizar el audio"));
        }
      },
      (err) => {
        synthesizer.close();
        reject(new Error(String(err)));
      }
    );
  });
}

//Normaliza cualquier WAV a PCM 16 kHz, 16 bits, mono usando FFmpeg
function normalizarAPcm(wavBuffer) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const errores = [];

    const ffmpeg = spawn("ffmpeg", [
      "-loglevel", "error",
      "-i", "pipe:0",
      "-ar", "16000",
      "-ac", "1",
      "-f", "s16le",
      "pipe:1",
    ]);

    ffmpeg.stdout.on("data", (chunk) => chunks.push(chunk));
    ffmpeg.stderr.on("data", (data) => errores.push(data.toString()));
    ffmpeg.stdin.on("error", () => {});

    ffmpeg.on("error", (err) => {
      reject(new Error(`No se pudo ejecutar FFmpeg: ${err.message}`));
    });

    ffmpeg.on("close", (code) => {
      if (code === 0) {
        resolve(Buffer.concat(chunks));
      } else {
        reject(new Error(`FFmpeg no pudo procesar el audio: ${errores.join("")}`));
      }
    });

    ffmpeg.stdin.end(wavBuffer);
  });
}

// Buffer WAV -> Texto (reconocimiento continuo)
async function transcribirWavBuffer(wavBuffer, idioma) {
  const pcmBuffer = await normalizarAPcm(wavBuffer);

  return new Promise((resolve, reject) => {
    const speechConfig = crearSpeechConfig();
    speechConfig.speechRecognitionLanguage = idioma;

    const pushStream = sdk.AudioInputStream.createPushStream(
      sdk.AudioStreamFormat.getWaveFormatPCM(16000, 16, 1)
    );

    const arrayBuffer = pcmBuffer.buffer.slice(
      pcmBuffer.byteOffset,
      pcmBuffer.byteOffset + pcmBuffer.byteLength
    );
    pushStream.write(arrayBuffer);
    pushStream.close();

    const audioConfig = sdk.AudioConfig.fromStreamInput(pushStream);
    const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);

    const fragmentos = [];
    let finalizado = false;
    let errorDetectado = null;

    function terminar() {
      if (finalizado) return;
      finalizado = true;

      recognizer.stopContinuousRecognitionAsync(
        () => {
          recognizer.close();
          if (errorDetectado) {
            reject(new Error(errorDetectado));
          } else {
            resolve(fragmentos.join(" ").trim());
          }
        },
        (err) => {
          recognizer.close();
          reject(new Error(String(err)));
        }
      );
    }

    recognizer.recognized = (_sender, e) => {
      if (e.result.reason === sdk.ResultReason.RecognizedSpeech && e.result.text) {
        fragmentos.push(e.result.text);
      }
    };

    recognizer.canceled = (_sender, e) => {
      if (e.reason === sdk.CancellationReason.Error) {
        errorDetectado = e.errorDetails || "Error en el reconocimiento de voz";
      }
      terminar();
    };

    recognizer.sessionStopped = () => {
      terminar();
    };

    recognizer.startContinuousRecognitionAsync(
      () => {},
      (err) => {
        recognizer.close();
        reject(new Error(`Error al iniciar reconocimiento: ${err}`));
      }
    );
  });
}

// Endpoint 1: Texto -> WAV
app.post("/api/tts", async (req, res) => {
  try {
    const texto = req.body?.texto?.trim();
    const voz = req.body?.voz || SPEECH_VOICE || "es-PE-CamilaNeural";

    if (!texto) {
      return res.status(400).json({ error: "Debe ingresar un texto para sintetizar." });
    }

    const audioBuffer = await generarWavBuffer(texto, voz);

    res.set({
      "Content-Type": "audio/wav",
      "Content-Disposition": 'attachment; filename="voz.wav"',
    });
    res.send(audioBuffer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Endpoint 2: WAV -> Texto
app.post("/api/stt", upload.single("audio"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Debe subir un archivo WAV." });
    }

    const nombre = req.file.originalname.toLowerCase();
    if (!nombre.endsWith(".wav")) {
      return res.status(400).json({ error: "Solo se permiten archivos con extensión .wav." });
    }

    const idioma =
      req.body?.idioma || SPEECH_LANGUAGE || SPEECH_LENGUAGE || "es-PE";

    const texto = await transcribirWavBuffer(req.file.buffer, idioma);

    res.json({
      texto: texto || "No se reconoció voz en el archivo.",
      idioma,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor activo en http://localhost:${PORT}`);
});
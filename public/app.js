// Elementos TTS
const ttsTexto = document.getElementById("tts-texto");
const ttsVoz = document.getElementById("tts-voz");
const btnGenerar = document.getElementById("btn-generar");
const ttsEstado = document.getElementById("tts-estado");
const ttsResultado = document.getElementById("tts-resultado");
const ttsAudio = document.getElementById("tts-audio");
const btnDescargar = document.getElementById("btn-descargar");
const btnEnviarStt = document.getElementById("btn-enviar-stt");

// Elementos STT
const sttArchivo = document.getElementById("stt-archivo");
const sttPreview = document.getElementById("stt-preview");
const sttIdioma = document.getElementById("stt-idioma");
const btnTranscribir = document.getElementById("btn-transcribir");
const sttEstado = document.getElementById("stt-estado");
const sttResultado = document.getElementById("stt-resultado");
const btnCopiar = document.getElementById("btn-copiar");

let ultimoWavBlob = null;
let ultimaUrlTts = null;
let ultimaUrlPreview = null;

function mostrarEstado(el, mensaje, esError = false) {
  el.textContent = mensaje;
  el.classList.toggle("error", esError);
}

// 1. Texto -> WAV
btnGenerar.addEventListener("click", async () => {
  const texto = ttsTexto.value.trim();
  if (!texto) {
    mostrarEstado(ttsEstado, "Escribe un texto antes de generar.", true);
    return;
  }

  btnGenerar.disabled = true;
  mostrarEstado(ttsEstado, "Generando audio WAV...");

  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texto, voz: ttsVoz.value }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || "Error al generar el archivo WAV.");
    }

    ultimoWavBlob = await res.blob();
    if (ultimaUrlTts) URL.revokeObjectURL(ultimaUrlTts);
    ultimaUrlTts = URL.createObjectURL(ultimoWavBlob);

    ttsAudio.src = ultimaUrlTts;
    btnDescargar.href = ultimaUrlTts;
    ttsResultado.classList.remove("oculto");
    mostrarEstado(ttsEstado, "Audio WAV generado correctamente.");
  } catch (err) {
    mostrarEstado(ttsEstado, err.message, true);
  } finally {
    btnGenerar.disabled = false;
  }
});

// Enviar el WAV recién generado directamente al input de STT
btnEnviarStt.addEventListener("click", () => {
  if (!ultimoWavBlob) return;

  const archivo = new File([ultimoWavBlob], "voz.wav", { type: "audio/wav" });
  const dt = new DataTransfer();
  dt.items.add(archivo);
  sttArchivo.files = dt.files;

  actualizarPreviewStt(archivo);
  mostrarEstado(sttEstado, "Archivo voz.wav cargado desde TTS. Listo para transcribir.");
});

function actualizarPreviewStt(archivo) {
  if (ultimaUrlPreview) URL.revokeObjectURL(ultimaUrlPreview);
  if (!archivo) {
    sttPreview.classList.add("oculto");
    sttPreview.removeAttribute("src");
    return;
  }
  ultimaUrlPreview = URL.createObjectURL(archivo);
  sttPreview.src = ultimaUrlPreview;
  sttPreview.classList.remove("oculto");
}

sttArchivo.addEventListener("change", () => {
  actualizarPreviewStt(sttArchivo.files[0]);
});

// 2. WAV -> Texto
btnTranscribir.addEventListener("click", async () => {
  const archivo = sttArchivo.files[0];
  if (!archivo) {
    mostrarEstado(sttEstado, "Selecciona un archivo .wav primero.", true);
    return;
  }

  btnTranscribir.disabled = true;
  sttResultado.value = "";
  mostrarEstado(sttEstado, "Transcribiendo audio...");

  try {
    const formData = new FormData();
    formData.append("audio", archivo);
    formData.append("idioma", sttIdioma.value);

    const res = await fetch("/api/stt", {
      method: "POST",
      body: formData,
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Error al transcribir el audio.");
    }

    sttResultado.value = data.texto;
    mostrarEstado(sttEstado, "Transcripción completada.");
  } catch (err) {
    mostrarEstado(sttEstado, err.message, true);
  } finally {
    btnTranscribir.disabled = false;
  }
});

// Copiar transcripción
btnCopiar.addEventListener("click", async () => {
  if (!sttResultado.value) return;
  await navigator.clipboard.writeText(sttResultado.value);
  mostrarEstado(sttEstado, "Texto copiado al portapapeles.");
});
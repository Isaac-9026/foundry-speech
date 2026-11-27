import "dotenv/config"
import * as sdk from "microsoft-cognitiveservices-speech-sdk"

//Lectura de .env
const { SPEECH_ENDPOINT, SPEECH_KEY, SPEECH_VOICE } = process.env

if (!SPEECH_ENDPOINT || !SPEECH_KEY){
  console.error("Faltan definir parámetros de Foundry AI")
  process.exit(1)
}

//Creación (activación) del servicio
const speechConfig = sdk.SpeechConfig.fromEndpoint(
  new URL(SPEECH_ENDPOINT), SPEECH_KEY
)
speechConfig.speechSynthesisVoiceName = SPEECH_VOICE || "es-PE-CamilaNeural"

//Configuración previo a la generación
const audioConfig = sdk.AudioConfig.fromAudioFileOutput("salida.wav")
const synthesizer = new sdk.SpeechSynthesizer(speechConfig, audioConfig)

//Se generará en un archivo wav (ondas/sonido)
const texto = "Hola amigos, ¿cómo están?, espero nos podamos volver a encontrar ¡pidan permiso!"

//synthesizer.speakTextAsync(texto, () => {proceso}, () => {error})

synthesizer.speakTextAsync(texto, (result) => {
  if (result.reason === sdk.ResultReason.SynthesizingAudioCompleted){
    console.log("Audio generado, verifique salida.wav")
  }else{
    console.error("Error:", result.errorDetails)
  }
  synthesizer.close()
}, (error) => {
  console.error("Error en el servicio:", error)
  synthesizer.close()
})

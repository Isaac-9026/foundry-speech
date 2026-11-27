# foundry-speech

Pruebas de síntesis, transcripción y evaluación de pronunciación con Azure / Foundry Speech SDK en Node.js.

## Requisitos

- Node.js 18+
- [FFmpeg](https://ffmpeg.org/) instalado y disponible en el `PATH` (requerido para captura de micrófono con `dshow` en Windows en `deteccion.js` y `pronunciacion.js`)
- Recurso de Azure AI / Foundry Speech (clave y endpoint)

## Instalación

```bash
npm install
```

Copia `.env.example` a `.env` y completa tus credenciales:

```env
SPEECH_KEY=tu_clave
SPEECH_ENDPOINT=https://tu-recurso.cognitiveservices.azure.com/
SPEECH_VOICE=es-PE-CamilaNeural
SPEECH_LANGUAGE=es-ES
MIC_DEVICE=Nombre exacto de tu micrófono
PA_LANGUAGE=en-US
```

## Scripts disponibles

- `node genera-wav.js`: genera el archivo `salida.wav` a partir de texto (Text-to-Speech).
- `node leer-wav.js`: transcribe el audio de `salida.wav` a texto.
- `node deteccion.js`: reconocimiento de voz en tiempo real desde el micrófono.
- `node pronunciacion.js`: evaluación interactiva de pronunciación en inglés.

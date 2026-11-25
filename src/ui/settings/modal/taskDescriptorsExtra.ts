// ─────────────────────────────────────────────────────────
// SettingsModal — descriptores de tareas IA (etapas 5 a 8)
// ─────────────────────────────────────────────────────────

import type { UnifiedAiTaskDescriptor } from '@abdsynths/shared/components/copilot';

export function buildExtraTaskDescriptors(es: boolean): UnifiedAiTaskDescriptor[] {
  return [
    {
      id: 'denoise',
      title: es ? '5. Reduccion de Ruido y Restauracion' : '5. Noise Reduction & Restoration',
      description: es
        ? 'Supresion de soplo de cinta analogica y ruido estacionario de fondo.'
        : 'Suppresses tape hiss and stationary background noise.',
      options: [
        {
          value: 'dsp',
          label: es ? 'Algoritmico (Puerta Multibanda / Sustraccion)' : 'Algorithmic (Multiband Gate / Spectral)',
          hint: es ? 'Limpieza espectral determinista sin perdida de fase.' : 'Deterministic spectral noise suppression.',
        },
        {
          value: 'ai',
          label: es ? 'Denoise IA (DeepFilterNet 3 · ONNX)' : 'AI Denoise (DeepFilterNet 3 · ONNX)',
          hint: es ? 'Descarga compartida disponible; inferencia ONNX en preparacion.' : 'Shared weights download ready; ONNX inference pending.',
          comingSoon: true,
        },
        {
          value: 'bypass',
          label: es ? 'Desactivado / Crudo' : 'Disabled / Raw',
        },
      ],
    },
    {
      id: 'pitchAndSlicer',
      title: es ? '6. Seguimiento de Tono F0 y Slicer' : '6. F0 Pitch Tracking & Slicer',
      description: es
        ? 'Deteccion de nota raiz y alineacion automatica de transitorios.'
        : 'Root key detection and transient boundary slicing.',
      options: [
        {
          value: 'dsp',
          label: es ? 'Algoritmico (YIN/MPM + OpenVPI)' : 'Algorithmic (YIN/MPM + OpenVPI)',
          hint: es ? 'Detector hibrido F0 y corte por valles RMS.' : 'Hybrid F0 detector and RMS valley slicer.',
        },
        {
          value: 'ai',
          label: es ? 'Tracker Neuronal (Basic Pitch + Whisper-tiny)' : 'Neural Tracker (Basic Pitch + Whisper-tiny)',
          hint: es ? 'Pesos descargables; conector ONNX en preparacion.' : 'Downloadable weights; ONNX runtime wiring pending.',
          comingSoon: true,
        },
        {
          value: 'bypass',
          label: 'Bypass',
        },
      ],
    },
    {
      id: 'deEsser',
      title: es ? '7. De-Esser y Control de Sibilancia' : '7. De-Esser & High-Frequency Control',
      description: es
        ? 'Controla sibilancias entre 4.5 y 11 kHz antes del sobremuestreo.'
        : 'Tames sibilant bursts (4.5-11 kHz) prior to upsampling.',
      options: [
        {
          value: 'dsp',
          label: es ? 'Algoritmico (Division de Banda Dinamica)' : 'Algorithmic (Dynamic Band-Split)',
          hint: es ? 'Compresor sibilante de fase cero.' : 'Zero-phase split-band de-esser.',
        },
        {
          value: 'ai',
          label: es ? 'De-Harsh IA (DeepFilterNet 3)' : 'AI Spectral De-Harsh (DeepFilterNet 3)',
          hint: es ? 'Inferencia neuronal pendiente.' : 'Neural inference pending.',
          comingSoon: true,
        },
        {
          value: 'bypass',
          label: 'Bypass',
        },
      ],
    },
    {
      id: 'coverArtwork',
      title: es ? '8. Portada del Modelo (512x512 WebP)' : '8. Model Cover Artwork (512x512 WebP)',
      description: es
        ? 'Generacion automatica de caratula cuando el instrumento no tiene imagen propia.'
        : 'Automatic cover art synthesis when an instrument has no custom image.',
      options: [
        {
          value: 'procedural',
          label: es ? 'Procedural Acustico (DSP)' : 'Acoustic Procedural (DSP)',
          hint: es ? 'Sintesis local basada en espectro y timbre sin coste.' : 'Free local synthesis from spectrogram & timbre.',
        },
        {
          value: 'local-ai',
          label: es ? 'Difusion Local (SD-Turbo GPU)' : 'Local Diffusion (SD-Turbo GPU)',
          hint: es ? 'Generacion local de imagen en preparacion.' : 'Local GPU image generation pending.',
          comingSoon: true,
        },
        {
          value: 'cloud-ai',
          label: es ? 'Generacion Cloud (BYOK Imagen / FLUX / DALL-E)' : 'Cloud Artwork (BYOK Imagen / FLUX / DALL-E)',
          hint: es ? 'Conecta con OpenAI, Gemini, Replicate u OpenRouter usando tu clave.' : 'Calls OpenAI, Gemini, Replicate or OpenRouter with your BYOK key.',
        },
        {
          value: 'bypass',
          label: 'Bypass',
        },
      ],
    },
  ];
}

// ─────────────────────────────────────────────────────────
// SettingsModal — descriptores de tareas IA (etapas 1 a 4)
// ─────────────────────────────────────────────────────────

import type { UnifiedAiTaskDescriptor } from '@abdsynths/shared/components/copilot';

export function buildCoreTaskDescriptors(es: boolean): UnifiedAiTaskDescriptor[] {
  return [
    {
      id: 'masterWave',
      title: es ? '1. Estandar Master Wave (24-bit / 96 kHz)' : '1. Master Wave Standard (24-bit / 96 kHz)',
      description: es
        ? 'Sobremuestreo de alta fidelidad y reconstruccion armonica superior.'
        : 'High-fidelity sample rate conversion and upper harmonic reconstruction.',
      options: [
        {
          value: 'dsp',
          label: es ? 'Algoritmico (Sinc Polifasico DSP)' : 'Algorithmic (Polyphase Sinc DSP)',
          hint: es ? 'Determinista, fase coherente y latencia cero.' : 'Deterministic, phase-coherent, zero latency.',
        },
        {
          value: 'ai',
          label: es ? 'Extension Neuronal (Cloud / Replicate BYOK)' : 'Neural Extension (Cloud / Replicate BYOK)',
          hint: es ? 'Super-resolucion en la nube via Replicate API cuando hay clave BYOK configurada.' : 'Cloud super-resolution via Replicate API when a BYOK key is configured.',
        },
      ],
    },
    {
      id: 'separation',
      title: es ? '2. Separacion de Fuentes y De-Bleeding' : '2. Source Separation & De-Bleeding',
      description: es
        ? 'Aisla el instrumento solista si la grabacion tiene sangrado o reverberacion de sala.'
        : 'Isolates solo instrument from room bleed or accompaniment.',
      options: [
        {
          value: 'dsp',
          label: es ? 'Algoritmico (HPSS Mediana STFT)' : 'Algorithmic (STFT Median HPSS)',
          hint: es ? 'Separacion armonica/percusiva local determinista.' : 'Deterministic local harmonic/percussive separation.',
        },
        {
          value: 'ai',
          label: es ? 'Separador IA (HTDemucs v4 · GPU Local)' : 'AI Separator (HTDemucs v4 · Local GPU)',
          hint: es ? 'Inferencia neuronal HTDemucs en preparacion; hoy se usa HPSS.' : 'HTDemucs neural inference pending wiring; currently runs HPSS.',
          comingSoon: true,
        },
        {
          value: 'bypass',
          label: 'Bypass / Direct',
          hint: es ? 'Conservar senal original sin separacion.' : 'Keep original signal without separation.',
        },
      ],
    },
    {
      id: 'loopExpansion',
      title: es ? '3. Expansion Organica de Bucles Cortos' : '3. Organic Short Loop Expansion',
      description: es
        ? 'Extiende muestras cortas para sostener notas largas sin ciclos perceptibles.'
        : 'Extends short samples for natural sustain without audible cycling.',
      options: [
        {
          value: 'dsp',
          label: es ? 'Algoritmico (Ventana Circular + NCC)' : 'Algorithmic (Circular Window + NCC)',
          hint: es ? 'Correlacion cruzada en cruces por cero.' : 'Zero-crossing normalized cross-correlation.',
        },
        {
          value: 'ai',
          label: es ? 'Outpainting Neuronal (Replicate / Cloud BYOK)' : 'Neural Outpainting (Replicate / Cloud BYOK)',
          hint: es ? 'Continuacion generativa en la nube via Replicate BYOK.' : 'Generative continuation via Replicate Cloud BYOK.',
        },
      ],
    },
    {
      id: 'classifier',
      title: es ? '4. Parameter Set y Clasificador Acustico' : '4. Parameter Set & Acoustic Classifier',
      description: es
        ? 'Deteccion automatica del Parameter Set 0..9, familia y notas timbricas.'
        : 'Automatic Parameter Set 0..9 classification, family and timbral metadata.',
      options: [
        {
          value: 'dsp',
          label: es ? 'Algoritmico (Descriptores espectrales)' : 'Algorithmic (Spectral descriptors)',
          hint: es ? 'Centroide espectral, ataque logaritmico e inarmonicidad.' : 'Spectral centroid, log attack & inharmonicity.',
        },
        {
          value: 'ai',
          label: es ? 'Clasificador & Etiquetado IA (WebGPU / Cloud LLM)' : 'AI Classifier & Tagging (WebGPU / Cloud LLM)',
          hint: es ? 'Genera notas y etiquetas timbricas usando tu proveedor Cloud LLM BYOK.' : 'Generates timbral tags & notes using your Cloud LLM BYOK provider.',
        },
        {
          value: 'manual',
          label: es ? 'Seleccion Manual' : 'Manual Selection',
          hint: es ? 'Control manual 0..9 en el panel principal.' : 'Manual 0..9 selection in main process panel.',
        },
      ],
    },
  ];
}

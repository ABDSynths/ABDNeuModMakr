// ─────────────────────────────────────────────────────────
// Neuron Manual KB — loop editor, chopper, grabador, master wave y vista espectral
// Texto movido tal cual desde neuronManualKb.ts (oleada 2U).
// ─────────────────────────────────────────────────────────

import type { KbArticle } from '@abdsynths/shared/ai/kbSearch.ts';

export function toolArticles(isEs: boolean): KbArticle[] {
  return [
    // 15. EDITOR INTERACTIVO DE BUCLES (LOOP EDITOR)
    {
      id: 'kb-loop-editor',
      title: isEs ? 'Editor de Bucles (Quitar Clics, Cruce por Cero y Crossfade)' : 'Loop Editor (Remove Clicks, Zero-Crossing & Crossfade Seam)',
      tags: ['loop', 'bucle', 'sustain', 'sostenido', 'crossfade', 'fundido', 'cruces por cero', 'zero crossing', 'clic', 'chasquido', 'pop', 'costura', 'infinito', 'autoloop'],
      whatItMeans: isEs
        ? 'El Editor de Bucles permite hacer que una nota suene indefinidamente al mantener pulsada una tecla, eliminando chasquidos en el punto de unión mediante búsqueda de cruce por cero y fundido cruzado.'
        : 'The Loop Editor enables infinite sustain while holding a key, eliminating seam clicks via zero-crossing search and equal-power crossfading.',
      howToFixSteps: [
        isEs ? 'Abre el Editor de Bucles desde el botón Herramientas > Editor de Bucles de la tabla de zonas o desde Modelo > Herramientas > Editor de Bucles.' : 'Open the Loop Editor via Tools > Loop Editor in the zone table or Model > Tools > Loop Editor.',
        isEs ? 'Pulsa Buscar Bucle Óptimo (Auto-Find) usando el algoritmo NCC + Cruce por Cero para localizar automáticamente el tramo más estable.' : 'Click Auto-Find Loop using the NCC + Zero-Crossing algorithm to automatically locate the most stable sustain region.',
        isEs ? 'Si aún percibes un leve clic en la transición, sube el deslizador de Crossfade (fundido cruzado de potencia constante) y activa Preescucha con Bucle.' : 'If a slight click remains at the seam, increase the Crossfade slider and audition with Loop Playback enabled.',
        isEs ? 'Para aplicar bucles automáticos a todo el instrumento de una vez, usa Herramientas > Auto-Bucle en Todas las Zonas.' : 'To auto-loop all zones at once, use Tools > Auto-Loop All Zones.'
      ],
      uiTargets: [{ targetId: 'zone-inspector-loop-btn', label: isEs ? 'Abrir Editor de Bucles' : 'Open Loop Editor' }],
    },

    // 16. TROCEADOR DE AUDIO Y AUTO-SLICER (CHOPPER)
    {
      id: 'kb-audio-chopper',
      title: isEs ? 'Troceador de Audio y Auto-Slicer (Cortar Grabaciones Largas o Bucles REX2)' : 'Audio Chopper & Auto-Slicer (Slice Long Takes or REX2 Loops)',
      tags: ['chopper', 'troceador', 'trocear', 'cortar', 'dividir audio', 'slicer', 'autoslicer', 'rex', 'rex2', 'rx2', 'recycle', 'cue', 'transitorios', 'golpes', 'bateria', 'frase'],
      whatItMeans: isEs
        ? 'El Troceador (Audio Chopper) detecta automáticamente cada nota o golpe de percusión dentro de una grabación larga y reparte cada fragmento en su propia tecla MIDI.'
        : 'The Audio Chopper automatically detects individual notes or drum hits inside a long recording and maps each slice to its own MIDI key.',
      howToFixSteps: [
        isEs ? 'Abre Herramientas > Troceador / Auto-Slicer en la tabla de zonas o en el menú Modelo > Herramientas.' : 'Open Tools > Auto-Slicer in the zone table or Model > Tools.',
        isEs ? 'Ajusta el umbral de Sensibilidad de Transitorios o importa marcadores externos ReCycle (.rx2, .rex), SFZ o CUE.' : 'Adjust the Transient Sensitivity threshold or import external ReCycle (.rx2, .rex), SFZ, or CUE markers.',
        isEs ? 'También puedes capturar un tramo silencioso con Capturar Huella de Ruido para limpiar el fondo antes de repartir las rodajas al teclado.' : 'You can also capture a silent slice as a Noise Print to denoise before mapping slices to the keyboard.'
      ],
      uiTargets: [{ targetId: 'zone-inspector-chop-btn', label: isEs ? 'Abrir Troceador de Audio' : 'Open Audio Chopper' }],
    },

    // 17. GRABADORA DE AUDIO Y AUTOSAMPLER MIDI
    {
      id: 'kb-recorder-autosampler',
      title: isEs ? 'Grabadora de Estudio y AutoSampler MIDI (Grabar Micrófono o Sinte Externo)' : 'Studio Audio Recorder & MIDI AutoSampler (Record Mic or External Synth)',
      tags: ['grabar', 'grabadora', 'recorder', 'microfono', 'entrada', 'autosampler', 'clonar sinte', 'hardware externo', 'midi out', 'ruido', 'denoise', '32-bit'],
      whatItMeans: isEs
        ? 'Permite grabar directamente desde tu interfaz de audio en formato WAV 32-bit float con reducción de ruido espectral, o muestrear automáticamente un sintetizador hardware vía MIDI.'
        : 'Records directly from your audio interface in 32-bit float WAV with spectral noise reduction, or automatically samples external MIDI hardware synths.',
      howToFixSteps: [
        isEs ? 'Abre Herramientas > Grabadora de Audio en la tabla de zonas o en Modelo > Herramientas > Grabar Audio.' : 'Open Tools > Audio Recorder in the zone table or Model > Tools > Record Audio.',
        isEs ? 'Para clonar un sinte MIDI externo: selecciona el puerto MIDI Out, define el rango de notas (ej. C1 a C6 cada 3 semitonos) y las capas de velocidad, y pulsa Iniciar AutoSampler.' : 'To clone an external MIDI synth: select MIDI Out port, set note range and velocity layers, and click Start AutoSampler.'
      ],
      uiTargets: [{ targetId: 'zone-inspector-record-btn', label: isEs ? 'Abrir Grabadora / AutoSampler' : 'Open Recorder / AutoSampler' }],
    },

    // 18. ESTÁNDAR MASTER WAVE (24-BIT / 96 KHZ)
    {
      id: 'kb-master-wave',
      title: isEs ? 'Promoción a Master Wave (Audio Alta Resolución 24-bit / 96 kHz y BWE)' : 'Master Wave Promotion (24-bit / 96 kHz High-Res Audio & BWE)',
      tags: ['master wave', '96k', '96khz', '24bit', '24-bit', 'upsample', 'remuestreo', 'alta resolucion', 'hd', 'bwe', 'armónicos', 'estéreo', 'quad', 'surround'],
      whatItMeans: isEs
        ? 'Eleva las muestras del modelo al estándar de estudio 24-bit / 96.000 Hz con reconstrucción polifásica sinc, extensión de ancho de banda armónico (BWE) y preservación estéreo o Quad 4.0.'
        : 'Upgrades model samples to studio-grade 24-bit / 96,000 Hz using polyphase sinc resampling, harmonic bandwidth extension (BWE), and stereo/Quad 4.0 preservation.',
      howToFixSteps: [
        isEs ? 'Abre el Cajón de Zona (botón Editar Zona en la barra de la tabla o Ctrl+J) y desplázate a la sección Master Wave 24-bit / 96 kHz.' : 'Open the Zone Drawer (Edit Zone button or Ctrl+J) and scroll to the Master Wave 24-bit / 96 kHz section.',
        isEs ? 'Pulsa Mejorar Zona a Master Wave o Mejorar Todas las Zonas para promover todo el instrumento manteniendo los puntos de bucle libres de clics.' : 'Click Upgrade Zone to Master Wave or Upgrade All Zones to promote the entire instrument while preserving click-free loops.'
      ],
      uiTargets: [{ targetId: 'zone-inspector-mw-btn', label: isEs ? 'Configuración Master Wave' : 'Master Wave Settings' }],
    },

    // 19. VISOR ESPECTRAL Y COMPARATIVA A/B
    {
      id: 'kb-spectral-view',
      title: isEs ? 'Analizador Espectral 3D y Comparación en Vivo A/B (Original vs Resíntesis)' : '3D Spectral Analyzer & Live A/B Comparison (Original vs Resynthesis)',
      tags: ['espectro', 'spectral', 'analizador', 'visor', 'parciales', 'armonicos', 'a/b', 'comparar', 'original', 'procesada', 'resintesis', 'sonar', 'escuchar', 'ctrl+e'],
      whatItMeans: isEs
        ? 'El Visor Espectral muestra las trayectorias de hasta 64 parciales armónicos y permite conmutar en tiempo real entre el audio original (A) y el sonido resintetizado por el modelo (B).'
        : 'The Spectral View renders up to 64 harmonic partial trajectories and lets you toggle in real time between original audio (A) and model resynthesis (B).',
      howToFixSteps: [
        isEs ? 'Pulsa el botón Espectral / A-B en la barra de la tabla de zonas o el atajo Ctrl+E (Vista > Analizador Espectral).' : 'Click the Spectral / A-B button in the zone table toolbar or press Ctrl+E (View > Spectral Analyzer).',
        isEs ? 'En la Cinta de Zonas o en el panel espectral, alterna entre los botones A: Original y B: Procesada mientras tocas el teclado inferior.' : 'In the Zone Ribbon or spectral panel, switch between A: Original and B: Processed while playing the bottom keyboard.'
      ],
      uiTargets: [{ targetId: 'nav-spectral-btn', label: isEs ? 'Alternar Visor Espectral (Ctrl+E)' : 'Toggle Spectral View (Ctrl+E)' }],
    },

  ];
}

// ─────────────────────────────────────────────────────────
// Neuron Manual KB — modelos existentes, librería NeuronDB y modos
// Texto movido tal cual desde neuronManualKb.ts (oleada 2U).
// ─────────────────────────────────────────────────────────

import type { KbArticle } from '@abdsynths/shared/ai/kbSearch.ts';

export function libraryArticles(isEs: boolean): KbArticle[] {
  return [
    // 6. NAVEGADOR DE BANCOS NEURONDB Y AXIONIKDB
    {
      id: 'kb-neurondb-browser',
      title: isEs ? 'Navegador de Librería NeuronDB y AxionikDB (Ctrl+B)' : 'NeuronDB & AxionikDB Library Browser (Ctrl+B)',
      tags: ['banco', 'libreria', 'biblioteca', 'neurondb', 'axionikdb', 'explorar', 'buscar modelos', 'presets', 'sounds', 'coleccion', 'ctrl+b'],
      whatItMeans: isEs
        ? 'El cajón lateral de librería permite explorar todos los modelos instalados en tu disco local (NeuronDB y AxionikDB), escucharlos y cargarlos en un clic.'
        : 'The library drawer lets you browse all models installed on your local drive (NeuronDB and AxionikDB), audition them, and load them with one click.',
      howToFixSteps: [
        isEs ? 'Pulsa el icono de base de datos en la barra superior o el atajo Ctrl+B (Vista > Navegador de Banco NeuronDB).' : 'Click the database icon in the top bar or press Ctrl+B (View > NeuronDB Bank Browser).',
        isEs ? 'Para cambiar la ruta de tu carpeta de modelos en disco, usa Archivo > Configurar Carpeta de Librería NeuronDB o Ajustes (Ctrl+,).' : 'To change your local library folder path, use File > Configure NeuronDB Library Folder or Settings (Ctrl+,).'
      ],
      uiTargets: [{ targetId: 'nav-bank-btn', label: isEs ? 'Abrir Librería (Ctrl+B)' : 'Open Library (Ctrl+B)' }],
    },

    // 7. MODOS DE TRABAJO: CLÁSICO VS EXTENDIDO
    {
      id: 'kb-modes-classic-extended',
      title: isEs ? 'Diferencia entre Modo Clásico (Hardware 1:1) y Modo Extendido (HD Multi-Capa)' : 'Difference between Classic Mode (1:1 Hardware) & Extended Mode (HD)',
      tags: ['classic', 'clasico', 'extended', 'extendido', 'diferencia', 'modo', 'comparar', 'v2', 'capsula', 'neuronvs', 'axionikvs', 'hd', 'hardware'],
      whatItMeans: isEs
        ? 'El Modo Clásico mantiene compatibilidad estricta 1:1 con el sintetizador físico Hartmann Neuron de 2002; el Modo Extendido desbloquea las mejoras de alta definición para ABDAxionikVS.'
        : 'Classic Mode enforces strict 1:1 compatibility with the 2002 Hartmann Neuron hardware; Extended Mode unlocks high-definition capabilities for ABDAxionikVS.',
      howToFixSteps: [
        isEs ? 'Modo Clásico: Audio a 44.1 kHz, máximo 64 parciales armónicos, nombre ASCII de 11 caracteres, 1 dimensión de teclado (0..127 sin huecos) y hasta 2 capas de velocidad (Low/High).' : 'Classic Mode: 44.1 kHz audio, 64 partials max, 11-char ASCII name, contiguous 0..127 key splits, and up to 2 velocity layers (Low/High).',
        isEs ? 'Modo Extendido: Audio Master Wave 24-bit / 96 kHz, matriz 2D libre de Tecla x Velocidad, Round-Robin, envolvente espectral Bark, residuo estocástico DDSP, Surround Quad 4.0 y portada artística.' : 'Extended Mode: 24-bit / 96 kHz Master Wave, 2D Key x Velocity matrix, Round-Robin, Bark spectral envelope, DDSP stochastic residual, Quad 4.0 Surround, and cover art.'
      ],
      uiTargets: [{ targetId: 'process-working-mode', label: isEs ? 'Cambiar Modo de Trabajo' : 'Switch Working Mode' }],
    },

    // 8. TABLA DE ZONAS, CINTA 2D Y MAPEO CROMÁTICO VS BATERÍA GM
    {
      id: 'kb-zone-table-and-ribbon',
      title: isEs ? 'Mapeo de Teclas, Capas de Velocidad y Modo Batería General MIDI (GM Drum)' : 'Key Mapping, Velocity Splits & General MIDI Drum Mode (GM Drum)',
      tags: ['zonas', 'regiones', 'tabla', 'cinta', 'ribbon', 'mapear', 'dividir', 'partir', 'split', 'teclas', 'velocidad', 'velocity', 'bateria', 'drum', 'gm', 'cromatico', 'nota raiz', 'root key', 'afinacion', 'detune', 'volumen', 'pan'],
      whatItMeans: isEs
        ? 'La tabla central y la Cinta de Zonas (ZoneRibbon) muestran cómo se reparten tus muestras a lo largo del teclado MIDI (notas 0 C-2 a 127 G8) y por intensidad de pulsación (velocidad 1..127).'
        : 'The central table and ZoneRibbon display how your audio samples are distributed across the MIDI keyboard (0 C-2 to 127 G8) and velocity layers (1..127).',
      howToFixSteps: [
        isEs ? 'Añadir o Dividir Zona: Pulsa + Nueva Zona (tecla Insert) o arrastra los bordes verticales en la Cinta de Zonas inferior.' : 'Add or Split Zone: Click + New Zone (Insert key) or drag vertical borders in the lower Zone Ribbon.',
        isEs ? 'Eliminar Zona: Selecciona una fila y pulsa Eliminar Zona (tecla Supr/Delete); las zonas vecinas se expandirán para no dejar huecos.' : 'Delete Zone: Select a row and click Remove Zone (Delete key); neighbor zones expand automatically.',
        isEs ? 'Modo Cromático vs Mapa Batería GM: En la barra superior de la tabla, conmuta entre Cromático (instrumentos melódicos) y Mapa Batería GM (asigna cada golpe a su nota estándar General MIDI y detecta colisiones).' : 'Chromatic vs GM Drum Map: Use the toggle above the table to switch between pitched instruments and General MIDI Drum piece mapping.'
      ],
      uiTargets: [
        { targetId: 'workspace-zone-ribbon', label: isEs ? 'Cinta de Zonas 2D' : '2D Zone Ribbon' },
        { targetId: 'zone-inspector-split-btn', label: isEs ? 'Nueva Zona' : 'New Zone' }
      ],
    },

    // 9. COBERTURA MIDI Y REPARACIÓN DE HUECOS
    {
      id: 'kb-coverage-gaps',
      title: isEs ? 'Error de Cobertura MIDI: Huecos o Solapes en el Teclado (0..127)' : 'MIDI Coverage Error: Keyboard Gaps or Overlaps (0..127)',
      tags: ['cobertura', 'gaps', 'huecos', 'solapes', 'overlap', 'error', 'teclado', 'incompleto', 'auto-repair', 'reparar', 'arreglar', 'midi', '128 teclas'],
      whatItMeans: isEs
        ? 'El motor clásico de Hartmann exige que las 128 notas MIDI (de la nota 0 a la 127) estén cubiertas de forma continua sin notas vacías ni solapamientos.'
        : 'The classic Hartmann engine requires all 128 MIDI notes (0 through 127) to be contiguously covered without empty gaps or overlaps.',
      howToFixSteps: [
        isEs ? 'Haz clic en la píldora de cobertura de la barra superior o en Editar > Auto-Reparar Cobertura MIDI para que la aplicación estire los límites automáticamente.' : 'Click the top bar coverage pill or Edit > Auto-Repair MIDI Coverage to automatically stretch zone boundaries.',
        isEs ? 'También puedes editar manualmente Tecla Inf (lowKey) y Tecla Sup (highKey) directamente en la tabla de zonas.' : 'You can also manually edit Low Key and High Key directly in the zone table.'
      ],
      uiTargets: [{ targetId: 'btn-auto-repair', label: isEs ? 'Auto-Reparar Cobertura' : 'Auto-Repair Coverage' }],
    },

    // 10. AUTO-DETECCIÓN ACÚSTICA (PITCH F0 E INSTRUMENTO)
    {
      id: 'kb-acoustic-autodetect',
      title: isEs ? 'Detección Automática de Nota Raíz (Pitch F0) y Clasificación de Instrumento' : 'Automatic Root Pitch (F0) Detection & Instrument Classification',
      tags: ['f0', 'pitch', 'tono', 'nota', 'afinar', 'detectar', 'autodetectar', 'reconocer', 'frecuencia', 'cents', 'desafinacion', 'inteligencia acustica'],
      whatItMeans: isEs
        ? 'El motor DSP analiza cada muestra mediante autocorrelación YIN y descriptores espectrales para detectar su nota musical exacta (MIDI Root Key), desviación en cents y familia de instrumento.'
        : 'The DSP engine analyzes each sample using YIN autocorrelation and spectral descriptors to detect its exact MIDI Root Key, cent offset, and instrument family.',
      howToFixSteps: [
        isEs ? 'Al importar cualquier muestra, la detección de tono y sugerencia de Parameter Set se ejecuta automáticamente.' : 'When importing samples, pitch detection and Parameter Set recommendation run automatically.',
        isEs ? 'Para volver a analizar una zona concreta, abre el Cajón de Edición de Zona (icono de engranaje en la fila o Ctrl+J) y pulsa Auto-Detectar Tono y Set.' : 'To re-analyze a specific zone, open the Zone Editor Drawer (row gear icon or Ctrl+J) and click Auto-Detect Pitch & Set.'
      ],
      uiTargets: [{ targetId: 'process-param-set', label: isEs ? 'Ver Parameter Set' : 'View Parameter Set' }],
    },

  ];
}

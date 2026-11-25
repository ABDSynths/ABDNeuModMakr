// ─────────────────────────────────────────────────────────
// Neuron Manual KB — flujo de trabajo, asistente, sesiones e importación
// Texto movido tal cual desde neuronManualKb.ts (oleada 2U).
// ─────────────────────────────────────────────────────────

import type { KbArticle } from '@abdsynths/shared/ai/kbSearch.ts';

export function basicArticles(isEs: boolean): KbArticle[] {
  return [
    // 1. FLUJO DE TRABAJO Y PRIMEROS PASOS
    {
      id: 'kb-workflow-start',
      title: isEs ? '¿Cómo creo mi primer modelo? (Flujo de Trabajo Principal)' : 'How do I create my first model? (Core Workflow)',
      tags: ['workflow', 'inicio', 'primer', 'modelo', 'empezar', 'comenzar', 'pasos', 'flujo', 'crear', 'tutorial', 'start', 'guide', 'aplicacion', 'app', 'nuevo'],
      whatItMeans: isEs
        ? 'El proceso para crear un instrumento en ABDNeuModMakr se divide en 3 pasos sencillos: cargar muestras de audio, organizar las zonas en el teclado MIDI y generar el modelo espectral.'
        : 'Creating an instrument in ABDNeuModMakr follows 3 simple steps: load audio samples, arrange zones on the MIDI keyboard, and generate the spectral model.',
      howToFixSteps: [
        isEs ? 'Paso 1 (Cargar Audio): Usa el botón Asistente para Músicos (guiado) o ve a Archivo > Importación Inteligente Universal (Ctrl+I) para cargar WAV, AIFF, FLAC, SF2 o SFZ.' : 'Step 1 (Load Audio): Use the Musician Wizard or File > Universal Smart Import (Ctrl+I) to load WAV, AIFF, FLAC, SF2, or SFZ.',
        isEs ? 'Paso 2 (Mapear y Ajustar): Revisa en la tabla central y en la Cinta de Zonas que el teclado 0..127 esté cubierto sin huecos, y elige el Parameter Set (tipo de instrumento) y la Complejidad.' : 'Step 2 (Map & Tune): Verify full 0..127 keyboard coverage in the Zone Table and Ribbon, and select Parameter Set and Complexity.',
        isEs ? 'Paso 3 (Compilar y Guardar): Pulsa Generar Modelo Neuron (Ctrl+P) en el panel izquierdo para analizar el espectro y exportarlo a Cápsula del Tiempo (.zip), AxionikDB o sampler.' : 'Step 3 (Compile & Save): Click Generate Neuron Model (Ctrl+P) to run spectral analysis and export to Time Capsule (.zip), AxionikDB, or sampler.'
      ],
      uiTargets: [
        { targetId: 'nav-musician-wizard', label: isEs ? 'Abrir Asistente para Músicos' : 'Open Musician Wizard' },
        { targetId: 'nav-import-samples', label: isEs ? 'Importar Muestras' : 'Import Samples' },
        { targetId: 'process-start-btn', label: isEs ? 'Generar Modelo' : 'Generate Model' }
      ],
    },

    // 2. ASISTENTE PARA MÚSICOS
    {
      id: 'kb-musician-wizard',
      title: isEs ? 'Asistente para Músicos (Creación Guiada en 4 Pasos)' : 'Musician Wizard (4-Step Guided Creation)',
      tags: ['wizard', 'asistente', 'musicos', 'guiado', 'novato', 'paso a paso', 'facil', 'rapido', 'ayuda', 'automatico', 'ctrl+shift+w'],
      whatItMeans: isEs
        ? 'El Asistente para Músicos permite crear un modelo completo en 4 pasos sin necesidad de configurar parámetros técnicos de síntesis espectral.'
        : 'The Musician Wizard builds a complete model in 4 guided steps without requiring deep technical synthesis knowledge.',
      howToFixSteps: [
        isEs ? 'Paso 1 (Material): Graba con micrófono, muestrea un sinte externo o arrastra tus archivos de audio o bancos SF2/SFZ.' : 'Step 1 (Material): Record via mic, auto-sample hardware, or drop audio files / SF2 / SFZ banks.',
        isEs ? 'Paso 2 (Intención Musical): Elige qué familia de sonido buscas (Pad, Lead, Bajo, Teclado, Cuerda, Batería) y el asistente ajustará Parameter Set y Complejidad.' : 'Step 2 (Musical Intent): Pick your sound family (Pad, Lead, Bass, Keys, Strings, Drums) to auto-configure Parameter Set and Complexity.',
        isEs ? 'Paso 3 y 4 (Revisión y Destino): Escucha el resultado y guárdalo directamente en AxionikDB o descárgalo en ZIP.' : 'Steps 3 & 4 (Review & Export): Audition the result and save directly to AxionikDB or download as ZIP.'
      ],
      uiTargets: [{ targetId: 'nav-musician-wizard', label: isEs ? 'Asistente para Músicos' : 'Musician Wizard' }],
    },

    // 3. GESTIÓN DE SESIONES (.nmsession.json)
    {
      id: 'kb-session-management',
      title: isEs ? 'Guardar, Abrir y Reiniciar Proyecto o Sesión (.nmsession.json)' : 'Save, Open & Reset Project Session (.nmsession.json)',
      tags: ['sesion', 'proyecto', 'guardar', 'abrir', 'cargar', 'reiniciar', 'nuevo', 'borrar', 'empezar de cero', 'nmsession', 'json', 'ctrl+s', 'ctrl+o'],
      whatItMeans: isEs
        ? 'Una Sesión (.nmsession.json) guarda todo tu trabajo en curso (zonas, muestras cargadas, bucles y ajustes) para continuar editándolo más tarde sin perder nada.'
        : 'A Session (.nmsession.json) saves your entire work-in-progress (zones, audio samples, loops, and settings) so you can resume editing later.',
      howToFixSteps: [
        isEs ? 'Nueva Sesión: Ve a Archivo > Nueva Sesión (Reiniciar) para limpiar el proyecto actual y empezar desde cero.' : 'New Session: Go to File > New Session (Reset) to clear current work and start fresh.',
        isEs ? 'Guardar Sesión: Pulsa Ctrl+S (Archivo > Guardar > Guardar Sesión) o Ctrl+Shift+S para guardar con otro nombre.' : 'Save Session: Press Ctrl+S (File > Save > Save Session) or Ctrl+Shift+S to Save As.',
        isEs ? 'Abrir Sesión: Pulsa Ctrl+O (Archivo > Abrir Sesión) y selecciona tu archivo .nmsession.json.' : 'Open Session: Press Ctrl+O (File > Open Session) and select your .nmsession.json file.'
      ],
      uiTargets: [{ targetId: 'process-model-name', label: isEs ? 'Identidad del Proyecto' : 'Project Identity' }],
    },

    // 4. MÉTODOS DE IMPORTACIÓN DE AUDIO Y SAMPLERS
    {
      id: 'kb-import-methods',
      title: isEs ? 'Importar Audio, Carpetas, SoundFonts (SF2/SFZ) e Imágenes ISO/Akai' : 'Import Audio, Folders, SoundFonts (SF2/SFZ) & Akai/ISO Disks',
      tags: ['import', 'importar', 'cargar', 'meter', 'audio', 'wav', 'aiff', 'flac', 'mp3', 'ogg', 'sf2', 'sfz', 'soundfont', 'akai', 'iso', 'nki', 'kontakt', 'mpc', 'xpm', 'decentsampler', 'carpeta', 'nombre', 'ctrl+i', 'ctrl+n'],
      whatItMeans: isEs
        ? 'ABDNeuModMakr incluye un motor de importación universal capaz de leer muestras sueltas, carpetas organizadas por nota y bancos completos de samplers clásicos y modernos.'
        : 'ABDNeuModMakr features a universal import engine for loose audio files, note-named folders, and complete legacy or modern sampler banks.',
      howToFixSteps: [
        isEs ? 'Importación Inteligente Universal (Ctrl+I): Detecta automáticamente si entregas muestras WAV/AIFF/FLAC, paquetes ZIP o bancos multi-instrumento.' : 'Universal Smart Import (Ctrl+I): Automatically detects loose WAV/AIFF/FLAC files, ZIP archives, or multi-instrument banks.',
        isEs ? 'Importar por Nombre (Ctrl+N): Lee archivos con nomenclatura tipo Instrumento_C3_v127.wav y asigna automáticamente nota raíz, rango de teclas y velocidad.' : 'Import by Name (Ctrl+N): Parses filenames like Instrument_C3_v127.wav and auto-assigns root key, key range, and velocity.',
        isEs ? 'Importar Sampler / Imagen de Disco: En Archivo > Importar Formatos Específicos, carga directamente archivos .sf2, .sfz, Kontakt (.nki), Akai (.iso, .akp), Logic (.exs) o MPC (.xpm).' : 'Import Sampler / Disk Image: Under File > Import Specific Formats, load .sf2, .sfz, Kontakt (.nki), Akai (.iso, .akp), Logic (.exs), or MPC (.xpm).'
      ],
      uiTargets: [{ targetId: 'nav-import-samples', label: isEs ? 'Importar Muestras (Ctrl+I)' : 'Import Samples (Ctrl+I)' }],
    },

    // 5. IMPORTAR MODELOS EXISTENTES DE NEURON
    {
      id: 'kb-import-existing-models',
      title: isEs ? 'Abrir y Reconstruir Modelos Existentes (.model, .nmmodel o .zip)' : 'Open & Reconstruct Existing Models (.model, .nmmodel, or .zip)',
      tags: ['abrir modelo', 'importar modelo', 'model', 'nmmodel', 'zip', 'capsula', 'reconstruir', 'editar modelo', 'decompile', 'inverir', 'resintetizar'],
      whatItMeans: isEs
        ? 'Puedes abrir modelos antiguos del hardware Hartmann Neuron (<NNN>.model) o Cápsulas del Tiempo (.zip / .nmmodel) para inspeccionarlos, re-sintetizarlos o convertirlos.'
        : 'You can open legacy Hartmann Neuron hardware models (<NNN>.model) or Time Capsules (.zip / .nmmodel) to inspect, re-process, or convert them.',
      howToFixSteps: [
        isEs ? 'Desde Carpeta (<NNN>.model): Ve a Archivo > Importar Formatos Específicos > Importar Carpeta de Modelo y elige la carpeta que contiene Model.scape y Model.sphere.' : 'From Folder (<NNN>.model): Go to File > Import Specific Formats > Import Model Folder and select the directory containing Model.scape and Model.sphere.',
        isEs ? 'Desde Cápsula ZIP: Si el archivo incluye las muestras fuente (Capas 4 y 5), puedes pulsar Reprocesar desde Fuente Pura para recalcular el modelo con mayor resolución.' : 'From Time Capsule ZIP: If source audio layers are present, you can reprocess from purest source at higher resolution.'
      ],
      uiTargets: [{ targetId: 'nav-bank-btn', label: isEs ? 'Navegador NeuronDB' : 'NeuronDB Browser' }],
    },

  ];
}

// ─────────────────────────────────────────────────────────
// Neuron Manual KB — teclado/sequencer, metadatos, portadas, lote y AxionikDB
// Texto movido tal cual desde neuronManualKb.ts (oleada 2U).
// ─────────────────────────────────────────────────────────

import type { KbArticle } from '@abdsynths/shared/ai/kbSearch.ts';

export function exportArticles(isEs: boolean): KbArticle[] {
  return [
    // 20. TECLADO VIRTUAL MIDI, OCTAVAS Y SECUENCIADOR DE PRUEBA
    {
      id: 'kb-keyboard-and-sequencer',
      title: isEs ? 'Teclado MIDI Inferior, Cambio de Octavas y Secuenciador de Prueba (BPM)' : 'Bottom MIDI Keyboard, Octave Shift & Test Sequencer (BPM)',
      tags: ['teclado', 'piano', 'midi', 'tocar', 'sonar', 'probar', 'octava', 'oct+', 'oct-', 'secuenciador', 'seq', 'bpm', 'tempo', 'preescucha'],
      whatItMeans: isEs
        ? 'En la parte inferior dispones de un teclado MIDI interactivo de 128 notas y en la barra de tabla un secuenciador automático con control de BPM para probar el instrumento mientras editas.'
        : 'At the bottom is a 128-note interactive MIDI keyboard, and in the table bar a BPM test sequencer to audition the instrument hands-free while editing.',
      howToFixSteps: [
        isEs ? 'Haz clic o arrastra sobre las teclas del piano inferior, o toca con tu controlador MIDI USB conectado al navegador.' : 'Click or drag across the bottom piano keys, or play with your connected USB MIDI controller.',
        isEs ? 'Usa los botones OCT- y OCT+ a la derecha del teclado para desplazar el rango visible.' : 'Use the OCT- and OCT+ buttons on the right of the keyboard to shift the visible range.',
        isEs ? 'Pulsa el botón Seq junto al control de BPM en la barra de la tabla para reproducir un patrón de prueba continuo.' : 'Click the Seq button next to the BPM control in the table toolbar to play a continuous test pattern.'
      ],
      uiTargets: [{ targetId: 'workspace-keyboard-strip', label: isEs ? 'Teclado MIDI Inferior' : 'Bottom MIDI Keyboard' }],
    },

    // 21. METADATOS, ETIQUETAS Y PROVENIENCIA
    {
      id: 'kb-metadata-provenance',
      title: isEs ? 'Metadatos del Modelo, Autor, Licencia y Etiquetas de Búsqueda' : 'Model Metadata, Author, License & Search Tags',
      tags: ['metadatos', 'metadata', 'autor', 'author', 'licencia', 'tags', 'etiquetas', 'descripcion', 'nombre largo', 'proveniencia', 'origen', 'ctrl+m'],
      whatItMeans: isEs
        ? 'Permite documentar la autoría, licencia, categoría tímbrica, descripción e historial de origen (Provenance) dentro del paquete del modelo.'
        : 'Documents authorship, license, timbre category, description, and origin history (Provenance) inside the model package.',
      howToFixSteps: [
        isEs ? 'Haz clic en la tarjeta 3. Metadatos y Procedencia del panel izquierdo o abre Configurar Modelo (Ctrl+M) en la pestaña Metadatos.' : 'Click card 3. Metadata & Provenance in the left panel or open Model Settings (Ctrl+M) on the Metadata tab.',
        isEs ? 'Añade etiquetas (tags) e información de autor para catalogar el instrumento en AxionikDB.' : 'Add tags and author details to catalog the instrument in AxionikDB.'
      ],
      uiTargets: [{ targetId: 'process-model-name', label: isEs ? 'Editar Metadatos (Ctrl+M)' : 'Edit Metadata (Ctrl+M)' }],
    },

    // 22. PORTADAS Y ARTWORK (COVER GENERATOR)
    {
      id: 'kb-cover-artwork',
      title: isEs ? 'Generador de Portadas e Imagen del Modelo (cover.webp)' : 'Model Cover Artwork Generator (cover.webp)',
      tags: ['cover', 'portada', 'caratula', 'arte', 'artwork', 'imagen', 'foto', 'icono', 'webp', 'procedural', 'dall-e', 'imagen3'],
      whatItMeans: isEs
        ? 'Genera o adjunta una carátula cuadrada 512x512 en formato WebP para identificar visualmente el modelo en el navegador de bancos de ABDAxionikVS.'
        : 'Generates or attaches a 512x512 WebP cover image to visually identify the model in the ABDAxionikVS bank browser.',
      howToFixSteps: [
        isEs ? 'Haz clic en la tarjeta 4. Portada (Artwork) del panel izquierdo o ve a Modelo > Herramientas > Generador de Portadas.' : 'Click card 4. Cover Artwork in the left panel or go to Model > Tools > Cover Generator.',
        isEs ? 'Puedes generar arte algorítmico gratuito basado en el espectro de tu sonido (100% offline), subir una imagen desde tu disco o usar generación IA Cloud BYOK.' : 'Generate free algorithmic art from your sound spectrum (100% offline), upload a local image, or use Cloud BYOK AI generation.'
      ],
      uiTargets: [{ targetId: 'process-cover-box', label: isEs ? 'Abrir Generador de Portadas' : 'Open Cover Generator' }],
    },

    // 23. PROCESADOR POR LOTES (BATCH PROCESSOR)
    {
      id: 'kb-batch-processor',
      title: isEs ? 'Procesador por Lotes: Convertir Múltiples Carpetas o Bancos de Una Vez (Ctrl+Shift+B)' : 'Batch Processor: Convert Multiple Folders or Banks at Once (Ctrl+Shift+B)',
      tags: ['batch', 'lotes', 'masivo', 'cola', 'multiple', 'varios', 'automatizar', 'convertir muchos', 'bancos', 'ctrl+shift+b'],
      whatItMeans: isEs
        ? 'El Procesador por Lotes analiza directorios enteros con decenas de carpetas de muestras o bancos SoundFont y compila automáticamente una cola de modelos numerados.'
        : 'The Batch Processor scans full directory trees containing multiple sample folders or SoundFont banks and automatically compiles a queue of numbered models.',
      howToFixSteps: [
        isEs ? 'Abre el Procesador por Lotes con el icono de capas de la barra superior o pulsando Ctrl+Shift+B (Modelo > Creador de Modelos por Lotes).' : 'Open the Batch Processor via the top bar layers icon or press Ctrl+Shift+B (Model > Batch Model Creator).',
        isEs ? 'Arrastra una carpeta raíz o varios archivos SF2/ZIP, revisa la tabla de candidatos detectados y pulsa Procesar Cola.' : 'Drop a root directory or multiple SF2/ZIP files, review the detected candidates table, and click Process Queue.'
      ],
      uiTargets: [{ targetId: 'nav-batch-processor', label: isEs ? 'Abrir Procesador por Lotes' : 'Open Batch Processor' }],
    },

    // 24. COMPILAR, CÁPSULA DEL TIEMPO Y EXPORTACIÓN MULTI-DESTINO
    {
      id: 'kb-axionikdb-export',
      title: isEs ? 'Compilar Modelo, Cápsula del Tiempo (.zip), AxionikDB y Exportar a otros Samplers' : 'Compile Model, Time Capsule (.zip), AxionikDB & Export to Samplers',
      tags: ['compilar', 'generar', 'procesar', 'export', 'exportar', 'guardar modelo', 'axionikdb', 'capsula del tiempo', 'time capsule', 'zip', 'sfz', 'decentsampler', 'mpc', 'kontakt', 'aiff', 'formato dual', 'ctrl+p', 'ctrl+t', 'ctrl+shift+x'],
      whatItMeans: isEs
        ? 'Una vez listo el mapeo, puedes compilar el modelo espectral y guardarlo directamente en AxionikDB, empaquetarlo como Cápsula del Tiempo de 5 capas (.zip) o convertirlo a formatos de sampler estándar.'
        : 'Once mapped, you can compile the spectral model and save it directly to AxionikDB, package it as a 5-layer Time Capsule (.zip), or export to standard sampler formats.',
      howToFixSteps: [
        isEs ? 'Generar Modelo Neuron (Ctrl+P): Abre la ventana Preflight, verifica que no existan alertas, ejecuta la síntesis espectral y descarga el modelo.' : 'Generate Neuron Model (Ctrl+P): Opens Preflight validation, runs spectral synthesis, and exports the model.',
        isEs ? 'Elegir Destino de Exportación (Ctrl+Shift+X o botón Exportar): Permite enviar el instrumento a AxionikDB local, descargar Cápsula del Tiempo (.zip con Model.scape, Model.sphere, .nmmodel y muestras originales) o exportar a SFZ, DecentSampler, Akai MPC (.xpm) o AIFF clásico.' : 'Choose Export Destination (Ctrl+Shift+X or Export button): Send to local AxionikDB, download 5-layer Time Capsule (.zip), or export to SFZ, DecentSampler, Akai MPC (.xpm), or legacy AIFF.'
      ],
      uiTargets: [
        { targetId: 'process-start-btn', label: isEs ? 'Generar Modelo (Ctrl+P)' : 'Generate Model (Ctrl+P)' },
        { targetId: 'process-export-btn', label: isEs ? 'Destinos de Exportación' : 'Export Destinations' }
      ],
    },

  ];
}

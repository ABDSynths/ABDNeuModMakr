// ─────────────────────────────────────────────────────────
// Neuron Manual KB — parameter sets, complejidad, algoritmo y .scape/.sphere
// Texto movido tal cual desde neuronManualKb.ts (oleada 2U).
// ─────────────────────────────────────────────────────────

import type { KbArticle } from '@abdsynths/shared/ai/kbSearch.ts';

export function synthesisArticles(isEs: boolean): KbArticle[] {
  return [
    // 11. LOS 10 PARAMETER SETS CANÓNICOS
    {
      id: 'kb-parameter-sets',
      title: isEs ? '¿Qué Parameter Set (0..9) debo elegir para mi instrumento?' : 'Which Parameter Set (0..9) should I choose for my instrument?',
      tags: ['parameter set', 'conjunto', 'parametros', 'timbre', 'clasificacion', 'categoria', 'indices', 'cuerdas', 'pads', 'bajo', 'teclado', 'vientos', 'campanas', 'bateria', 'sfx'],
      whatItMeans: isEs
        ? 'El Parameter Set (0 a 9) define qué características acústicas controlarán los ejes X/Y de los joysticks Scape (excitación) y Sphere (resonador) en el sintetizador.'
        : 'The Parameter Set (0 to 9) defines which acoustic traits are mapped to the X/Y axes of the Scape (excitation) and Sphere (resonator) sticks.',
      howToFixSteps: [
        isEs ? '0 (Synth & Neutral): Ondas electrónicas, leads analógicos y timbres puros.' : '0 (Synth & Neutral): Electronic waves, analog leads, and pure timbres.',
        isEs ? '1 (Strings / Winds & Brass) y 5 (Winds & Voice): Cuerdas frotadas, metales, maderas y coros/voces.' : '1 (Strings / Winds & Brass) & 5 (Winds & Voice): Bowed strings, brass, woodwinds, and vocals.',
        isEs ? '2 (Keyboards), 3 (Plucked) y 4 (Bass): Pianos/órganos, guitarras/arpas pulsadas y bajos acústicos o sintéticos.' : '2 (Keyboards), 3 (Plucked) & 4 (Bass): Pianos/organs, plucked guitars/harps, and basses.',
        isEs ? '6 (Pads & Textures), 7 (Mallets & Bells), 8 (Drums & Loops) y 9 (SFX): Atmósferas evolutivas, percusión tonal/campanas, ritmos y efectos especiales.' : '6 (Pads & Textures), 7 (Mallets & Bells), 8 (Drums & Loops) & 9 (SFX): Evolving pads, bells, rhythm loops, and sound effects.'
      ],
      uiTargets: [{ targetId: 'process-param-set', label: isEs ? 'Configurar Parameter Set' : 'Configure Parameter Set' }],
    },

    // 12. COMPLEJIDAD Y PROFUNDIDAD DE TRAMAS (recDepth)
    {
      id: 'kb-complexity-recdepth',
      title: isEs ? 'Complejidad Espectral (Niveles 1..10) y Tramas Temporales (recDepth)' : 'Spectral Complexity (Levels 1..10) & Frame Depth (recDepth)',
      tags: ['complexity', 'complejidad', 'recdepth', 'tramas', 'frames', 'resolucion', 'calidad', 'memoria', 'tamano', 'evolucion'],
      whatItMeans: isEs
        ? 'La Complejidad (1 a 10) determina cuántas instantáneas espectrales en el tiempo (de 1 a 64 tramas: [1, 4, 8, 12, 16, 24, 32, 42, 54, 64]) se almacenan para recrear la evolución del sonido.'
        : 'Complexity (1 to 10) sets how many temporal spectral snapshots (1 to 64 frames: [1, 4, 8, 12, 16, 24, 32, 42, 54, 64]) are stored to capture sound evolution.',
      howToFixSteps: [
        isEs ? 'Complejidad Baja (1..4, 1 a 12 tramas): Ideal para percusión seca, golpes cortos o ondas estáticas; genera modelos muy ligeros.' : 'Low Complexity (1..4, 1 to 12 frames): Ideal for dry percussion, one-shots, or static waves; yields compact models.',
        isEs ? 'Complejidad Media (5..7, 16 a 32 tramas): Equilibrio recomendado para pianos, guitarras, bajos y metales.' : 'Medium Complexity (5..7, 16 to 32 frames): Recommended balance for pianos, guitars, basses, and brass.',
        isEs ? 'Complejidad Alta (8..10, 42 a 64 tramas): Máximo detalle para pads complejos, texturas cambiantes y muestras largas.' : 'High Complexity (8..10, 42 to 64 frames): Maximum detail for evolving pads, textures, and long samples.'
      ],
      uiTargets: [{ targetId: 'process-complexity', label: isEs ? 'Ajustar Complejidad' : 'Adjust Complexity' }],
    },

    // 13. MOTOR DSP: CLÁSICO (NASAnalysis 1:1) VS ENHANCED HD
    {
      id: 'kb-dsp-algorithm',
      title: isEs ? 'Motor de Análisis DSP: Clásico (NASAnalysis 1:1) vs Mejorado (Enhanced)' : 'DSP Analysis Engine: Classic (NASAnalysis 1:1) vs Enhanced',
      tags: ['dsp', 'algoritmo', 'nasanalysis', 'legacy', 'enhanced', 'mejorado', 'analisis', 'parciales', 'resintesis', 'fidelidad'],
      whatItMeans: isEs
        ? 'Permite elegir entre la réplica matemática exacta de la librería NASAnalysis.dll original de 2002 o el algoritmo mejorado con seguimiento de fase y resolución extendida.'
        : 'Lets you choose between the exact mathematical replica of the 2002 NASAnalysis.dll or the enhanced algorithm with phase tracking and extended resolution.',
      howToFixSteps: [
        isEs ? 'Haz clic en la tarjeta 2. Motor de Resíntesis del panel izquierdo o pulsa Ctrl+M (Configurar Modelo > Articulación y Síntesis).' : 'Click card 2. Resynthesis Engine in the left panel or press Ctrl+M (Model Settings > Articulation & Synthesis).',
        isEs ? 'Usa Clásico (Legacy) si buscas el carácter granulado original del hardware Neuron; usa Mejorado (Enhanced) para transitorios más limpios y menor ruido de fase.' : 'Use Classic (Legacy) for authentic vintage Neuron grain; use Enhanced for cleaner transients and lower phase noise.'
      ],
      uiTargets: [{ targetId: 'process-dsp-algo', label: isEs ? 'Configurar Motor DSP' : 'Configure DSP Engine' }],
    },

    // 14. CONCEPTO SCAPE, SPHERE Y SOUND
    {
      id: 'kb-scape-vs-sphere',
      title: isEs ? '¿Qué son Model.scape, Model.sphere y Sound.script en Hartmann Neuron?' : 'What are Model.scape, Model.sphere & Sound.script in Hartmann Neuron?',
      tags: ['scape', 'sphere', 'sound', 'script', 'snddat', 'diferencia', 'estructura', 'archivos', 'hartmann', 'excitador', 'resonador'],
      whatItMeans: isEs
        ? 'Hartmann Neuron separa cada instrumento en el Modelo acústico (dividido en excitador .scape y resonador .sphere) y el preset de articulación (.sound).'
        : 'Hartmann Neuron separates each instrument into the acoustic Model (split into .scape exciter and .sphere resonator) and the articulation preset (.sound).',
      howToFixSteps: [
        isEs ? 'Model.scape: Contiene los parámetros de cómo se produce el sonido (ataque, soplo, golpe, contenido inarmónico y evolución temporal).' : 'Model.scape: Holds excitation parameters (attack, breath, strike, inharmonicity, and temporal evolution).',
        isEs ? 'Model.sphere: Contiene la respuesta resonante del cuerpo acústico (tamaño de cavidad, formantes y brillo espectral).' : 'Model.sphere: Holds resonant body response (cavity size, formants, and spectral brightness).',
        isEs ? 'Sound / SndDat: Define la posición de los joysticks Silver Stick, filtros, LFOs y efectos que modulan el modelo.' : 'Sound / SndDat: Defines Silver Stick positions, filters, LFOs, and effects modulating the model.'
      ],
    },

  ];
}

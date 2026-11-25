import { resolvePipelineStepExecutionBadge } from '../../ai/aiHonesty.ts';
import type { PipelineChecklistSelection } from '../../types.ts';
import type { BuildPipelineChecklistInput, PipelineStepDescriptor } from './typesAndDefaults.ts';

export function buildPhase2And3Rows(
  input: BuildPipelineChecklistInput,
  sel: PipelineChecklistSelection
): PipelineStepDescriptor[] {
  const isClassic = input.workingMode === 'classic';
  const isDrum = input.keyMappingMode === 'drum';
  const phase2 = 'FASE 2 — Clasificación Acústica y Modelo Classic (04_classic_enhanced)';
  const phase3 = 'FASE 3 — Modelo Extended Resinator 2, Carátula IA y Cápsula del Tiempo';

  return [
    {
      id: 'acousticClassifier',
      stepNumber: 10,
      phase: 2,
      phaseTitle: phase2,
      title: 'Clasificación Acústica Automática y Parameter Set (0..9)',
      description:
        'Identifica la familia acústica del instrumento y selecciona el Parameter Set óptimo para Scape y Sphere.',
      mandatory: false,
      enabled: true,
      checked: Boolean(sel.steps.acousticClassifier),
      alreadyProcessedCount: 0,
      pendingCount: input.totalModelsCount,
      engineBadge: resolvePipelineStepExecutionBadge('acousticClassifier', input.engineCtx),
    },
    {
      id: 'enhanceClassicModel',
      stepNumber: 11,
      phase: 2,
      phaseTitle: phase2,
      title: 'Mejorar Modelo Vintage / Classic (Enhanced Spectral DSP)',
      description:
        'Aplica separación armónico-percusiva HPSS, suavizado temporal de trayectorias y puerta de ruido sobre los 64 parciales (desmárcalo para usar el algoritmo Legacy 2001 crudo).',
      mandatory: false,
      enabled: true,
      checked: Boolean(sel.steps.enhanceClassicModel),
      alreadyProcessedCount: 0,
      pendingCount: input.totalModelsCount,
      engineBadge: resolvePipelineStepExecutionBadge('enhanceClassicModel', input.engineCtx),
    },
    {
      id: 'compileClassicModel',
      stepNumber: 12,
      phase: 2,
      phaseTitle: phase2,
      title: 'Generar Modelo Classic (.scape + .sphere + map.script a 64 parciales)',
      description:
        'Compila los binarios IEEE-754 a 44.1 kHz compatibles con el hardware Hartmann Neuron, NeuronVS y modo Classic.',
      mandatory: isClassic,
      enabled: true,
      checked: isClassic ? true : Boolean(sel.steps.compileClassicModel),
      conditionBadge: isClassic ? 'OBLIGATORIO EN CLASSIC' : 'COMPATIBILIDAD DUAL (04_classic_enhanced)',
      alreadyProcessedCount: 0,
      pendingCount: input.totalModelsCount,
      engineBadge: resolvePipelineStepExecutionBadge('compileClassicModel', input.engineCtx),
    },
    {
      id: 'compileExtendedResinator2',
      stepNumber: 13,
      phase: 3,
      phaseTitle: phase3,
      title: isDrum
        ? 'Generar Modelo Expanded / Resinator 2 (Topología Drum Kit Per-Key + Transitorio Híbrido)'
        : 'Generar Modelo Expanded / Resinator 2 (Superficie Continua 2D + 32..256 Parciales)',
      description: isClassic
        ? 'Deshabilitado en modo Classic. Cambia a modo EXTENDED para compilar axionik-expanded.json con el nuevo motor Resinator 2.'
        : isDrum
          ? 'Compila 05_extended_model/axionik-expanded.json con topología discreta por tecla (sin mezclar timbres entre pads), micro-transitorio PCM en fase, residuo DDSP y tempoSync.'
          : 'Compila 05_extended_model/axionik-expanded.json con Superficie Espectral Unificada (Pitch × Velocity), 32..256 parciales adaptativos, 24 bandas Formant Bark, residuo DDSP y shapers.',
      mandatory: !isClassic,
      enabled: !isClassic,
      checked: !isClassic,
      conditionBadge: isClassic ? 'SOLO MODO EXTENDED' : 'OBLIGATORIO EN EXTENDED',
      alreadyProcessedCount: 0,
      pendingCount: isClassic ? 0 : input.totalModelsCount,
      engineBadge: resolvePipelineStepExecutionBadge('compileExtendedResinator2', input.engineCtx),
    },
    {
      id: 'generateCoverArtwork',
      stepNumber: 14,
      phase: 3,
      phaseTitle: phase3,
      title: 'Generar Carátula del Modelo (cover.webp 512×512)',
      description: isClassic
        ? 'Exclusivo de paquetes Extended / AxionikDB (los slots Classic 000..511 no almacenan portada WebP).'
        : input.hasExistingCoverArtwork && !input.isBatchMode
          ? 'El modelo ya tiene una carátula asignada. Márcalo solo si deseas regenerarla automáticamente.'
          : 'Genera la portada 512×512 WebP acorde al instrumento y categoría acústica usando el motor configurado.',
      mandatory: false,
      enabled: !isClassic,
      checked: isClassic ? false : Boolean(sel.steps.generateCoverArtwork),
      conditionBadge: isClassic
        ? 'SOLO MODO EXTENDED'
        : input.hasExistingCoverArtwork && !input.isBatchMode
          ? 'YA TIENE CARÁTULA'
          : undefined,
      alreadyProcessedCount: input.hasExistingCoverArtwork && !input.isBatchMode ? 1 : 0,
      pendingCount: isClassic ? 0 : input.totalModelsCount,
      engineBadge: resolvePipelineStepExecutionBadge('generateCoverArtwork', input.engineCtx),
    },
    {
      id: 'packageTimeCapsule',
      stepNumber: 15,
      phase: 3,
      phaseTitle: phase3,
      title: 'Empaquetar Cápsula del Tiempo (5 Capas) y Guardar en Destino',
      description:
        'Ensambla 01_raw_source, 02_legacy_original, 03_enhanced_audio, 04_classic_enhanced y 05_extended_model con manifest.json y provenance.json.',
      mandatory: true,
      enabled: true,
      checked: true,
      conditionBadge: 'OBLIGATORIO',
      alreadyProcessedCount: 0,
      pendingCount: input.totalModelsCount,
      engineBadge: resolvePipelineStepExecutionBadge('packageTimeCapsule', input.engineCtx),
    },
  ];
}

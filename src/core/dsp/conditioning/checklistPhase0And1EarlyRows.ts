import { resolvePipelineStepExecutionBadge } from '../../ai/aiHonesty.ts';
import type { PipelineChecklistSelection } from '../../types.ts';
import {
  countSampleFlag,
  type BuildPipelineChecklistInput,
  type PipelineStepDescriptor,
} from './typesAndDefaults.ts';

export function buildPhase0And1EarlyRows(
  input: BuildPipelineChecklistInput,
  sel: PipelineChecklistSelection
): PipelineStepDescriptor[] {
  const isClassic = input.workingMode === 'classic';
  const isDrum = input.keyMappingMode === 'drum';
  const phase0 = 'FASE 0 — Validación de Mapa MIDI y Capas';
  const phase1 = 'FASE 1 — Restauración y Preparación de Audio Base (Pre-DSP)';

  const cReconstruct = countSampleFlag(
    input.sampleNames,
    input.sampleProcessingFlags,
    'reconstructedFromClassic'
  );
  const cSep = countSampleFlag(input.sampleNames, input.sampleProcessingFlags, 'stemSeparated');
  const cTrim = countSampleFlag(input.sampleNames, input.sampleProcessingFlags, 'silenceTrimmed');
  const cDeEss = countSampleFlag(input.sampleNames, input.sampleProcessingFlags, 'deEssed');

  return [
    {
      id: 'coverageMidi',
      stepNumber: 1,
      phase: 0,
      phaseTitle: phase0,
      title: isDrum
        ? 'Extensión de Cobertura MIDI (0..127) en Drum Map'
        : 'Revisión de Cobertura MIDI (0..127) y Proyección de Velocidades',
      description:
        isClassic && !isDrum
          ? 'Obligatorio en Modo Classic Cromático: los 341 modelos originales de Hartmann Neuron (map.script) exigen cubrir 0..127 sin huecos y proyectar a 2 capas de velocidad (Low 1..63 / High 64..127).'
          : isDrum
            ? 'En un Drum Map / Percusión no es obligatorio cubrir las 128 teclas: desmarcado conserva exactamente los pads asignados; márcalo solo si deseas estirar los golpes extremos hasta 0 y 127.'
            : 'En Modo Extended Cromático no es obligatorio estirar las notas extremas (la Superficie Espectral Continua calibra todo el rango); márcalo si deseas estirar la primera y última región hasta 0 y 127.',
      mandatory: isClassic && !isDrum,
      enabled: true,
      checked: isClassic && !isDrum ? true : Boolean(sel.steps.coverageMidi),
      conditionBadge:
        isClassic && !isDrum
          ? 'OBLIGATORIO EN CLASSIC CROMÁTICO'
          : isDrum
            ? 'NO REQUERIDO EN DRUM MAP (OPCIONAL)'
            : 'OPCIONAL EN EXTENDED CROMÁTICO',
      alreadyProcessedCount: 0,
      pendingCount: input.totalModelsCount,
      engineBadge: resolvePipelineStepExecutionBadge('coverageMidi', input.engineCtx),
    },
    {
      id: 'reconstructFromClassic',
      stepNumber: 2,
      phase: 1,
      phaseTitle: phase1,
      title: 'Obtener onda base desde Modelo Classic (02_legacy_original → PCM)',
      description:
        'Sintetiza audio WAV a partir de los parciales .scape/.sphere cuando el proyecto proviene de un modelo vintage sin muestras WAV originales.',
      mandatory: input.hasLegacyClassicOnlySources && !isClassic,
      enabled: input.hasLegacyClassicOnlySources,
      checked: input.hasLegacyClassicOnlySources
        ? Boolean(sel.steps.reconstructFromClassic || !isClassic)
        : false,
      conditionBadge: input.hasLegacyClassicOnlySources
        ? 'FUENTE .MODEL DETECTADA'
        : 'YA TIENE MUESTRAS WAV',
      sampleLedgerBadge: input.hasLegacyClassicOnlySources ? cReconstruct.badge : undefined,
      alreadyProcessedCount: cReconstruct.done,
      pendingCount: input.hasLegacyClassicOnlySources ? cReconstruct.pending : 0,
      engineBadge: resolvePipelineStepExecutionBadge('reconstructFromClassic', input.engineCtx),
    },
    {
      id: 'sourceSeparation',
      stepNumber: 3,
      phase: 1,
      phaseTitle: phase1,
      title: 'Aislamiento de Fuente y De-Bleeding (Separación de Stems)',
      description:
        'Aísla el instrumento principal o limpia sangrado acústico de sala antes de recortar y analizar.',
      mandatory: false,
      enabled: true,
      checked: Boolean(sel.steps.sourceSeparation),
      sampleLedgerBadge: cSep.badge,
      alreadyProcessedCount: cSep.done,
      pendingCount: cSep.pending,
      engineBadge: resolvePipelineStepExecutionBadge('sourceSeparation', input.engineCtx),
    },
    {
      id: 'trimSilence',
      stepNumber: 4,
      phase: 1,
      phaseTitle: phase1,
      title: isDrum
        ? 'Quitar aire previo al golpe (Trim Pre-Attack One-Shot + Cruce por Cero)'
        : 'Quitar silencios de inicio y cola (Trim Silence + Cruce por Cero)',
      description: isDrum
        ? 'Elimina el retardo mudo antes de cada golpe de batería para disparo inmediato sin comerse la caída natural.'
        : 'Va el primero sobre la onda para no desperdiciar frames espectrales del ataque en silencio ni medir suelo vacío al normalizar.',
      mandatory: false,
      enabled: true,
      checked: Boolean(sel.steps.trimSilence),
      sampleLedgerBadge: cTrim.badge,
      alreadyProcessedCount: cTrim.done,
      pendingCount: cTrim.pending,
      engineBadge: resolvePipelineStepExecutionBadge('trimSilence', input.engineCtx),
    },
    {
      id: 'deEsser',
      stepNumber: 5,
      phase: 1,
      phaseTitle: phase1,
      title: 'De-Esser y Supresión de Asperezas (4.5–11 kHz)',
      description:
        'Atenúa sibilancias y resonancias metálicas ANTES de subir a 96 kHz para evitar que el reconstructor de agudos (BWE) las multiplique.',
      mandatory: false,
      enabled: true,
      checked: Boolean(sel.steps.deEsser),
      sampleLedgerBadge: cDeEss.badge,
      alreadyProcessedCount: cDeEss.done,
      pendingCount: cDeEss.pending,
      engineBadge: resolvePipelineStepExecutionBadge('deEsser', input.engineCtx),
    },
  ];
}

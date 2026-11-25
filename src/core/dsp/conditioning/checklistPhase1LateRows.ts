import { resolvePipelineStepExecutionBadge } from '../../ai/aiHonesty.ts';
import type { PipelineChecklistSelection } from '../../types.ts';
import {
  countSampleFlag,
  type BuildPipelineChecklistInput,
  type PipelineStepDescriptor,
} from './typesAndDefaults.ts';

export function buildPhase1LateRows(
  input: BuildPipelineChecklistInput,
  sel: PipelineChecklistSelection
): PipelineStepDescriptor[] {
  const isDrum = input.keyMappingMode === 'drum';
  const phase1 = 'FASE 1 — Restauración y Preparación de Audio Base (Pre-DSP)';

  const cDenoise = countSampleFlag(input.sampleNames, input.sampleProcessingFlags, 'denoised');
  const cMaster = countSampleFlag(
    input.sampleNames,
    input.sampleProcessingFlags,
    'upsampledMasterWave'
  );
  const cNorm = countSampleFlag(input.sampleNames, input.sampleProcessingFlags, 'normalized');
  const cPitch = countSampleFlag(input.sampleNames, input.sampleProcessingFlags, 'pitchDetected');

  return [
    {
      id: 'denoise',
      stepNumber: 6,
      phase: 1,
      phaseTitle: phase1,
      title: 'Reducción de Ruido Estacionario y Filtro DC / Hum (50/60 Hz)',
      description:
        'Limpia soplo de cinta analógica, zumbido eléctrico y desplazamiento DC conservando los armónicos del instrumento.',
      mandatory: false,
      enabled: true,
      checked: Boolean(sel.steps.denoise),
      sampleLedgerBadge: cDenoise.badge,
      alreadyProcessedCount: cDenoise.done,
      pendingCount: cDenoise.pending,
      engineBadge: resolvePipelineStepExecutionBadge('denoise', input.engineCtx),
    },
    {
      id: 'upsampleMasterWave',
      stepNumber: 7,
      phase: 1,
      phaseTitle: phase1,
      title: isDrum
        ? 'Subir de resolución a Master Wave (24-bit / 96.000 Hz + BWE Transitorio)'
        : 'Subir de resolución a Master Wave (24-bit / 96.000 Hz + BWE + Extensión de Muestras Cortas)',
      description: isDrum
        ? 'Promociona los golpes del kit a 24-bit / 96 kHz en 03_enhanced_audio sin añadir bucles artificiales.'
        : 'Promociona las muestras a 24-bit / 96 kHz con reconstrucción de aire armónico y desenrollado orgánico de muestras cortas.',
      mandatory: false,
      enabled: true,
      checked: Boolean(sel.steps.upsampleMasterWave),
      sampleLedgerBadge: cMaster.badge,
      alreadyProcessedCount: cMaster.done,
      pendingCount: cMaster.pending,
      engineBadge: resolvePipelineStepExecutionBadge('upsampleMasterWave', input.engineCtx),
    },
    {
      id: 'normalize',
      stepNumber: 8,
      phase: 1,
      phaseTitle: phase1,
      title: isDrum
        ? 'Normalizar Nivel del Kit (Ganancia Relativa de Grupo a -1.0 dBFS)'
        : 'Normalizar Nivel por Muestra (-1.0 dBFS)',
      description: isDrum
        ? 'Va después del filtrado/96 kHz: aplica la misma ganancia a todo el kit para que el golpe más fuerte llegue a -1 dBFS sin romper el balance entre bombo, caja y platos.'
        : 'Va al final del acondicionamiento de audio (tras De-Esser y 96 kHz) para que todas las zonas entren al analizador espectral con rango dinámico óptimo y sin clipping.',
      mandatory: false,
      enabled: true,
      checked: Boolean(sel.steps.normalize),
      sampleLedgerBadge: cNorm.badge,
      alreadyProcessedCount: cNorm.done,
      pendingCount: cNorm.pending,
      engineBadge: resolvePipelineStepExecutionBadge('normalize', input.engineCtx),
    },
    {
      id: 'pitchAndLoop',
      stepNumber: 9,
      phase: 1,
      phaseTitle: phase1,
      title: 'Detección de Pitch Raíz (F0) y Auto-Loop con Crossfade en Cruce por Cero',
      description: isDrum
        ? 'Omitido en Drum Maps: los golpes percusivos mantienen su tecla asignada sin re-afinación cromática ni bucle de sustain.'
        : 'Detecta la nota fundamental F0 (rootKey + fineTune) y ajusta puntos de bucle estacionarios sin clics.',
      mandatory: false,
      enabled: !isDrum,
      checked: isDrum ? false : Boolean(sel.steps.pitchAndLoop),
      conditionBadge: isDrum ? 'SOLO CROMÁTICO (OMITIDO EN DRUM MAP)' : undefined,
      sampleLedgerBadge: !isDrum ? cPitch.badge : undefined,
      alreadyProcessedCount: cPitch.done,
      pendingCount: isDrum ? 0 : cPitch.pending,
      engineBadge: resolvePipelineStepExecutionBadge('pitchAndLoop', input.engineCtx),
    },
  ];
}

// ─────────────────────────────────────────────────────────
// Neuron bank — contratos del banco/modelo Hartmann Neuron
// ─────────────────────────────────────────────────────────

import type { ZipCentralEntry, parseModelFileSet } from '@abdsynths/shared/formats/neuron';
import type { extractTimeCapsuleFromFiles } from '../../timeCapsule.ts';

export interface NeuronBankModelSummary {
  id: string;
  index: number;
  slot: number;
  name: string;
  regionCount: number;
  detail: string;
}

export interface GroupedModelEntries {
  id: string;
  slot: number;
  prefix: string;
  entries: ZipCentralEntry[];
}

/** Modelo ya parseado por el vendor (ramas, esferas y samples embebidos). */
export type NeuronParsedModel = ReturnType<typeof parseModelFileSet>;

/** Cápsula del tiempo extraída de un fichero o conjunto de ficheros. */
export type NeuronCapsule = Awaited<ReturnType<typeof extractTimeCapsuleFromFiles>>;

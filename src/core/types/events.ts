// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Eventos de CoreService, progreso de proceso e historial
// ─────────────────────────────────────────────────────────

import type { BankSummary, GeneratedModel, Session } from './session.ts';

/** Process execution state */
export type ProcessStatus = 'idle' | 'running' | 'completed' | 'error' | 'cancelled';

export interface ProcessProgress {
  status: ProcessStatus;
  currentZone: number;
  totalZones: number;
  currentSample: string;
  percent: number;             // 0..100
  message: string;
  elapsedMs: number;
}

/**
 * Undo/Redo history telemetry for Phase 5 UX.
 */
export interface HistoryState {
  canUndo: boolean;
  canRedo: boolean;
  undoLabel: string | null;
  redoLabel: string | null;
  undoCount: number;
  redoCount: number;
}

/** Event types the CoreService can emit */
export type CoreEvent =
  | { type: 'session-changed'; session: Session }
  | { type: 'process-progress'; progress: ProcessProgress }
  | { type: 'process-complete'; model: GeneratedModel }
  | { type: 'process-error'; error: string }
  | { type: 'bank-updated'; bank: BankSummary }
  // Fase 44.5: aviso no fatal de descarte por cuota (persistBank trunca
  // neuronikModelJson/covers). La UI lo lleva al TelemetryDrawer + toast.
  | { type: 'quota-warning'; message: string }
  | { type: 'history-changed'; history: HistoryState };


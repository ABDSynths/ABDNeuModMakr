// ─────────────────────────────────────────────────────────
// Recorder — acceso a la facade `core.takes` (DSP de tomas)
// La UI no importa `@abdsynths/shared/dsp/take/*`: pide la facade y falla en el
// borde si el shell no la cableó, en vez de fallar dentro de cada operación.
// ─────────────────────────────────────────────────────────

import type { CoreTakeDspBoundary } from '../../core/CoreService.ts';
import type { RecorderContext } from './types.ts';

export function takeDsp(ctx: RecorderContext): CoreTakeDspBoundary {
  const dsp = ctx.state.context.takes;
  if (!dsp) {
    throw new Error('CoreService take DSP boundary not wired');
  }
  return dsp;
}

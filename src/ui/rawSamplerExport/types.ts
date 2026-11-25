// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Raw Sampler Export Modal: contrato del modal
// ─────────────────────────────────────────────────────────

import type { CoreService } from '../../core/CoreService.ts';

export interface RawSamplerExportModalContext {
  core: CoreService;
  onExportSuccess?: (filename: string, totalBytes: number) => void;
  onBack?: () => void;
}

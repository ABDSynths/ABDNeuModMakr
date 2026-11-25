// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal Import: confirm & inject
// ─────────────────────────────────────────────────────────

import type { ParsedSamplerPresetWithIntrospection } from '../../../core/import/presetPropagation.ts';
import { toast } from '../../notify.ts';
import type { ImportModalHost } from './types.ts';

export function handleProceed(host: ImportModalHost): void {
  const preset = host.parsedPreset;
  if (!preset || !host.preflightReport) return;

  const adapted = host.context.importers.applyPreflightImportAdaptations(preset, {
    autoExtendOuterZones: host.optAutoExtend,
    adaptVelocityLayers: host.optAdaptVelocity,
    switchToExtendedMode: host.optSwitchToExtended,
    currentWorkingMode: host.context.getCurrentWorkingMode(),
  });

  host.context.onInjectBank(
    host.context.importers.buildUniversalImportBankPayload(
      preset as ParsedSamplerPresetWithIntrospection,
      adapted
    )
  );

  toast(
    `Successfully imported ${preset.formatLabel}: "${preset.presetName}" (${adapted.classicZones.length} zones).`,
    'success'
  );

  host.close();
}

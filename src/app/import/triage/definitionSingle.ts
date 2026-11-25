// ─────────────────────────────────────────────────────────
// Triage — carga directa de presets de sampler universal (oleada 2Z)
// ─────────────────────────────────────────────────────────

import { applyPreflightImportAdaptations } from '../../../core/import/importPreflight.ts';
import { parseTriageDefinitionItem, type TriageExpandedFile } from '../../triageGate.ts';
import type { DiscoveredSamplerItem } from '../../../formats/MultiAssetDiscovery.ts';
import type { TriageOpsContext } from '../types.ts';

/**
 * Attempt direct universal sampler definition parse (.dspreset, .exs, .xpm,
 * .adv, .vstpreset, .multisample, etc.). Devuelve `true` si cargó sesión.
 */
export async function importTriageDefinition(
  ui: TriageOpsContext,
  item: DiscoveredSamplerItem,
  byPath: Map<string, TriageExpandedFile>,
  sourceLabel: string
): Promise<boolean> {
  const parsedPreset = await parseTriageDefinitionItem(item, byPath);
  if (!parsedPreset || parsedPreset.regions.length === 0) return false;
  const currentMode = ui.ctx.session?.processConfig.workingMode ?? 'classic';
  const adapted = applyPreflightImportAdaptations(parsedPreset, {
    autoExtendOuterZones: true,
    adaptVelocityLayers: true,
    switchToExtendedMode: currentMode === 'extended',
    currentWorkingMode: currentMode,
  });
  if (!ui.ctx.session) {
    ui.ctx.session = await ui.ctx.core.newSession(parsedPreset.modelName || item.name);
  }
  for (const [name, buf] of adapted.audioBuffers.entries()) {
    ui.ctx.core.registerSampleBuffer(name, buf);
  }
  const rawParamSet = Number(parsedPreset.suggestedParameterSet);
  const paramSet = Number.isFinite(rawParamSet) ? Math.max(0, Math.min(9, rawParamSet)) : 0;
  ui.ctx.session.name = parsedPreset.modelName || item.name;
  ui.ctx.session.processConfig.modelName = (parsedPreset.modelName || item.name).slice(0, 11);
  ui.ctx.session.processConfig.expandedName = parsedPreset.presetName || item.name;
  ui.ctx.session.processConfig.parameterSet = paramSet;
  ui.ctx.session.processConfig.workingMode = adapted.suggestedWorkingMode;
  ui.ctx.session.zones = adapted.classicZones;
  ui.ctx.session.extendedRegions = adapted.extendedRegions;
  ui.ctx.session.dirty = true;
  ui.ctx.selectedZoneId = adapted.classicZones[0]?.id ?? null;
  ui.ctx.log(
    `${sourceLabel} (triage): loaded ${parsedPreset.formatLabel} "${parsedPreset.presetName}" (${adapted.classicZones.length} zones).`
  );
  ui.ctx.refresh();
  return true;
}

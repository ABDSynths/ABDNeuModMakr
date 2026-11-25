// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Single Model Process & Lossless Guard Execution
// ─────────────────────────────────────────────────────────

import type { PipelineChecklistSelection, ProcessConfig } from '../../core';
import { confirmDialog, toast } from '../../ui/notify';
import type { AppContext } from './appContext';

export async function executeSingleModelProcess(
  ctx: AppContext,
  config: ProcessConfig,
  options: {
    forceReanalyzeImported: boolean;
    checklist: PipelineChecklistSelection;
  }
): Promise<void> {
  if (!ctx.session) return;

  // Enforce strict 0..127 coverage only in Classic mode (if not auto-repairing via Step #1)
  const isClassic = config.workingMode === 'classic';
  if (isClassic && !options.checklist.steps.coverageMidi) {
    const errors = ctx.core.validateCoverage();
    if (errors.length > 0) {
      toast(
        `Cannot start Classic Process: gaps in MIDI note coverage (${errors.length}). Enable Step #1 (Cobertura MIDI) or adjust zone boundaries.`,
        'error'
      );
      ctx.bankDrawer.close();
      ctx.telemetryDrawer.open();
      return;
    }
  }

  const srcInfo = ctx.core.inspectProcessSources();
  let forceReanalyzeImported = options.forceReanalyzeImported;

  if (srcInfo.importedSources.length > 0 && !forceReanalyzeImported) {
    if (srcInfo.newAudioSources.length > 0) {
      const proceedHybrid = await confirmDialog(
        `This model combines ${srcInfo.newAudioSources.length} new WAV/AIFF sample(s) with ${srcInfo.importedSources.length} inherited source(s) from a legacy .model (no original WAV).\n\n` +
          `Accept analyzes the ${srcInfo.newAudioSources.length} new sample(s) and keeps the ${srcInfo.importedSources.length} inherited .scape/.sphere source(s) intact and lossless.`,
        { confirmLabel: 'Analyze new & keep lossless' }
      );
      if (!proceedHybrid) return;
      ctx.telemetryDrawer.addLog(
        `Hybrid build: analyzing ${srcInfo.newAudioSources.length} new WAV/AIFF source(s) and preserving ${srcInfo.importedSources.length} inherited .scape/.sphere source(s) losslessly.`
      );
    } else if (!ctx.session.dirty && !srcInfo.complexityChanged) {
      const forceLossy = await confirmDialog(
        `Model "${config.modelName}" comes from an already-compiled legacy .model (no original WAVs) and nothing was modified. It is ready to use or export as-is.\n\n` +
          `Only force a re-analysis from the resynthesized wave (lossy / photocopy effect) if you know what you are doing.`,
        { confirmLabel: 'Force lossy re-analysis', cancelLabel: 'Keep original (recommended)', danger: true }
      );
      if (!forceLossy) return;
      forceReanalyzeImported = true;
    } else if (srcInfo.complexityChanged) {
      const keepLossless = await confirmDialog(
        `The ${srcInfo.importedSources.length} source(s) of this model come from a legacy .model without the original WAVs.\n\n` +
          `Recalculating Complexity (${srcInfo.importedComplexity} -> ${config.complexity}) would force a re-analysis of the resynthesized audio (lossy photocopy effect).\n\n` +
          `Accept updates headers/zones while keeping the original .scape/.sphere data lossless (recommended).`,
        { confirmLabel: 'Update losslessly (recommended)', cancelLabel: 'Cancel' }
      );
      if (!keepLossless) {
        const confirmForce = await confirmDialog(
          `Force the lossy re-analysis (photocopy effect) at Complexity ${config.complexity}?`,
          { confirmLabel: 'Force re-analysis', danger: true }
        );
        if (!confirmForce) return;
        forceReanalyzeImported = true;
      }
    } else {
      const proceedLossless = await confirmDialog(
        `This model comes from an already-compiled legacy .model (no original WAVs).\n\n` +
          `Accept applies your header/zone changes (MName, map.script, Parameter Set) while keeping the original .scape and .sphere data 100% lossless.`,
        { confirmLabel: 'Apply losslessly' }
      );
      if (!proceedLossless) return;
      ctx.telemetryDrawer.addLog(
        `Lossless update: preserving ${srcInfo.importedSources.length} original .scape/.sphere source(s) (updating MName, map.script & Parameter Set headers only).`
      );
    }
  }

  ctx.processModal.show({
    status: 'running',
    currentZone: 1,
    totalZones: ctx.session.zones.length,
    currentSample: ctx.session.zones[0]?.sampleLow || 'Excitation waveform',
    percent: 0,
    message: 'Beginning spectral neural resynthesis & Resinator 2 compilation...',
    elapsedMs: 0,
  });

  ctx.navbar.setProcessing(true);
  await ctx.core.startProcess(config, {
    forceReanalyzeImported,
    checklist: options.checklist,
  });
}

// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Core Configuration, Artwork & Export Modal Wiring
// ─────────────────────────────────────────────────────────

import { DEFAULT_AI_ASSISTANCE_CONFIG } from '../../core';
import { bridgeClient } from '../../core/bridge/BridgeClient';
import { AiCoverGeneratorModal } from '../../ui/AiCoverGeneratorModal';
import { ConfigHealthModal } from '../../ui/ConfigHealthModal';
import { ExportDestinationModal } from '../../ui/ExportDestinationModal';
import { ModelConfigModal } from '../../ui/ModelConfigModal';
import { RawSamplerExportModal } from '../../ui/RawSamplerExportModal';
import { SettingsModal } from '../../ui/SettingsModal';
import { toast } from '../../ui/notify';
import type { AppContext } from './appContext';

export function createModelConfigModal(ctx: AppContext): ModelConfigModal {
  return new ModelConfigModal({
    getConfig: () => ctx.session?.processConfig ?? ctx.core.getSession()!.processConfig,
    onConfigChange: (cfg) => {
      if (!ctx.session) return;
      ctx.session = ctx.core.updateProcessConfig(cfg);
      const errors = ctx.core.validateCoverage();
      ctx.navbar.updateSession(ctx.session, errors, bridgeClient.isConnected());
      ctx.processPanel.setConfig(ctx.session.processConfig);
      ctx.inspector.setZone(
        ctx.getActiveZone(),
        ctx.getActiveZoneIndex(),
        ctx.session.zones.length,
        ctx.session.zones,
        ctx.session.processConfig.workingMode,
        ctx.session.processConfig.keyMappingMode
      );
      ctx.updateSpectralView(ctx.getActiveZone());
    },
    getParameterSets: () => ctx.core.getParameterSets(),
    getSublibraries: () => ctx.sublibraries,
    onCreateSublibrary: async (name: string) => {
      await ctx.core.createSublibrary(name);
      await ctx.refreshAxionikModels();
    },
    onSelectCoverImage: (file) => {
      void ctx.handleCoverImageUpload(file);
    },
    onRemoveCoverImage: () => {
      if (!ctx.session) return;
      ctx.session = ctx.core.setModelCoverArtwork(null);
      toast('Removed model cover artwork.', 'info');
      ctx.refreshUI();
      ctx.modelConfigModal.updateConfig();
    },
    onReprocessFromPurestSource: async () => {
      const prov = await ctx.core.reprocessFromPurestSource();
      ctx.session = ctx.core.getSession()!;
      ctx.telemetryDrawer.addLog(
        `Time Capsule Reprocess #${prov.reprocessCount}: Purest origin=${prov.primarySourceLayer} -> activeInput=${prov.activeAnalysisSourceLayer}.`
      );
      toast('Reprocessed from purest acoustic source (0 Generation-Loss)', 'success');
      ctx.refreshUI();
      ctx.modelConfigModal.updateConfig();
    },
    onOpenAiCoverGenerator: () => {
      ctx.aiCoverModal.open();
    },
    getSessionResynatorV2Stereo: async (midiNote, velocity, hostBpm) => {
      if (!ctx.session || ctx.session.zones.length === 0) return undefined;
      const found =
        ctx.session.zones.find((z) => midiNote >= z.lowKey && midiNote <= z.highKey) ??
        ctx.getActiveZone() ??
        ctx.session.zones[0];
      if (!found) return undefined;
      return ctx.core.synthesizeZoneResynatorV2?.(found.id, midiNote, velocity, hostBpm);
    },
    synthesizeNeutralLabResynatorV2: (surfCfg, opts) =>
      ctx.core.synthesizeNeutralLabResynatorV2(surfCfg, opts),
    onAuditionStereoPcm: (left, right, sr) =>
      ctx.core.auditionPcm?.([left, right], sr, 'resynator_v2'),
    onStopAudition: () => ctx.core.stopAudition(),
    getAudioSampleRate: () => ctx.core.getAudioSampleRate?.() ?? 44100,
  });
}

export function createAiCoverModal(ctx: AppContext): AiCoverGeneratorModal {
  return new AiCoverGeneratorModal({
    getConfig: () => ctx.session?.processConfig ?? ctx.core.getSession()!.processConfig,
    getSampleNames: () => {
      if (!ctx.session) return [];
      const names = new Set<string>();
      for (const z of ctx.session.zones) {
        if (z.sampleLow) names.add(z.sampleLow);
        if (z.sampleHigh) names.add(z.sampleHigh);
      }
      return Array.from(names);
    },
    onApplyCover: (artwork) => {
      if (!ctx.session) return;
      ctx.session = ctx.core.setModelCoverArtwork(artwork);
      ctx.telemetryDrawer.addLog(
        `AI Cover: Attached 512×512 WebP artwork to model "${ctx.session.processConfig.modelName}".`
      );
      ctx.refreshUI();
      ctx.modelConfigModal.updateConfig();
    },
    onOpenSettings: () => {
      ctx.settingsModal.open();
    },
  });
}

export function createExportModals(ctx: AppContext): {
  rawSamplerExportModal: RawSamplerExportModal;
  exportDestinationModal: ExportDestinationModal;
} {
  const rawSamplerExportModal = new RawSamplerExportModal({
    core: ctx.core,
    onExportSuccess: (filename, totalBytes) => {
      ctx.telemetryDrawer.addLog(`Exported raw sampler library: ${filename} (${totalBytes} bytes).`);
    },
    onBack: () => {
      ctx.exportDestinationModal.open('other-samplers');
    },
  });

  const exportDestinationModal = new ExportDestinationModal({
    getSessionContext: () => {
      const s = ctx.session ?? ctx.core.getSession()!;
      const active = ctx.getActiveZone();
      return {
        modelName: s.processConfig.modelName || s.name || 'Init Model',
        expandedName: s.processConfig.expandedName || s.processConfig.modelName || s.name || 'Init Model',
        slot: s.processConfig.modelNumber ?? 1,
        workingMode: s.processConfig.workingMode ?? 'classic',
        zoneCount: s.zones.length,
        regionCount: ctx.core.getExtendedRegions().length,
        hasActiveZoneSample: Boolean(active?.sampleLow || active?.sampleHigh),
      };
    },
    onExportTimeCapsule: () => ctx.menus.exportModel(),
    onExportTimeCapsuleAs: () => ctx.menus.exportModelAs(),
    onSaveToAxionikDb: () => ctx.menus.saveToAxionikDb(),
    onExportSampler: (fmt) => ctx.rawSamplerExportModal.open(fmt),
    onExportZoneAiff: () => ctx.menus.exportZoneAiff(),
  });

  return { rawSamplerExportModal, exportDestinationModal };
}

export function createSettingsAndHealthModals(ctx: AppContext): {
  settingsModal: SettingsModal;
  configHealthModal: ConfigHealthModal;
} {
  const settingsModal = new SettingsModal({
    onUpdateAiConfig: (config) => {
      if (!ctx.session) return;
      ctx.session = ctx.core.updateProcessConfig({ aiConfig: config });
      ctx.refreshUI();
    },
    onSelectThemeFamily: (family) => {
      ctx.theme.setFamily(family);
    },
    onSetThemeMode: (mode) => {
      ctx.theme.setMode(mode);
    },
    getCurrentThemeFamily: () => ctx.theme.getCurrentFamily(),
    getCurrentThemeMode: () => ctx.theme.getCurrentMode(),
    getCurrentWorkingMode: () => ctx.session?.processConfig.workingMode ?? 'classic',
  });

  const configHealthModal = new ConfigHealthModal({
    onOpenSettings: (tab) => {
      ctx.settingsModal.open(tab, ctx.session?.processConfig.aiConfig ?? DEFAULT_AI_ASSISTANCE_CONFIG);
    },
  });

  return { settingsModal, configHealthModal };
}

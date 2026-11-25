// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Ribbon, SpectralView, ProcessPanel & ProcessModal Wiring
// ─────────────────────────────────────────────────────────

import { DEFAULT_AI_ASSISTANCE_CONFIG } from '../../core';
import { bridgeClient } from '../../core/bridge/BridgeClient';
import { ProcessModal } from '../../ui/ProcessModal';
import { ProcessPanel } from '../../ui/ProcessPanel';
import { SpectralView } from '../../ui/SpectralView';
import { ZoneRibbon } from '../../ui/ZoneRibbon';
import { toast } from '../../ui/notify';
import type { AppContext } from './appContext';

export function createZoneRibbon(ctx: AppContext, mount: HTMLElement): ZoneRibbon {
  return new ZoneRibbon(mount, {
    onSelectZone: (id) => {
      ctx.selectedZoneId = id;
      const active = ctx.getActiveZone();
      ctx.inspector.setZone(
        active,
        ctx.getActiveZoneIndex(),
        ctx.session!.zones.length,
        ctx.session!.zones,
        ctx.session!.processConfig.workingMode,
        ctx.session!.processConfig.keyMappingMode
      );
      ctx.keyboard.setActiveZone(active);
      ctx.updateSpectralView(active);
    },
    onSplitZone: async (_id, key) => {
      const newZ = await ctx.core.addZone(key);
      ctx.session = ctx.core.getSession()!;
      ctx.selectedZoneId = newZ.id;
      ctx.refreshUI();
    },
    onUpdateZone: async (zoneId, changes) => {
      await ctx.core.updateZone(zoneId, changes);
      ctx.session = ctx.core.getSession()!;
      ctx.refreshUI();
    },
    onDropSample: (zoneId, slot, file) => {
      void ctx.imports.loadSampleFileIntoZone(zoneId, slot, file);
    },
    getWaveforms: (zoneId) => ctx.core.getZoneRibbonWaveforms(zoneId),
    onWaveModeChange: (mode) => {
      if (mode === 'resynthesis') {
        const activeZone = ctx.getActiveZone();
        if (activeZone) {
          try {
            ctx.core.inspectZoneSpectrum(activeZone.id);
          } catch {
            // ignore
          }
        }
      }
    },
  });
}

export function createSpectralView(ctx: AppContext, mount: HTMLElement): SpectralView {
  return new SpectralView(mount, {
    onAuditionZone: (zoneId, mode) => {
      const modeLabel =
        mode === 'original'
          ? 'A: Original'
          : mode === 'enhanced'
            ? 'C: Enhanced DSP'
            : mode === 'resynator_v2'
              ? 'D: Resinator v2 (ABDShared HD)'
              : 'B: Legacy DSP';
      ctx.telemetryDrawer.addLog(`A/B/C/D Audition [${modeLabel}] on zone ${zoneId}`);
      void ctx.core.auditionZoneComparison(zoneId, mode).catch((err) => {
        const msg = err instanceof Error ? err.message : String(err);
        ctx.telemetryDrawer.addLog(`Audition error: ${msg}`);
        toast(msg, 'error');
      });
    },
    onStopAudition: () => {
      ctx.core.stopAudition();
    },
    onKeyboardModeChange: (mode) => {
      const modeLabel =
        mode === 'original'
          ? 'A: Original Sample'
          : mode === 'enhanced'
            ? 'C: Enhanced DSP Resynthesis'
            : mode === 'resynator_v2'
              ? 'D: Resinator v2 (ABDShared HD)'
              : 'B: Legacy DSP Resynthesis';
      ctx.telemetryDrawer.addLog(`Keyboard audition mode switched to ${modeLabel}`);
    },
    getRealtimeSpectrum: () => ctx.core.getRealtimeSpectrum(),
    onOpenLoopEditorModal: () => ctx.openLoopEditor(),
  });
}

export function createProcessPanel(ctx: AppContext, mount: HTMLElement): ProcessPanel {
  return new ProcessPanel(
    mount,
    ctx.session!.processConfig,
    ctx.core.getParameterSets(),
    {
      onConfigChange: (cfg) => {
        ctx.session = ctx.core.updateProcessConfig(cfg);
        const errors = ctx.core.validateCoverage();
        ctx.navbar.updateSession(ctx.session, errors, bridgeClient.isConnected());
        ctx.processPanel.setValidation(errors, ctx.session.zones);
        // Working Mode / target format changes re-gate the inspector's
        // velSplit slider, so re-sync it with the stored session config.
        ctx.inspector.setZone(
          ctx.getActiveZone(),
          ctx.getActiveZoneIndex(),
          ctx.session.zones.length,
          ctx.session.zones,
          ctx.session.processConfig.workingMode,
          ctx.session.processConfig.keyMappingMode
        );
        ctx.updateSpectralView(ctx.getActiveZone());
        ctx.modelConfigModal.updateConfig();
      },
      onStartProcess: () => ctx.handleStartProcess(),
      onOpenMusicianWizard: () => ctx.musicianWizardModal.open(),
      onOpenExportDestination: () => ctx.exportDestinationModal.open(),
      onOpenModelConfig: (tab) => ctx.modelConfigModal.open(tab),
      onOpenAiCoverGenerator: () => ctx.aiCoverModal.open(),
      onOpenAiEngineModal: () =>
        ctx.settingsModal.open(
          'web',
          ctx.session?.processConfig.aiConfig ?? DEFAULT_AI_ASSISTANCE_CONFIG
        ),
      onSelectCoverImage: (file) => {
        void ctx.handleCoverImageUpload(file);
      },
      onRemoveCoverImage: () => {
        ctx.session = ctx.core.setModelCoverArtwork(null);
        ctx.telemetryDrawer.addLog('Removed Extended Model Cover Artwork (.webp).');
        toast('Removed model cover artwork.', 'info');
        ctx.refreshUI();
        ctx.modelConfigModal.updateConfig();
      },
    },
    {
      errors: ctx.core.validateCoverage(),
      zones: ctx.session!.zones,
    }
  );
}

export function createProcessModal(ctx: AppContext, mount: HTMLElement): ProcessModal {
  return new ProcessModal(mount, {
    onCancel: () => ctx.core.cancelProcess(),
    onClose: () => ctx.navbar.setProcessing(false),
    onExport: () => ctx.exportDestinationModal.open(),
  });
}

// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — ZoneInspector Extended Handlers (Master Wave, Loop & Actions)
// ─────────────────────────────────────────────────────────

import { DEFAULT_MASTER_WAVE_CONFIG } from '../../core';
import { resolveRowAuditionSpan } from '../../core/noteMapping';
import type { ZoneInspectorHandlers } from '../../ui/ZoneInspector';
import { toast } from '../../ui/notify';
import type { AppContext } from './appContext';

export type InspectorExtendedHandlers = Omit<
  Partial<ZoneInspectorHandlers>,
  'onUpdateZone' | 'onSplitZone' | 'onDeleteZone' | 'onAuditionSample'
>;

export function buildInspectorExtendedHandlers(ctx: AppContext): InspectorExtendedHandlers {
  return {
    getMasterWaveConfig: () =>
      ctx.session?.processConfig.masterWaveConfig ?? DEFAULT_MASTER_WAVE_CONFIG,
    getZoneSampleFormatInfo: (zoneId, regionId) => ctx.core.getZoneSampleFormatInfo(zoneId, regionId),
    onPromoteZoneToMasterWave: async (zoneId, cfg) => {
      const res = await ctx.core.promoteZoneToMasterWave(zoneId, cfg);
      if (res) {
        ctx.session = ctx.core.getSession()!;
        ctx.telemetryDrawer.addLog(
          `Master Wave [${res.zoneId}]: "${res.sampleName}" -> "${res.masterSampleName}" (${(res.masterSampleRate / 1000).toFixed(1)} kHz / ${res.bitDepth}-bit, ${res.numChannels}ch, ${res.masterDurationSec}s, Loop: ${res.loopDurationSec}s, ZC Corr: ${Math.round(res.zeroCrossingCorrelation * 100)}%)`
        );
        toast(
          `Promoted to 24-bit / 96 kHz (${res.numChannels}ch, Loop ${res.loopDurationSec}s)`,
          'success'
        );
        ctx.refreshUI();
      }
    },
    onPromoteAllZonesToMasterWave: async (cfg) => {
      const results = await ctx.core.promoteAllZonesToMasterWave(cfg);
      if (results.length > 0) {
        ctx.session = ctx.core.getSession()!;
        ctx.telemetryDrawer.addLog(
          `Promoted ${results.length} zone(s) to 24-bit / 96.000 Hz Master Wave (${results[0].numChannels}ch, engine=${results[0].promotionMethodUsed}).`
        );
        toast(
          `Promoted all ${results.length} zone(s) to 24-bit / 96 kHz Master Wave`,
          'success'
        );
        ctx.refreshUI();
      }
    },
    getModelProvenance: () => ctx.core.getModelProvenance(),
    getAssetStoreDiagnostics: () => ctx.core.getAssetStoreDiagnostics(),
    onReprocessFromPurestSource: async () => {
      const prov = await ctx.core.reprocessFromPurestSource();
      ctx.session = ctx.core.getSession()!;
      ctx.telemetryDrawer.addLog(
        `Time Capsule Reprocess #${prov.reprocessCount}: Purest origin=${prov.primarySourceLayer} -> activeInput=${prov.activeAnalysisSourceLayer} (${prov.presentLayers.length}/5 layers active).`
      );
      toast(
        `Reprocessed #${prov.reprocessCount} from ${prov.primarySourceLayer} (0 Generation-Loss)`,
        'success'
      );
      ctx.refreshUI();
    },
    onExportTimeCapsule: async () => {
      const slot = ctx.session?.processConfig.modelNumber ?? 0;
      const name = (ctx.session?.processConfig.modelName ?? 'Model').replace(/[^A-Za-z0-9_-]/g, '_');
      await ctx.core.exportModel(
        slot,
        `TimeCapsule_${String(slot).padStart(3, '0')}_${name}.zip`
      );
      ctx.telemetryDrawer.addLog(
        `Exported 5-Layer Time Capsule (.zip) for Slot #${String(slot).padStart(3, '0')} (${name}).`
      );
      toast(`Exported Time Capsule #${String(slot).padStart(3, '0')} (.zip)`, 'success');
      ctx.refreshUI();
    },
    onOpenLoopEditor: () => {
      ctx.openLoopEditor();
    },
    getLoopEditorData: (zoneId, regionId) => {
      const isExtended = ctx.session?.processConfig.workingMode === 'extended';
      const zId = zoneId ?? ctx.getActiveZone()?.id;
      const rId = isExtended ? (regionId ?? ctx.inspector.getSelectedRegionId() ?? undefined) : undefined;
      return ctx.core.getZoneLoopEditorData(zId, rId);
    },
    onAuditionRow: (opts) => {
      void ctx.core.auditionRow(opts);
      ctx.spectralView?.notifyPlaybackStarted();
    },
    onRowAuditionChange: (row) => {
      const span =
        row && ctx.session
          ? resolveRowAuditionSpan(
              ctx.session.zones,
              ctx.core.getExtendedRegions(),
              ctx.session.processConfig.workingMode === 'extended',
              row
            )
          : null;
      ctx.keyboard?.setAuditionSpan(span);
      ctx.ribbon?.setAuditionSpan(span);
    },
    onAuditionLoop: (opts) => {
      const isExtended = ctx.session?.processConfig.workingMode === 'extended';
      const zId = opts.zoneId ?? ctx.getActiveZone()?.id;
      if (!zId) return;
      const rId = isExtended ? (opts.regionId ?? ctx.inspector.getSelectedRegionId() ?? undefined) : undefined;
      void ctx.core.auditionLoop(zId, {
        regionId: rId,
        loopStartFrame: opts.loopStartFrame,
        loopEndFrame: opts.loopEndFrame,
        loopEnabled: opts.loopEnabled,
      });
      ctx.spectralView?.notifyPlaybackStarted();
    },
    onStopAudition: () => {
      ctx.core.stopAudition();
    },
    onUpdateLiveLoopPoints: (startFrame, endFrame, sampleRate, loopEnabled) => {
      ctx.core.updateLiveLoopPoints(startFrame, endFrame, sampleRate, loopEnabled);
    },
    isAuditionPlaying: () => ctx.core.getRealtimeSpectrum().isPlaying,
    getKeyMappingMode: () => ctx.session?.processConfig.keyMappingMode ?? 'chromatic',
    onUpdateKeyMappingMode: (mode) => {
      if (!ctx.session) return;
      ctx.session = ctx.core.updateProcessConfig({ keyMappingMode: mode });
      ctx.telemetryDrawer.addLog(`Switched Key Mapping Mode: ${mode === 'drum' ? 'General MIDI Drum Map' : 'Chromatic'}`);
      ctx.refreshUI();
    },
    getExtendedMetadata: () => ctx.session?.processConfig.extendedMetadata,
    onUpdateExtendedMetadata: (metadata) => {
      if (!ctx.session) return;
      ctx.session = ctx.core.updateProcessConfig({ extendedMetadata: metadata });
      ctx.processPanel.setConfig(ctx.session.processConfig);
    },
    onOpenModelConfig: (tab) => {
      ctx.modelConfigModal.open(tab);
    },
    onOpenAutoSlicer: () => {
      void ctx.openAudioChopper();
    },
    onOpenAudioRecorder: () => {
      ctx.audioRecorderModal.open();
    },
    onOpenWizardFromZoneSample: ({ zoneId, slot, regionId }) => {
      ctx.musicianWizardModal.openWithZoneSample(zoneId, slot ?? 'low', regionId);
    },
    onAutoLoopAllZones: () => {
      void ctx.handleAutoLoopAllZones();
    },
    getAuditionBpm: () => {
      return (
        ctx.session?.processConfig.unifiedSurfaceConfig?.tempoSync?.targetBpm ??
        ctx.session?.processConfig.unifiedSurfaceConfig?.tempoSync?.sourceBpm ??
        120
      );
    },
    onUpdateAuditionBpm: (bpm) => {
      if (!ctx.session) return;
      const prevSurf = ctx.session.processConfig.unifiedSurfaceConfig ?? {};
      const prevTempo = prevSurf.tempoSync;
      ctx.session = ctx.core.updateProcessConfig({
        unifiedSurfaceConfig: {
          ...prevSurf,
          tempoSync: {
            enabled: prevTempo?.enabled ?? false,
            sourceBpm: prevTempo?.sourceBpm ?? 120,
            targetBpm: bpm,
            barCount: prevTempo?.barCount ?? 1,
            timeSignature: [
              prevTempo?.timeSignature?.[0] ?? 4,
              prevTempo?.timeSignature?.[1] ?? 4,
            ],
            grooveMode: prevTempo?.grooveMode ?? 'slice_synced',
            sliceStartFrames: prevTempo?.sliceStartFrames ?? [0],
          },
        },
      });
      ctx.telemetryDrawer.addLog(
        `Tempo / BPM actualizado a ${bpm} BPM (sincronizado con Resinator v2 y reproductor de secuencias REX / cromáticas).`
      );
    },
  };
}

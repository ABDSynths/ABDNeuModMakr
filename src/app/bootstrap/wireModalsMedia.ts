// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Audio Chopper, Recorder & Loop Editor Modal Wiring
// ─────────────────────────────────────────────────────────

import { DEFAULT_AI_ASSISTANCE_CONFIG } from '../../core';
import { AudioChopperModal } from '../../ui/AudioChopperModal';
import { AudioRecorderModal } from '../../ui/AudioRecorderModal.ts';
import { LoopEditorModal } from '../../ui/LoopEditorModal';
import { toast } from '../../ui/notify';
import type { AppContext } from './appContext';

export function createAudioChopperModal(ctx: AppContext): AudioChopperModal {
  return new AudioChopperModal({
    media: ctx.core.media,
    slicer: ctx.core.slicer,
    loopTools: ctx.core.loopTools,
    takes: ctx.core.takes,
    getCurrentWorkingMode: () => ctx.session?.processConfig.workingMode ?? 'classic',
    onInjectClassicZones: (zones, audioSamples) => {
      if (!ctx.session || zones.length === 0) return;
      ctx.session = ctx.core.replaceSessionInstrument({
        historyLabel: `AutoSlicer: Inject ${zones.length} sliced zone(s)`,
        zones,
        audioBuffers: audioSamples,
      });
      ctx.selectedZoneId = ctx.session.zones[0]?.id ?? null;
      ctx.telemetryDrawer.addLog(`AutoSlicer: Injected ${zones.length} sliced zones into session.`);
      toast(`Injected ${zones.length} sliced zones into session.`, 'success');
      ctx.refreshUI();
    },
    onInjectExtendedRegions: (regions, audioSamples) => {
      if (!ctx.session || regions.length === 0) return;
      ctx.session = ctx.core.replaceSessionInstrument({
        historyLabel: `AutoSlicer: Inject ${regions.length} 2D region(s)`,
        extendedRegions: regions,
        audioBuffers: audioSamples,
      });
      ctx.selectedZoneId = ctx.session.zones[0]?.id ?? null;
      ctx.telemetryDrawer.addLog(`AutoSlicer: Injected ${regions.length} sliced 2D regions into session.`);
      toast(`Injected ${regions.length} sliced regions into session.`, 'success');
      ctx.refreshUI();
    },
    onUpdateTempoSync: (tempoSync) => {
      if (!ctx.session) return;
      const prevSurf = ctx.session.processConfig.unifiedSurfaceConfig ?? {};
      ctx.session = ctx.core.updateProcessConfig({
        unifiedSurfaceConfig: {
          ...prevSurf,
          tempoSync: { ...tempoSync },
        },
      });
      ctx.telemetryDrawer.addLog(
        `AutoSlicer: Stored Resinator v2 Tempo-Sync contract (sourceBpm=${tempoSync.sourceBpm}, targetBpm=${tempoSync.targetBpm ?? tempoSync.sourceBpm}, bars=${tempoSync.barCount}, mode=${tempoSync.grooveMode}).`
      );
    },
    onAuditionPcm: (pcm, sRate) => {
      void ctx.core.auditionPcm?.(pcm, sRate);
    },
    onStopAudition: () => {
      ctx.core.stopAudition();
    },
  });
}

export function createAudioRecorderModal(ctx: AppContext): AudioRecorderModal {
  return new AudioRecorderModal({
    media: ctx.core.media,
    takes: ctx.core.takes,
    getAiConfig: () => ctx.session?.processConfig.aiConfig ?? DEFAULT_AI_ASSISTANCE_CONFIG,
    onAuditionPcm: (pcm, sRate) => {
      void ctx.core.auditionPcm?.(pcm, sRate);
    },
    onStopAudition: () => {
      ctx.core.stopAudition();
    },
    onSendToChopper: (wavBytes, filename) => {
      ctx.audioChopperModal.openWithAudioBuffer(wavBytes, filename);
    },
    onInjectTakeIntoSession: (wavBytes, filename) => {
      const activeZone = ctx.getActiveZone();
      if (!activeZone || !ctx.session) return;
      const file = new File([wavBytes], filename, { type: 'audio/wav' });
      void ctx.imports.loadSampleFileIntoZone(activeZone.id, 'low', file);
      toast(`Injected "${filename}" into active zone [${activeZone.id}].`, 'success');
    },
    onInjectAutoSampledInstrument: (payload) => {
      if (!ctx.session) return;
      if (payload.classicZones.length === 0 && payload.extendedRegions.length === 0) return;
      const rawName = payload.modelName?.trim();
      ctx.session = ctx.core.replaceSessionInstrument({
        historyLabel: `AutoSampler MIDI: Inject ${payload.classicZones.length || payload.extendedRegions.length} zone(s)`,
        ...(payload.classicZones.length > 0 ? { zones: payload.classicZones } : {}),
        ...(payload.extendedRegions.length > 0 ? { extendedRegions: payload.extendedRegions } : {}),
        audioBuffers: payload.audioBuffers,
        ...(rawName ? { modelName: rawName.slice(0, 32), expandedName: rawName } : {}),
      });
      ctx.selectedZoneId = ctx.session.zones[0]?.id ?? null;
      ctx.telemetryDrawer.addLog(
        `AutoSampler MIDI: Injected ${payload.classicZones.length} zones (${payload.extendedRegions.length} velocity/RR regions) into session.`
      );
      toast(
        `AutoSampler MIDI: Injected ${payload.classicZones.length} zones (${payload.extendedRegions.length} regions) into session.`,
        'success'
      );
      ctx.refreshUI();
    },
  });
}

export function createLoopEditorModal(ctx: AppContext): LoopEditorModal {
  return new LoopEditorModal({
    media: ctx.core.media,
    loopTools: ctx.core.loopTools,
    getLoopEditorData: (zoneId, regionId) => {
      const isExtended = ctx.session?.processConfig.workingMode === 'extended';
      const zId = zoneId ?? ctx.getActiveZone()?.id;
      const rId = isExtended ? (regionId ?? ctx.inspector?.getSelectedRegionId() ?? undefined) : undefined;
      return ctx.core.getZoneLoopEditorData(zId, rId);
    },
    onUpdateLoopParams: async (changes) => {
      const isExtended = ctx.session?.processConfig.workingMode === 'extended';
      const targetZoneId = changes.zoneId ?? ctx.getActiveZone()?.id;
      const targetRegId = changes.regionId ?? (isExtended ? ctx.inspector?.getSelectedRegionId() ?? undefined : undefined);

      if (isExtended && targetRegId) {
        await ctx.core.updateExtendedRegion(targetRegId, {
          ...(changes.loopMode !== undefined ? { loopMode: changes.loopMode, hasPlaybackOverride: true } : {}),
          ...(changes.loopStart !== undefined ? { loopStart: changes.loopStart } : {}),
          ...(changes.loopEnd !== undefined ? { loopEnd: changes.loopEnd } : {}),
          ...(changes.loopCrossfadeMs !== undefined ? { loopCrossfadeMs: changes.loopCrossfadeMs } : {}),
        });
      } else if (targetZoneId) {
        const regions = ctx.core.getExtendedRegions();
        const reg = (targetRegId ? regions.find((r) => r.id === targetRegId) : null) ?? regions[0];
        if (reg) {
          await ctx.core.updateExtendedRegion(reg.id, {
            ...(changes.loopMode !== undefined ? { loopMode: changes.loopMode, hasPlaybackOverride: true } : {}),
            ...(changes.loopStart !== undefined ? { loopStart: changes.loopStart } : {}),
            ...(changes.loopEnd !== undefined ? { loopEnd: changes.loopEnd } : {}),
            ...(changes.loopCrossfadeMs !== undefined ? { loopCrossfadeMs: changes.loopCrossfadeMs } : {}),
          });
        }
      }
      ctx.session = ctx.core.getSession()!;
      ctx.refreshUI();
    },
    onAuditionLoop: (opts) => {
      const isExtended = ctx.session?.processConfig.workingMode === 'extended';
      const zId = opts.zoneId ?? ctx.getActiveZone()?.id;
      const rId = isExtended ? (opts.regionId ?? ctx.inspector?.getSelectedRegionId() ?? undefined) : undefined;
      if (!zId) return;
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
    onUpdateLiveLoopPoints: (start, end, rate, enabled) => {
      ctx.core.updateLiveLoopPoints(start, end, rate, enabled);
    },
    onRegisterSampleBuffer: (name, buffer) => {
      ctx.core.registerSampleBuffer(name, buffer);
    },
    isAuditionPlaying: () => ctx.core.getRealtimeSpectrum().isPlaying,
  });
}

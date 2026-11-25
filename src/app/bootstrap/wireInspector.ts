// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — ZoneInspector Core Zone, Region & Articulation Wiring
// ─────────────────────────────────────────────────────────

import { ZoneInspector } from '../../ui/ZoneInspector';
import { toast } from '../../ui/notify';
import type { AppContext } from './appContext';
import { buildInspectorExtendedHandlers } from './wireInspectorExtended';

export function createZoneInspector(ctx: AppContext, mount: HTMLElement): ZoneInspector {
  return new ZoneInspector(mount, {
    ...buildInspectorExtendedHandlers(ctx),
    computeZoomedWaveformEnvelope: ctx.core.loopTools.computeZoomedWaveformEnvelope,
    onSelectZone: (zoneId) => {
      ctx.selectedZoneId = zoneId;
      const active = ctx.getActiveZone();
      ctx.ribbon.setActiveZone(zoneId);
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
    onUpdateZone: async (zoneId, changes) => {
      await ctx.core.updateZone(zoneId, changes);
      ctx.session = ctx.core.getSession()!;
      ctx.refreshUI();
    },
    onSplitZone: async (_zoneId) => {
      const active = ctx.getActiveZone();
      if (active) {
        const newZ = await ctx.core.addZone(active.rootKey);
        ctx.session = ctx.core.getSession()!;
        ctx.selectedZoneId = newZ.id;
        ctx.refreshUI();
      }
    },
    onDeleteZone: async (zoneId) => {
      await ctx.core.removeZone(zoneId);
      ctx.session = ctx.core.getSession()!;
      ctx.selectedZoneId = ctx.session.zones[0]?.id || null;
      ctx.refreshUI();
    },
    onAuditionSample: (samplePath) => {
      const active = ctx.getActiveZone();
      ctx.telemetryDrawer.addLog(`Auditioning audio sample: ${samplePath}`);
      void ctx.core.auditionSample(samplePath, active?.rootKey ?? 60);
      ctx.spectralView?.notifyPlaybackStarted();
    },
    onLoadSampleFile: (zoneId, slot, file) => {
      void ctx.imports.loadSampleFileIntoZone(zoneId, slot, file);
    },
    onDropMultipleFiles: (files) => {
      void ctx.imports.handleDroppedFiles(files);
    },
    onToggleSpectral: () => ctx.toggleSpectralPanel(),
    getLoadedSamples: () => ctx.core.getLoadedSampleNames(),
    getExtendedRegions: () => ctx.core.getExtendedRegions(),
    onUpdateExtendedRegion: async (regionId, changes) => {
      await ctx.core.updateExtendedRegion(regionId, changes);
      ctx.session = ctx.core.getSession()!;
      ctx.refreshUI();
    },
    onAddExtendedRegion: async (partial, anchorRegionId) => {
      const reg = await ctx.core.addExtendedRegion(partial, anchorRegionId);
      ctx.session = ctx.core.getSession()!;
      ctx.inspector.setSelectedRegionId(reg.id);
      ctx.telemetryDrawer.addLog(
        `Added Extended Region [${reg.id}]: Keys ${reg.lowKey}..${reg.highKey} (Root ${reg.rootKey}), Vel ${reg.lowVel}..${reg.highVel}${reg.sampleName ? `, Sample: ${reg.sampleName}` : ' (Empty Sample)'}`
      );
      ctx.refreshUI();
    },
    onRemoveExtendedRegion: async (regionId) => {
      await ctx.core.removeExtendedRegion(regionId);
      ctx.session = ctx.core.getSession()!;
      ctx.telemetryDrawer.addLog(`Removed Extended Region [${regionId}]`);
      ctx.refreshUI();
    },
    onLoadSampleFileIntoRegion: (regionId, file) => {
      void ctx.imports.loadSampleFileIntoRegion(regionId, file);
    },
    getCommonPlayback: () =>
      ctx.session?.processConfig.commonPlayback ?? {
        loopMode: 'no_loop',
        pitchKeytrack: 100,
        trigger: 'attack',
        fadeCurve: 'equal-power',
      },
    onUpdateCommonPlayback: async (changes, resetAllOverrides) => {
      if (!ctx.session) return;
      const currCommon = ctx.session.processConfig.commonPlayback ?? {
        loopMode: 'no_loop',
        pitchKeytrack: 100,
        trigger: 'attack',
        fadeCurve: 'equal-power',
      };
      const nextCommon = { ...currCommon, ...changes };
      if (resetAllOverrides && ctx.session.extendedRegions) {
        for (const r of ctx.session.extendedRegions) {
          r.hasPlaybackOverride = false;
        }
      }
      ctx.session = ctx.core.updateProcessConfig({
        commonPlayback: nextCommon,
      });
      ctx.refreshUI();
    },
    getArticulation: () => ctx.core.getArticulation(),
    onUpdateArticulation: (changes) => {
      ctx.session = ctx.core.updateArticulation(changes);
      ctx.refreshUI();
    },
    getDetectedCategory: () => ctx.session?.detectedInstrumentCategory,
    getZoneClassification: (zoneId) => {
      try {
        return ctx.core.inspectZoneSpectrum(zoneId)?.classification ?? undefined;
      } catch {
        return undefined;
      }
    },
    onAutoDetectZone: (zoneId) => {
      const res = ctx.core.autoDetectZonePitchAndParameterSet(zoneId, true);
      if (res) {
        ctx.session = ctx.core.getSession()!;
        const pSetInfo = ctx.core.getParameterSets().find((p) => p.id === res.recommendedParameterSet);
        const pSetName = pSetInfo?.name ?? `Set ${res.recommendedParameterSet}`;
        ctx.telemetryDrawer.addLog(
          `Auto-detected [${zoneId}]: f0=${res.descriptors.detectedF0Hz} Hz (MIDI ${res.descriptors.detectedMidiNote}, ${res.descriptors.detectedCentOffset >= 0 ? '+' : ''}${res.descriptors.detectedCentOffset} ct) | ${res.detectedCategory} -> ParamSet #${res.recommendedParameterSet} (${pSetName})`
        );
        toast(
          `Auto-detected: MIDI ${res.descriptors.detectedMidiNote} (${res.descriptors.detectedF0Hz} Hz) • ${res.detectedCategory} (Set #${res.recommendedParameterSet})`,
          'success'
        );
        ctx.refreshUI();
      } else {
        toast('Assign an audio sample to this zone before running Auto-Detect.', 'warning');
      }
    },
  });
}

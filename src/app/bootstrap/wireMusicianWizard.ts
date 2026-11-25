// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Musician Guided Wizard Modal Wiring
// ─────────────────────────────────────────────────────────

import { MusicianWizardModal } from '../../ui/MusicianWizardModal';
import type { AppContext } from './appContext';

export function createMusicianWizardModal(ctx: AppContext): MusicianWizardModal {
  return new MusicianWizardModal({
    media: ctx.core.media,
    importers: ctx.core.importers,
    getCurrentProcessConfig: () =>
      ctx.session?.processConfig ?? ctx.core.getSession()!.processConfig,
    getCurrentWorkingMode: () => ctx.session?.processConfig.workingMode ?? 'classic',
    getParameterSets: () => ctx.core.getParameterSets(),
    getActiveSessionAudio: () => {
      const s = ctx.session ?? ctx.core.getSession();
      if (!s) return { hasAudio: false, zoneCount: 0 };
      const active = ctx.getActiveZone();
      const loopData = active ? ctx.core.getZoneLoopEditorData(active.id) : null;
      return {
        hasAudio: Boolean(loopData && loopData.monoPcm.length > 0),
        zoneCount: s.zones.length,
        sampleName: loopData?.sampleName,
        pcm: loopData?.monoPcm,
        sampleRate: loopData?.sampleRate,
      };
    },
    getZoneSlotAudio: (zoneId, slot = 'low', regionId) => {
      const s = ctx.session ?? ctx.core.getSession();
      if (!s) return null;
      const targetZone = (zoneId ? s.zones.find((z) => z.id === zoneId) : null) ?? ctx.getActiveZone();
      const extRegs = ctx.core.getExtendedRegions();
      const targetReg = regionId ? extRegs.find((r) => r.id === regionId) : undefined;
      const sampleName =
        targetReg?.sampleName ||
        (slot === 'high' ? targetZone?.sampleHigh : targetZone?.sampleLow) ||
        targetZone?.sampleLow ||
        targetZone?.sampleHigh;
      if (sampleName) {
        const buf = ctx.core.getSampleBuffer(sampleName);
        if (buf) {
          try {
            const dec = ctx.core.media.decodeWav(buf);
            if (dec.mono && dec.mono.length > 0) {
              return {
                hasAudio: true,
                sampleName,
                pcm: dec.mono,
                sampleRate: dec.sampleRate,
              };
            }
          } catch {
            // fall back to getZoneLoopEditorData below
          }
        }
      }
      const loopData = ctx.core.getZoneLoopEditorData(targetZone?.id, regionId);
      if (!loopData || loopData.monoPcm.length === 0) return null;
      return {
        hasAudio: true,
        sampleName: loopData.sampleName,
        pcm: loopData.monoPcm,
        sampleRate: loopData.sampleRate,
      };
    },
    onAuditionPcm: (pcm, sr) => {
      void ctx.core.auditionPcm?.(pcm, sr);
    },
    onStopAudition: () => ctx.core.stopAudition(),
    onCommitWizardInstrument: (payload) => {
      if (!ctx.session) return;
      ctx.session = ctx.core.replaceSessionInstrument({
        historyLabel: `Guided Wizard "${payload.expandedName || payload.modelName}"`,
        zones: payload.classicZones,
        extendedRegions: payload.extendedRegions,
        audioBuffers: payload.audioBuffers,
        sessionName: payload.modelName,
        modelName: payload.modelName,
        expandedName: payload.expandedName,
        parameterSet: payload.parameterSet,
        workingMode: payload.workingMode,
        ...(payload.category ? { detectedInstrumentCategory: payload.category } : {}),
        ...(payload.articulation ? { articulation: payload.articulation } : {}),
        ...(payload.extendedMetadata ? { extendedMetadata: payload.extendedMetadata } : {}),
        sfzIntrospection: payload.sfzIntrospection ?? null,
      });
      ctx.selectedZoneId = ctx.session.zones[0]?.id ?? null;
      ctx.telemetryDrawer.addLog(
        `Asistente Guiado: Preparado "${payload.expandedName}" (${payload.classicZones.length} zonas, modo ${payload.workingMode}, Set #${payload.parameterSet}).`
      );
      ctx.refreshUI();
    },
    onStartProcessModel: () => {
      void ctx.handleStartProcess();
    },
    onExportTimeCapsule: () => ctx.menus.exportModel(),
    onExportTimeCapsuleAs: () => ctx.menus.exportModelAs(),
    onSaveToAxionikDb: () => ctx.menus.saveToAxionikDb(),
    onExportSampler: (fmt) => ctx.rawSamplerExportModal.open(fmt),
    onExportZoneAiff: () => ctx.menus.exportZoneAiff(),
    onOpenAdvancedRecorder: () => ctx.audioRecorderModal.open(),
    onOpenAdvancedUniversalImport: () => ctx.universalImportModal.open(),
    onOpenAdvancedChopper: (wav, name) => {
      if (wav && name) {
        ctx.audioChopperModal.openWithAudioBuffer(wav, name);
      } else {
        void ctx.openAudioChopper();
      }
    },
    onOpenAdvancedLoopEditor: () => ctx.openLoopEditor(),
    onOpenAdvancedModelConfig: () => ctx.modelConfigModal.open('general'),
    onOpenBatchProcessorWithFiles: (files, originTitle) => {
      void ctx.batchModal.loadExpandedFiles(files, originTitle);
    },
    onOpenBatchProcessor: () => ctx.batchModal.open(),
  });
}

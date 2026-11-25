// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal Import & Batch Processor Modal Wiring
// ─────────────────────────────────────────────────────────

import { DEFAULT_AI_ASSISTANCE_CONFIG } from '../../core';
import { bridgeClient } from '../../core/bridge/BridgeClient';
import {
  buildArticulationFromParsedPreset,
  buildExtendedMetadataFromParsedPreset,
} from '../../core/import/presetPropagation';
import { BatchProcessorModal } from '../../ui/BatchProcessorModal';
import { UniversalImportModal } from '../../ui/UniversalImportModal';
import type { AppContext } from './appContext';

export function createUniversalImportModal(ctx: AppContext): UniversalImportModal {
  return new UniversalImportModal({
    media: ctx.core.media,
    importers: ctx.core.importers,
    getCurrentWorkingMode: () => ctx.session?.processConfig.workingMode ?? 'classic',
    onInjectBank: (data) => {
      if (!ctx.session) return;
      const fullExpandedName = (data.presetName || data.modelName || 'SamplerModel').trim();
      const classicShortName = (data.modelName || fullExpandedName).trim().slice(0, 11) || 'UNTITLED';
      const isDrumPreset = /drum|kit|perc/i.test(data.category || '');
      const articulation = buildArticulationFromParsedPreset(data);
      const extendedMetadata = buildExtendedMetadataFromParsedPreset(data);
      ctx.session = ctx.core.replaceSessionInstrument({
        historyLabel: `Universal Import "${fullExpandedName}"`,
        zones: data.classicZones,
        extendedRegions: data.extendedRegions,
        audioBuffers: data.audioBuffers,
        sessionName: fullExpandedName,
        modelName: classicShortName,
        expandedName: fullExpandedName,
        parameterSet: data.parameterSet,
        workingMode: data.workingMode,
        keyMappingMode: isDrumPreset ? 'drum' : 'chromatic',
        detectedInstrumentCategory: data.category,
        ...(articulation ? { articulation } : {}),
        extendedMetadata,
        sfzIntrospection: data.sfzIntrospection ?? null,
      });
      ctx.selectedZoneId = ctx.session.zones[0]?.id ?? null;
      ctx.telemetryDrawer.addLog(
        `Universal Import: Injected bank "${fullExpandedName}" (Classic MName: "${ctx.session.processConfig.modelName}", ${data.classicZones.length} zones, mode: ${data.workingMode}, category: ${data.category}, Set #${data.parameterSet}).`
      );
      ctx.refreshUI();
    },
    onOpenInAudioChopper: (audioBuf, filename, sliceFrames) => {
      ctx.audioChopperModal.openWithAudioBuffer(audioBuf, filename, sliceFrames);
    },
    onImportRawAudioFiles: (files) => {
      // FileList | File[] – cast to FileList (importMixedFilesOrZip iterates by index)
      void ctx.imports.importMixedFilesOrZip(files as FileList, 'audio', 'samples', 'Universal Import');
    },
    onOpenBatchProcessorWithFiles: (files, originTitle) => {
      void ctx.batchModal.loadExpandedFiles(files, originTitle);
    },
    onOpenBatchProcessor: () => {
      ctx.batchModal.open();
    },
    onBrowseFolder: () => {
      ctx.imports.triggerFolderImport();
    },
    onDropDirectoryHandle: (dirHandle) => {
      void ctx.imports.importFromDirectoryHandle(dirHandle, 'audio');
    },
    onImportFolderFileList: (files) => {
      void ctx.imports.importFromWebkitFileList(files, 'audio');
    },
  });
}

export function createBatchModal(ctx: AppContext): BatchProcessorModal {
  return new BatchProcessorModal({
    media: ctx.core.media,
    importers: ctx.core.importers,
    getCurrentProcessConfig: () =>
      ctx.session?.processConfig ?? {
        modelNumber: 1,
        modelName: 'Batch',
        complexity: 8,
        parameterSet: 0,
        targetFormat: 'dual',
        dspAlgorithm: 'legacy',
        workingMode: 'extended',
      },
    getCurrentWorkingMode: () => ctx.session?.processConfig.workingMode ?? 'classic',
    getAiEngineStatusLabel: () => {
      if (bridgeClient.isConnected()) {
        const hasGpu = Boolean(bridgeClient.getStatus().capabilities?.gpu);
        return hasGpu
          ? 'Local Companion Bridge (Python HTTP / CUDA GPU)'
          : 'Local Companion Bridge (Python HTTP / CPU)';
      }
      return 'Web Worker DSP & In-Browser Additive Engine';
    },
    getActiveSession: () => ctx.session ?? ctx.core.getSession(),
    inspectProcessSources: () => ctx.core.inspectProcessSources(),
    getLoadedSampleNames: () => ctx.core.getLoadedSampleNames(),
    validateCoverage: () => ctx.core.validateCoverage(),
    onOpenAiSettings: () => {
      ctx.settingsModal.open(
        'web',
        ctx.session?.processConfig.aiConfig ?? DEFAULT_AI_ASSISTANCE_CONFIG
      );
    },
    onStartSingleModelProcess: async (config, options) => {
      await ctx.executeSingleModelProcess(config, options);
    },
    onRefreshBankDrawer: () => {
      void ctx.refreshAxionikModels();
    },
  });
}

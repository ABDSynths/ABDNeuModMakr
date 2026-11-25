// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — CoreService Boundary Facades (P2.3)
// Encapsula codecs, slice/loop DSP e importadores detrás de CoreService
// para impedir accesos directos desde `src/ui/**`.
// ─────────────────────────────────────────────────────────

import { inspectKontaktFile } from '../../formats/KontaktParser.ts';
import { parseZipArchiveCapped } from '../../formats/ZipArchive.ts';
import {
  DEFAULT_SLICER_OPTIONS,
  buildSlicesFromBoundaries,
  buildSlicesFromMidiManifest,
  buildSlicesFromPhoneticWords,
  conformLoopToTargetBpm,
  deleteSlice,
  extractBoundaryFrames,
  moveSliceBoundary,
  normalizePeakPcm,
  sliceAudioBuffer,
  sliceAudioBufferPreservingManualCuts,
  splitSliceAtFrame,
  toggleSliceSilence,
} from '../dsp/AudioSlicerEngine.ts';
import { decompressRx2AudioCapped, isRx2Buffer } from '../dsp/DwopDecompressor.ts';
import {
  computeLoopSeamAnalysis,
  computeZoomedWaveformEnvelope,
  findSmartAutoLoop,
  snapFrameToNearestZeroCrossing,
  snapFrameToRisingZeroCrossing,
} from '../dsp/LoopEditorTools.ts';
import { parseSliceFileCapped } from '../dsp/SliceFileParser.ts';
import {
  decodeAiff,
  decodeWav,
  encodePcm16Wav,
  transcodeAnyAudioToWavBuffer,
} from '../dsp/WavDecoder.ts';
import {
  analyzeImportPreflight,
  applyPreflightImportAdaptations,
} from '../import/importPreflight.ts';
import {
  isNeuronBankOrModelInput,
  listNeuronBankModels,
  parseNeuronBankOrModelToPreset,
} from '../import/neuronBankImporter.ts';
import {
  buildArticulationFromParsedPreset,
  buildExtendedMetadataFromParsedPreset,
  buildUniversalImportBankPayload,
} from '../import/presetPropagation.ts';
import {
  listZipSamplerProgramsCapped,
  parseUniversalSamplerCapped,
} from '../import/rawSamplerParsers.ts';

export interface CoreMediaBoundary {
  readonly decodeWav: typeof decodeWav;
  readonly decodeAiff: typeof decodeAiff;
  readonly encodePcm16Wav: typeof encodePcm16Wav;
  readonly transcodeAnyAudioToWavBuffer: typeof transcodeAnyAudioToWavBuffer;
  readonly isRx2Buffer: typeof isRx2Buffer;
  readonly decompressRx2AudioCapped: typeof decompressRx2AudioCapped;
  readonly parseSliceFileCapped: typeof parseSliceFileCapped;
  readonly inspectKontaktFile: typeof inspectKontaktFile;
  readonly parseZipArchiveCapped: typeof parseZipArchiveCapped;
}

export interface CoreSlicerBoundary {
  readonly defaultOptions: typeof DEFAULT_SLICER_OPTIONS;
  readonly sliceAudioBuffer: typeof sliceAudioBuffer;
  readonly sliceAudioBufferPreservingManualCuts: typeof sliceAudioBufferPreservingManualCuts;
  readonly moveSliceBoundary: typeof moveSliceBoundary;
  readonly splitSliceAtFrame: typeof splitSliceAtFrame;
  readonly deleteSlice: typeof deleteSlice;
  readonly toggleSliceSilence: typeof toggleSliceSilence;
  readonly extractBoundaryFrames: typeof extractBoundaryFrames;
  readonly buildSlicesFromBoundaries: typeof buildSlicesFromBoundaries;
  readonly buildSlicesFromMidiManifest: typeof buildSlicesFromMidiManifest;
  readonly buildSlicesFromPhoneticWords: typeof buildSlicesFromPhoneticWords;
  readonly conformLoopToTargetBpm: typeof conformLoopToTargetBpm;
  readonly normalizePeakPcm: typeof normalizePeakPcm;
}

export interface CoreLoopToolsBoundary {
  readonly computeLoopSeamAnalysis: typeof computeLoopSeamAnalysis;
  readonly computeZoomedWaveformEnvelope: typeof computeZoomedWaveformEnvelope;
  readonly findSmartAutoLoop: typeof findSmartAutoLoop;
  readonly snapFrameToRisingZeroCrossing: typeof snapFrameToRisingZeroCrossing;
  readonly snapFrameToNearestZeroCrossing: typeof snapFrameToNearestZeroCrossing;
}

export interface CoreImportBoundary {
  readonly listZipSamplerProgramsCapped: typeof listZipSamplerProgramsCapped;
  readonly parseUniversalSamplerCapped: typeof parseUniversalSamplerCapped;
  readonly isNeuronBankOrModelInput: typeof isNeuronBankOrModelInput;
  readonly listNeuronBankModels: typeof listNeuronBankModels;
  readonly parseNeuronBankOrModelToPreset: typeof parseNeuronBankOrModelToPreset;
  readonly analyzeImportPreflight: typeof analyzeImportPreflight;
  readonly applyPreflightImportAdaptations: typeof applyPreflightImportAdaptations;
  readonly buildUniversalImportBankPayload: typeof buildUniversalImportBankPayload;
  readonly buildArticulationFromParsedPreset: typeof buildArticulationFromParsedPreset;
  readonly buildExtendedMetadataFromParsedPreset: typeof buildExtendedMetadataFromParsedPreset;
}

export function createCoreMediaBoundary(): CoreMediaBoundary {
  return Object.freeze({
    decodeWav,
    decodeAiff,
    encodePcm16Wav,
    transcodeAnyAudioToWavBuffer,
    isRx2Buffer,
    decompressRx2AudioCapped,
    parseSliceFileCapped,
    inspectKontaktFile,
    parseZipArchiveCapped,
  });
}

export function createCoreSlicerBoundary(): CoreSlicerBoundary {
  return Object.freeze({
    defaultOptions: DEFAULT_SLICER_OPTIONS,
    sliceAudioBuffer,
    sliceAudioBufferPreservingManualCuts,
    moveSliceBoundary,
    splitSliceAtFrame,
    deleteSlice,
    toggleSliceSilence,
    extractBoundaryFrames,
    buildSlicesFromBoundaries,
    buildSlicesFromMidiManifest,
    buildSlicesFromPhoneticWords,
    conformLoopToTargetBpm,
    normalizePeakPcm,
  });
}

export function createCoreLoopToolsBoundary(): CoreLoopToolsBoundary {
  return Object.freeze({
    computeLoopSeamAnalysis,
    computeZoomedWaveformEnvelope,
    findSmartAutoLoop,
    snapFrameToRisingZeroCrossing,
    snapFrameToNearestZeroCrossing,
  });
}

export function createCoreImportBoundary(): CoreImportBoundary {
  return Object.freeze({
    listZipSamplerProgramsCapped,
    parseUniversalSamplerCapped,
    isNeuronBankOrModelInput,
    listNeuronBankModels,
    parseNeuronBankOrModelToPreset,
    analyzeImportPreflight,
    applyPreflightImportAdaptations,
    buildUniversalImportBankPayload,
    buildArticulationFromParsedPreset,
    buildExtendedMetadataFromParsedPreset,
  });
}

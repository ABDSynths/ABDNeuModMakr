import type {
  DspAlgorithmMode,
  KeyMappingMode,
  ProcessConfig,
  TargetFormat,
  WorkingMode,
} from '../types.ts';
import {
  asFiniteNumber,
  fieldError,
  isRecord,
  MAX_MODEL_NAME_LEGACY,
  MAX_MODEL_NAME_MODERN,
  validateAiBridgeEndpoint,
} from './constantsAndGuards.ts';
import {
  validateAiConfig,
  validateCommonPlayback,
  validateMasterWaveConfig,
  validateUnifiedSurfaceConfig,
} from './processAudioConfigValidators.ts';
import {
  validateCoverArtwork,
  validateExtendedMetadata,
} from './processMetadataValidators.ts';

const TARGET_FORMATS: readonly TargetFormat[] = ['dual', 'legacy-neuron', 'modern-neural'];

/** S3/S6: sanea el `processConfig` de un `manifest.json` importado de ZIP. */
export function sanitizeImportedProcessConfig(raw: unknown, slot: number): Record<string, unknown> {
  if (!isRecord(raw)) return {};
  try {
    return validateProcessConfig({ ...raw, modelNumber: slot }) as unknown as Record<string, unknown>;
  } catch {
    const rest: Record<string, unknown> = { ...raw };
    delete rest.coverArtwork;
    const mw = rest.masterWaveConfig;
    if (isRecord(mw)) {
      try {
        rest.masterWaveConfig = { ...mw, aiBridgeEndpoint: validateAiBridgeEndpoint(mw.aiBridgeEndpoint) };
      } catch {
        delete rest.masterWaveConfig;
      }
    }
    return rest;
  }
}

export function validateProcessConfig(raw: unknown): ProcessConfig {
  const cfg: Record<string, unknown> = isRecord(raw) ? raw : {};
  const targetFormatRaw = cfg['targetFormat'] ?? 'dual';
  if (typeof targetFormatRaw !== 'string' || !TARGET_FORMATS.includes(targetFormatRaw as TargetFormat)) {
    throw fieldError('processConfig.targetFormat', "must be one of 'dual' | 'legacy-neuron' | 'modern-neural'");
  }
  const targetFormat = targetFormatRaw as TargetFormat;
  const nameLimit = targetFormat === 'modern-neural' ? MAX_MODEL_NAME_MODERN : MAX_MODEL_NAME_LEGACY;

  const modelNameRaw = cfg['modelName'] ?? 'MyModel';
  if (typeof modelNameRaw !== 'string') {
    throw fieldError('processConfig.modelName', 'must be a string');
  }
  const modelName = modelNameRaw.trim().slice(0, nameLimit) || 'MyModel';
  const expandedNameRaw = cfg['expandedName'];
  let expandedName: string | undefined;
  if (typeof expandedNameRaw === 'string' && expandedNameRaw.trim().length > 0) {
    expandedName = expandedNameRaw.trim().slice(0, MAX_MODEL_NAME_MODERN);
  } else if (modelNameRaw.trim().length > 0) {
    expandedName = modelNameRaw.trim().slice(0, MAX_MODEL_NAME_MODERN);
  }

  let workingMode: WorkingMode | undefined;
  if (cfg['workingMode'] !== undefined) {
    if (cfg['workingMode'] !== 'classic' && cfg['workingMode'] !== 'extended') {
      throw fieldError('processConfig.workingMode', "must be 'classic' | 'extended'");
    }
    workingMode = cfg['workingMode'];
  }
  let keyMappingMode: KeyMappingMode | undefined;
  if (cfg['keyMappingMode'] !== undefined) {
    if (cfg['keyMappingMode'] !== 'chromatic' && cfg['keyMappingMode'] !== 'drum') {
      throw fieldError('processConfig.keyMappingMode', "must be 'chromatic' | 'drum'");
    }
    keyMappingMode = cfg['keyMappingMode'];
  }
  let dspAlgorithm: DspAlgorithmMode | undefined;
  if (cfg['dspAlgorithm'] !== undefined) {
    if (cfg['dspAlgorithm'] !== 'legacy' && cfg['dspAlgorithm'] !== 'enhanced') {
      throw fieldError('processConfig.dspAlgorithm', "must be 'legacy' | 'enhanced'");
    }
    dspAlgorithm = cfg['dspAlgorithm'];
  }

  const slotNum = asFiniteNumber(cfg['modelNumber'] ?? 1);
  const complexityNum = asFiniteNumber(cfg['complexity'] ?? 8);
  const paramSetNum = asFiniteNumber(cfg['parameterSet'] ?? 0);
  if (slotNum === null || !Number.isInteger(slotNum) || slotNum < 0 || slotNum > 511) {
    throw fieldError('processConfig.modelNumber', 'must be an integer 0..511');
  }
  if (complexityNum === null || !Number.isInteger(complexityNum) || complexityNum < 1 || complexityNum > 10) {
    throw fieldError('processConfig.complexity', 'must be an integer 1..10');
  }
  if (paramSetNum === null || !Number.isInteger(paramSetNum) || paramSetNum < 0 || paramSetNum > 9) {
    throw fieldError('processConfig.parameterSet', 'must be an integer 0..9');
  }

  let sublibrary: string | undefined;
  if (typeof cfg['sublibrary'] === 'string' && cfg['sublibrary'].trim().length > 0) {
    const t = cfg['sublibrary'].trim();
    if (!t.includes('..') && t.length <= 64) sublibrary = t;
    else throw fieldError('processConfig.sublibrary', 'must be 1..64 chars sin ..');
  }
  let sublibraryOrdinal: number | undefined;
  if (cfg['sublibraryOrdinal'] !== undefined) {
    const n = asFiniteNumber(cfg['sublibraryOrdinal']);
    if (n === null || !Number.isInteger(n) || n < 1 || n > 9999) {
      throw fieldError('processConfig.sublibraryOrdinal', 'must be an integer 1..9999');
    }
    sublibraryOrdinal = n;
  }

  const masterWaveConfig = validateMasterWaveConfig(cfg['masterWaveConfig']);
  const commonPlayback = validateCommonPlayback(cfg['commonPlayback']);
  const coverArtwork = validateCoverArtwork(cfg['coverArtwork']);
  const aiConfig = validateAiConfig(cfg['aiConfig']);
  const unifiedSurfaceConfig = validateUnifiedSurfaceConfig(cfg['unifiedSurfaceConfig']);
  const extendedMetadata = validateExtendedMetadata(cfg['extendedMetadata']);

  return {
    modelNumber: slotNum,
    modelName,
    ...(expandedName !== undefined ? { expandedName } : {}),
    complexity: complexityNum,
    parameterSet: paramSetNum,
    targetFormat,
    ...(workingMode !== undefined ? { workingMode } : {}),
    ...(keyMappingMode !== undefined ? { keyMappingMode } : {}),
    ...(dspAlgorithm !== undefined ? { dspAlgorithm } : {}),
    ...(masterWaveConfig !== undefined ? { masterWaveConfig } : {}),
    ...(commonPlayback !== undefined ? { commonPlayback } : {}),
    ...(coverArtwork !== undefined ? { coverArtwork } : {}),
    ...(aiConfig !== undefined ? { aiConfig } : {}),
    ...(unifiedSurfaceConfig !== undefined ? { unifiedSurfaceConfig } : {}),
    ...(sublibrary !== undefined ? { sublibrary } : {}),
    ...(sublibraryOrdinal !== undefined ? { sublibraryOrdinal } : {}),
    ...(extendedMetadata !== undefined ? { extendedMetadata } : {}),
  };
}

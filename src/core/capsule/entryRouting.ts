// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Time Capsule entry routing
// Clasifica cada fichero expandido en su capa o en los ficheros de nivel superior.
// ─────────────────────────────────────────────────────────

import type { ModelProvenance, TimeCapsuleManifest } from '../types.ts';
import { isCoverBytesWithinImportCaps, isWebpBytes } from '../coverArtwork.ts';
import { EXPANDED_MODEL_V2_CAPSULE_PATH } from '../expandedModelWriter.ts';

export interface CapsuleExtractionState {
  manifest: TimeCapsuleManifest | null;
  provenance: ModelProvenance | null;
  rawSourceSamples: Map<string, ArrayBuffer>;
  legacyOriginalFiles: { name: string; data: Uint8Array }[];
  enhancedAudioSamples: Map<string, ArrayBuffer>;
  classicEnhancedFiles: { name: string; data: Uint8Array }[];
  extendedModelJson: string | null;
  expandedModelV2Json: string | null;
  coverWebpBytes: Uint8Array | null;
  topLevelModelFiles: { name: string; data: Uint8Array }[];
}

export function createCapsuleExtractionState(): CapsuleExtractionState {
  return {
    manifest: null,
    provenance: null,
    rawSourceSamples: new Map<string, ArrayBuffer>(),
    legacyOriginalFiles: [],
    enhancedAudioSamples: new Map<string, ArrayBuffer>(),
    classicEnhancedFiles: [],
    extendedModelJson: null,
    expandedModelV2Json: null,
    coverWebpBytes: null,
    topLevelModelFiles: [],
  };
}

function toArrayBufferCopy(u8: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(u8.byteLength);
  copy.set(u8);
  return copy.buffer;
}

function isAudioFileName(lowerBase: string): boolean {
  return lowerBase.endsWith('.wav') || lowerBase.endsWith('.aif') || lowerBase.endsWith('.aiff');
}

export function routeCapsuleEntry(
  state: CapsuleExtractionState,
  file: { name: string; data: Uint8Array }
): void {
  const normPath = file.name.replace(/\\/g, '/');
  if (normPath.includes('__MACOSX/')) return;
  const base = normPath.split('/').pop() ?? normPath;
  if (base.startsWith('._') || base === '.DS_Store') return;
  const lowerBase = base.toLowerCase();

  if (normPath === 'manifest.json' || normPath.endsWith('/manifest.json')) {
    try {
      const parsed = JSON.parse(new TextDecoder().decode(file.data)) as TimeCapsuleManifest;
      if (parsed && parsed.magic === 'NEURONMM_TIMECAPSULE') {
        state.manifest = parsed;
      }
    } catch {
      // ignore invalid manifest
    }
    return;
  }

  if (normPath === 'provenance.json' || normPath.endsWith('/provenance.json')) {
    try {
      const parsed = JSON.parse(new TextDecoder().decode(file.data)) as ModelProvenance;
      if (parsed && parsed.schemaVersion === '1.0') {
        state.provenance = parsed;
      }
    } catch {
      // ignore invalid provenance
    }
    return;
  }

  if (normPath.startsWith('01_raw_source/')) {
    if (isAudioFileName(lowerBase)) {
      state.rawSourceSamples.set(base, toArrayBufferCopy(file.data));
    }
    return;
  }

  if (normPath.startsWith('02_legacy_original/')) {
    state.legacyOriginalFiles.push({ name: base, data: file.data });
    return;
  }

  if (normPath.startsWith('03_enhanced_audio/')) {
    if (isAudioFileName(lowerBase)) {
      state.enhancedAudioSamples.set(base, toArrayBufferCopy(file.data));
    }
    return;
  }

  if (normPath.startsWith('04_classic_enhanced/')) {
    state.classicEnhancedFiles.push({ name: base, data: file.data });
    return;
  }

  if (normPath.startsWith('05_extended_model/')) {
    if (lowerBase.endsWith('.nmmodel') || lowerBase.endsWith('.neuronikmodel')) {
      state.extendedModelJson = new TextDecoder().decode(file.data);
    } else if (normPath === EXPANDED_MODEL_V2_CAPSULE_PATH) {
      state.expandedModelV2Json = new TextDecoder().decode(file.data);
    } else if (lowerBase === 'cover.webp') {
      // S6.4: solo se adopta si son bytes WebP reales; el resto se ignora
      // (un `cover.webp` falso dentro del ZIP no llega jamás a `<img src>`).
      // S6.7n: además con dimensiones declaradas dentro del tope — un VP8X
      // de 30 bytes puede declarar 16383×16383 (≈1 GB de bitmap al mostrarlo).
      const candidate = new Uint8Array(file.data);
      if (isWebpBytes(candidate) && isCoverBytesWithinImportCaps(candidate)) {
        state.coverWebpBytes = candidate;
      }
    }
    return;
  }

  state.topLevelModelFiles.push(file);
}

// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Time Capsule PKZIP packaging
// ─────────────────────────────────────────────────────────

import { createZipArchive } from '@abdsynths/shared/formats/neuron';
import type { ModelProvenance, TimeCapsuleManifest } from '../types.ts';
import { buildTimeCapsuleEntries } from './capsuleBuild.ts';
import type { TimeCapsuleBuildInput } from './types.ts';

/**
 * Packages a 5-Layer Time Capsule into a standard PKZIP archive.
 */
export function buildTimeCapsuleZipArchive(input: TimeCapsuleBuildInput): {
  zipBytes: Uint8Array;
  manifest: TimeCapsuleManifest;
  provenance: ModelProvenance;
} {
  const { entries, manifest, provenance } = buildTimeCapsuleEntries(input);
  return {
    zipBytes: createZipArchive(entries),
    manifest,
    provenance,
  };
}

// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Canonical .abdbank Archive Builder
// ─────────────────────────────────────────────────────────

import { createZipArchive, type ZipEntryInput } from '@abdsynths/shared/formats/neuron';
import type {
  AbdStructuredRomplerBank,
  AbdbankSampleEntry,
  CanonicalBankBuildOptions,
} from './types.ts';
import { sanitizeBankId, sanitizeBankName } from './taxonomy.ts';
import { deduplicateWavePool } from './wavePoolDedup.ts';
import { buildDrumKitPatches, buildTonePatches } from './patchBuilder.ts';

export interface CanonicalBankBuildResult {
  zipBytes: Uint8Array;
  manifest: AbdStructuredRomplerBank;
  bankId: string;
}

export function buildCanonicalAbdbank(
  samples: readonly AbdbankSampleEntry[],
  options: CanonicalBankBuildOptions
): CanonicalBankBuildResult {
  const cleanBankName = sanitizeBankName(options.bankName);
  const bankId = sanitizeBankId(options.bankId || cleanBankName);

  const optsWithCleanName: CanonicalBankBuildOptions = {
    ...options,
    bankName: cleanBankName,
    bankId,
  };

  const dedup = deduplicateWavePool(samples);
  const tones = buildTonePatches(dedup.wavePool, optsWithCleanName);
  const drumKits = buildDrumKitPatches(dedup.wavePool, optsWithCleanName, samples);

  const bankProfile = options.bankProfile
    || (options.isDrumKit || (tones.length === 0 && drumKits.length > 0) ? 'drum_kit' : 'rompler_patch');
  const compatibleEngines = options.compatibleEngines
    || (bankProfile === 'pcm_multisample' ? ['structured_rompler', 'emax_synth'] : ['structured_rompler']);

  const baseManifest: AbdStructuredRomplerBank = {
    schemaVersion: '1.0.0',
    formatId: 'abd_structured_rompler',
    bankName: cleanBankName,
    author: options.author || 'ABDSynths',
    targetHardwareFamily: options.targetHardwareFamily || 'Roland MC-303 / JV Series Clean-Room Compatible',
    bankProfile,
    compatibleEngines,
    wavePool: dedup.wavePool,
    tones,
    drumKits: drumKits.length > 0 ? drumKits : undefined,
  };

  const extra = typeof options.manifestExtra === 'function'
    ? options.manifestExtra({ sampleNameToWaveId: dedup.sampleNameToWaveId })
    : options.manifestExtra;
  const manifest = { ...baseManifest, ...(extra ?? {}) } as AbdStructuredRomplerBank;

  // Contract rule: manifest.json MUST be serialized compactly without extra spaces or indentation
  const manifestJson = JSON.stringify(manifest);

  // Contract rule: manifest.json MUST be the very first entry (entries[0])
  const entries: ZipEntryInput[] = [
    {
      path: 'manifest.json',
      data: manifestJson,
    },
    ...dedup.waveEntries,
    ...(options.extraEntries ?? []),
  ];

  const zipBytes = createZipArchive(entries);

  return {
    zipBytes,
    manifest,
    bankId,
  };
}

// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Wave Pool Deduplication & Key Formatting
// ─────────────────────────────────────────────────────────

import type { McxWaveDescriptor } from './types.ts';
import type { AbdbankSampleEntry } from './types.ts';

export interface DeduplicatedWave {
  descriptor: McxWaveDescriptor;
  samplePath: string;
  data: Uint8Array;
}

export interface WavePoolDedupResult {
  wavePool: McxWaveDescriptor[];
  waveEntries: Array<{ path: string; data: Uint8Array }>;
  sampleNameToWaveId: Map<string, string>;
}

function computeFnv1a32(bytes: Uint8Array): number {
  let hash = 0x811c9dc5;
  const len = bytes.length;
  // Sample up to 4096 bytes distributed if large to remain ultrafast
  const step = len > 4096 ? Math.floor(len / 4096) : 1;
  for (let i = 0; i < len; i += step) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function deduplicateWavePool(
  samples: readonly AbdbankSampleEntry[]
): WavePoolDedupResult {
  const hashToWaveId = new Map<number, string>();
  const sampleNameToWaveId = new Map<string, string>();
  const wavePool: McxWaveDescriptor[] = [];
  const waveEntries: Array<{ path: string; data: Uint8Array }> = [];

  let waveCounter = 0;

  for (const sample of samples) {
    const hash = computeFnv1a32(sample.data);
    const existingWaveId = hashToWaveId.get(hash);

    if (existingWaveId) {
      sampleNameToWaveId.set(sample.name, existingWaveId);
      continue;
    }

    const waveId = `w_${String(waveCounter++).padStart(4, '0')}`;
    hashToWaveId.set(hash, waveId);
    sampleNameToWaveId.set(sample.name, waveId);

    const safeBaseName = sample.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const cleanSampleName = safeBaseName.endsWith('.wav') ? safeBaseName : `${safeBaseName}.wav`;
    const samplePath = `samples/${cleanSampleName}`;

    waveEntries.push({
      path: samplePath,
      data: sample.data,
    });

    const isLoop = sample.loopMode === 'loop_continuous' || sample.loopMode === 'loop_sustain';

    // Contract rule: 'id' must be the first key in each wavePool descriptor
    const descriptor: McxWaveDescriptor = {
      id: waveId,
      name: sample.name.replace(/\.[^/.]+$/, ''),
      sourceKind: 'pcm_zone',
      stereo: (sample.channels ?? 1) > 1,
      assetUriLeft: samplePath,
      assetUriRight: (sample.channels ?? 1) > 1 ? samplePath : undefined,
      playMode: isLoop ? 'forward' : 'oneshot',
      rootKey: sample.rootKey ?? 60,
      fineTuneCents: sample.detuneCents ?? 0,
      loopStartFrame: sample.loopStart ?? 0,
      loopEndFrame: sample.loopEnd ?? 0,
    };

    wavePool.push(descriptor);
  }

  return { wavePool, waveEntries, sampleNameToWaveId };
}

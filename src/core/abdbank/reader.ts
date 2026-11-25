// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Canonical .abdbank Inspection & Preset Reader
// ─────────────────────────────────────────────────────────

import { parseZipArchiveCapped } from '../../formats/ZipArchive.ts';
import type { ParsedSamplerPreset, ParsedImportRegion } from '../import/rawSamplerParsers.ts';
import { resolveHartmannCategory } from './taxonomy.ts';
import type {
  AbdStructuredRomplerBank,
  AbdbankInspectionSummary,
  McxTonePatch,
  McxDrumKitPatch,
  McxWaveDescriptor,
} from './types.ts';

export async function readAbdbankManifest(
  bytes: Uint8Array
): Promise<{ manifest: AbdStructuredRomplerBank; entries: Array<{ path: string; data: Uint8Array }> }> {
  const entries = await parseZipArchiveCapped(bytes);
  const manifestEntry = entries.find((e) => e.path === 'manifest.json');
  if (!manifestEntry) {
    throw new Error("Missing 'manifest.json' in .abdbank archive");
  }
  const manifestStr = new TextDecoder('utf-8').decode(manifestEntry.data);
  const manifest = JSON.parse(manifestStr) as AbdStructuredRomplerBank;
  return { manifest, entries };
}

export async function inspectAbdbankBytes(bytes: Uint8Array): Promise<AbdbankInspectionSummary> {
  const { manifest, entries } = await readAbdbankManifest(bytes);
  const sampleFiles = entries
    .filter((e) => e.path.startsWith('samples/') && !e.path.endsWith('/'))
    .map((e) => e.path);

  const rawTones: McxTonePatch[] = manifest.tones ?? [];
  const tones = rawTones.map((t: McxTonePatch) => ({
    id: t.id,
    name: t.name,
    category: t.category,
    partialsCount: t.partials?.length ?? 0,
  }));

  const rawKits: McxDrumKitPatch[] = manifest.drumKits ?? [];
  const drumKits = rawKits.map((k: McxDrumKitPatch) => ({
    id: k.id,
    name: k.name,
    slotCount: k.slots?.length ?? 0,
  }));

  return {
    bankName: manifest.bankName,
    author: manifest.author,
    schemaVersion: manifest.schemaVersion,
    formatId: manifest.formatId,
    targetHardwareFamily: manifest.targetHardwareFamily,
    wavePoolCount: manifest.wavePool?.length ?? 0,
    tonesCount: tones.length,
    drumKitsCount: drumKits.length,
    tones,
    drumKits,
    sampleFiles,
  };
}

export async function parseAbdbankPreset(
  bytes: Uint8Array,
  programIndex = 0
): Promise<ParsedSamplerPreset> {
  const { manifest, entries } = await readAbdbankManifest(bytes);
  const audioBuffers = new Map<string, ArrayBuffer>();

  for (const entry of entries) {
    if (entry.path.startsWith('samples/')) {
      const fileName = entry.path.replace('samples/', '');
      const cleanBuf = new ArrayBuffer(entry.data.byteLength);
      new Uint8Array(cleanBuf).set(entry.data);
      audioBuffers.set(fileName, cleanBuf);
    }
  }

  const isDrum = Boolean(
    manifest.drumKits &&
    manifest.drumKits.length > 0 &&
    programIndex >= (manifest.tones?.length ?? 0)
  );
  const cat = resolveHartmannCategory(isDrum ? 8 : 7);

  const regions: ParsedImportRegion[] = [];
  const rawWaves: McxWaveDescriptor[] = manifest.wavePool ?? [];
  const waveMap = new Map<string, McxWaveDescriptor>(rawWaves.map((w: McxWaveDescriptor) => [w.id, w]));

  if (isDrum && manifest.drumKits && manifest.drumKits.length > 0) {
    const kit = manifest.drumKits[0];
    kit.slots.forEach((slot, idx) => {
      const wave = slot.toneId ? waveMap.get(slot.toneId) : undefined;
      const samplePath = wave?.assetUriLeft || `samples/${slot.name}.wav`;
      const sampleName = samplePath.replace('samples/', '');
      regions.push({
        id: `r_drum_${idx}`,
        sampleName,
        samplePath,
        lowKey: slot.midiNote,
        highKey: slot.midiNote,
        rootKey: slot.midiNote,
        lowVel: 1,
        highVel: 127,
        detuneCents: 0,
        loopMode: wave?.playMode === 'forward' ? 'loop_continuous' : 'no_loop',
        loopStart: wave?.loopStartFrame ?? 0,
        loopEnd: wave?.loopEndFrame ?? 0,
        volumeDb: 0,
        pan: slot.pan ?? 0,
        muteGroup: slot.muteGroup ?? 0,
      });
    });
  } else {
    rawWaves.forEach((wave, idx) => {
      const samplePath = wave.assetUriLeft || `samples/${wave.name}.wav`;
      const sampleName = samplePath.replace('samples/', '');
      regions.push({
        id: `r_wave_${idx}`,
        sampleName,
        samplePath,
        lowKey: 0,
        highKey: 127,
        rootKey: wave.rootKey ?? 60,
        lowVel: 1,
        highVel: 127,
        detuneCents: wave.fineTuneCents ?? 0,
        loopMode: wave.playMode === 'forward' ? 'loop_continuous' : 'no_loop',
        loopStart: wave.loopStartFrame ?? 0,
        loopEnd: wave.loopEndFrame ?? 0,
        volumeDb: 0,
        pan: 0,
      });
    });
  }

  return {
    format: 'abdsmpl',
    formatLabel: 'ABD Structured Rompler (.abdbank)',
    presetName: manifest.bankName,
    modelName: manifest.bankName,
    detectedCategory: cat.name,
    suggestedParameterSet: cat.id,
    regions,
    audioBuffers,
    author: manifest.author,
    description: `ABD Structured Rompler Soundbank (v${manifest.schemaVersion})`,
  };
}

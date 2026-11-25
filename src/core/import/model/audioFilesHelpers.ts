import type { MidiNote, Session, Zone } from '../../types.ts';
import { createZone } from '../../sessionFactory.ts';
import {
  DEFAULT_MODEL_NAMES,
  deriveModelNameFromSample,
  parseSampleFilenameByName,
} from '../../sampleNaming.ts';
import type { DecodedWav } from '../../dsp/WavDecoder.ts';
import { yieldToUI } from '../../asyncUtils.ts';
import { MAX_IMPORT_FILE_BYTES, type AudioImportHost } from './types.ts';

export interface ParsedSampleItem {
  name: string;
  rootKey: MidiNote;
  lowKey: MidiNote | null;
  isHighVelocity: boolean;
  detune: number;
}

export async function importSamplesFromFolder(
  host: AudioImportHost,
  _folderPath: string
): Promise<Zone[]> {
  let session = host.getSession();
  if (!session) session = await host.ensureSession('Imported Multisample');
  host.pushHistory('Import Samples Folder');
  session.zones = [
    createZone(0, 24, 35, 'Bass_24_C1.wav'),
    createZone(36, 60, 71, 'Piano_60_C4.wav'),
    createZone(72, 84, 95, 'Strings_84_C6.wav'),
    createZone(96, 108, 127, 'Pad_108_C8.wav'),
  ];
  host.ensureZoneDemoBuffers(session.zones);
  host.markDirty();
  return session.zones;
}

export function maybeAutoDeriveModelName(session: Session, sampleFilename: string): void {
  const current = session.processConfig.modelName.trim();
  if (!DEFAULT_MODEL_NAMES.has(current)) return;
  const maxLen = session.processConfig.targetFormat === 'modern-neural' ? 32 : 11;
  const derived = deriveModelNameFromSample(sampleFilename, maxLen);
  if (derived) {
    session.processConfig.modelName = derived;
    const baseClean = sampleFilename.replace(/\.[^/.]+$/, '').trim();
    session.processConfig.expandedName = baseClean || derived;
    if (DEFAULT_MODEL_NAMES.has(session.name.trim())) {
      session.name = derived;
    }
  }
}

export async function decodeSampleItems(
  host: AudioImportHost,
  candidateFiles: { name: string; buffer: ArrayBuffer }[],
  mode: 'samples' | 'by-name',
  oversizedNames: string[]
): Promise<{ items: ParsedSampleItem[]; skippedNames: string[] }> {
  const items: ParsedSampleItem[] = [];
  const skippedNames: string[] = [...oversizedNames];

  for (let fileIdx = 0; fileIdx < candidateFiles.length; fileIdx++) {
    const f = candidateFiles[fileIdx];
    if (fileIdx > 0 && fileIdx % 4 === 0) await yieldToUI(0);
    if (f.buffer.byteLength > MAX_IMPORT_FILE_BYTES) continue;

    let decoded: DecodedWav;
    try {
      decoded = host.registerSampleBuffer(f.name, f.buffer);
    } catch {
      skippedNames.push(f.name);
      continue;
    }

    const baseName = f.name.split(/[\\/]/).pop() ?? f.name;
    const byName = parseSampleFilenameByName(baseName, -1 as MidiNote);
    const isHighVelocity = byName.isHighVelocity;

    if (mode === 'by-name') {
      const rk = byName.rootKey >= 0 && byName.rootKey <= 127 ? byName.rootKey : 60;
      const lk = byName.lowKey >= 0 && byName.lowKey <= 127 ? byName.lowKey : rk;
      items.push({ name: baseName, rootKey: rk, lowKey: lk, isHighVelocity, detune: 0 });
      continue;
    }

    const inst = decoded.instrument;
    let rootKey: MidiNote;
    if (byName.rootKey >= 0 && byName.rootKey <= 127) {
      rootKey = byName.rootKey;
    } else if (inst && inst.rootKey >= 0 && inst.rootKey <= 127) {
      rootKey = inst.rootKey;
    } else {
      await yieldToUI(0);
      const detectedHz = host.detectPitch(decoded.channels[0], decoded.sampleRate);
      rootKey = detectedHz > 20
        ? Math.max(0, Math.min(127, Math.round(69 + 12 * Math.log2(detectedHz / 440))))
        : 60;
    }

    const hasExplicitNameLowKey =
      byName.lowKey >= 0 && byName.lowKey <= 127 && byName.lowKey !== byName.rootKey;
    const hasExplicitInstLowKey =
      inst !== undefined &&
      inst.lowKey >= 0 &&
      inst.lowKey <= 127 &&
      !(inst.lowKey === 0 && inst.highKey === 127 && candidateFiles.length > 1);

    const lowKey = hasExplicitNameLowKey
      ? byName.lowKey
      : hasExplicitInstLowKey
        ? inst!.lowKey
        : null;

    items.push({ name: baseName, rootKey, lowKey, isHighVelocity, detune: inst?.detune ?? 0 });
  }

  return { items, skippedNames };
}

export function buildZonesFromParsedItems(items: ParsedSampleItem[]): Zone[] {
  items.sort((a, b) => {
    const keyA = a.lowKey ?? a.rootKey;
    const keyB = b.lowKey ?? b.rootKey;
    if (keyA !== keyB) return keyA - keyB;
    if (a.rootKey !== b.rootKey) return a.rootKey - b.rootKey;
    return (a.isHighVelocity ? 1 : 0) - (b.isHighVelocity ? 1 : 0);
  });

  const grouped: {
    rootKey: MidiNote;
    lowKey: MidiNote | null;
    sampleLow: string | null;
    sampleHigh: string | null;
    velSplit: number;
    detune: number;
  }[] = [];

  for (const item of items) {
    const itemKey = item.lowKey ?? item.rootKey;
    const match = grouped.find((g) => {
      const gKey = g.lowKey ?? g.rootKey;
      if (gKey !== itemKey) return false;
      return item.isHighVelocity ? g.sampleHigh === null : g.sampleLow === null;
    });

    if (match && (item.isHighVelocity || match.sampleLow === null)) {
      if (item.isHighVelocity) match.sampleHigh = item.name;
      else match.sampleLow = item.name;
    } else {
      grouped.push({
        rootKey: item.rootKey,
        lowKey: item.lowKey,
        sampleLow: item.isHighVelocity ? null : item.name,
        sampleHigh: item.isHighVelocity ? item.name : null,
        velSplit: 64,
        detune: item.detune,
      });
    }
  }

  for (const g of grouped) {
    if (!g.sampleLow && g.sampleHigh) {
      g.sampleLow = g.sampleHigh;
      g.sampleHigh = null;
    }
  }

  const n = grouped.length;
  const computedLowKeys: MidiNote[] = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    if (i === 0) {
      computedLowKeys[i] = 0;
    } else {
      const prev = grouped[i - 1];
      const curr = grouped[i];
      const rawLow = curr.lowKey !== null ? curr.lowKey : Math.floor((prev.rootKey + curr.rootKey) / 2) + 1;
      computedLowKeys[i] = Math.max(computedLowKeys[i - 1] + 1, Math.min(128 - (n - i), rawLow));
    }
  }

  const newZones: Zone[] = [];
  for (let i = 0; i < n; i++) {
    const curr = grouped[i];
    const lowKey = computedLowKeys[i];
    const highKey = i === n - 1 ? 127 : computedLowKeys[i + 1] - 1;
    const rootKey = Math.max(lowKey, Math.min(highKey, curr.rootKey));
    const zone = createZone(lowKey, rootKey, highKey, curr.sampleLow);
    zone.sampleHigh = curr.sampleHigh;
    zone.velSplit = curr.velSplit;
    zone.detune = curr.detune;
    newZones.push(zone);
  }
  return newZones;
}

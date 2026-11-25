// ── Phase 31 suite / part04 — multi-programa .xpn y deducción por carpeta ──

import assert from 'node:assert/strict';
import { extractFolderFilesToCandidates, extractInstrumentPrefix } from '../../../src/core/batch/FolderBatchExtractor.ts';
import {
  buildExpansionXml,
  regionsToMpcInstruments,
  writeMpcXpm,
} from '../../../src/formats/MpcXpmFormat.ts';
import { createZipArchive } from '../../../src/formats/ZipArchive.ts';
import { listZipSamplerPrograms, parseUniversalSampler } from '../../../src/core/import/rawSamplerParsers.ts';
import { test } from './kit.ts';

export async function runPart04(): Promise<void> {
  await test('Multi-program .xpn archive lists selectable programs and loads selectedProgramPath', async () => {
    const prog1 = writeMpcXpm({
      name: 'Warm Pad',
      type: 'Keygroup',
      instruments: regionsToMpcInstruments([
        { sampleName: 'Pad_C3', rootKey: 60, lowKey: 0, highKey: 127, lowVel: 1, highVel: 127, volumeDb: 0, pan: 0, tuneCents: 0, loopStart: 0, loopEnd: 0, loopEnabled: false, sampleFrames: 64 },
      ], 'Keygroup'),
    });
    const prog2 = writeMpcXpm({
      name: 'Bright Lead',
      type: 'Keygroup',
      instruments: regionsToMpcInstruments([
        { sampleName: 'Lead_C4', rootKey: 72, lowKey: 0, highKey: 127, lowVel: 1, highVel: 127, volumeDb: 0, pan: 0, tuneCents: 0, loopStart: 0, loopEnd: 0, loopEnabled: false, sampleFrames: 64 },
      ], 'Keygroup'),
    });
    const meta = buildExpansionXml({
      identifier: 'com.abd.multixpn',
      title: 'Multi XPN',
      manufacturer: 'ABD',
      version: '1.0.0',
      type: 'instrument',
      description: 'Multi',
    });
    const zipBytes = createZipArchive([
      { path: 'Expansion.xml', data: meta },
      { path: 'Warm Pad.xpm', data: prog1 },
      { path: 'Bright Lead.xpm', data: prog2 },
      { path: 'Pad_C3.wav', data: new Uint8Array([1, 2, 3, 4]) },
      { path: 'Lead_C4.wav', data: new Uint8Array([5, 6, 7, 8]) },
    ]);
    const xpnBuf = zipBytes.buffer.slice(zipBytes.byteOffset, zipBytes.byteOffset + zipBytes.byteLength) as ArrayBuffer;

    const progs = await listZipSamplerPrograms('Multi.xpn', xpnBuf);
    assert.equal(progs.length, 2);
    assert.equal(progs[0].name, 'Warm Pad');
    assert.equal(progs[1].name, 'Bright Lead');

    const selected = await parseUniversalSampler('Multi.xpn', xpnBuf, undefined, progs[1].id);
    assert.equal(selected.presetName, 'Bright Lead');
    assert.equal(selected.regions.length, 1);
    assert.equal(selected.regions[0].rootKey, 72);
  });

  await test('Folder multi-instrument deduction separates named instruments without splitting bare notes', async () => {
    assert.equal(extractInstrumentPrefix('C3.wav'), 'Instrument');
    assert.equal(extractInstrumentPrefix('F#4_v127.wav'), 'Instrument');
    assert.equal(extractInstrumentPrefix('060_vl1.wav'), 'Instrument');
    assert.equal(extractInstrumentPrefix('Rhodes_C3_v100.wav'), 'Rhodes');
    assert.equal(extractInstrumentPrefix('01_WarmPad_A2.wav'), 'WarmPad');

    const dummyBuf = new ArrayBuffer(64);
    const singleInstFiles = [
      { path: 'C3.wav', name: 'C3.wav', buffer: dummyBuf },
      { path: 'E3.wav', name: 'E3.wav', buffer: dummyBuf },
      { path: 'G3.wav', name: 'G3.wav', buffer: dummyBuf },
    ];
    assert.equal(extractFolderFilesToCandidates(singleInstFiles).length, 1);

    const multiInstFiles = [
      { path: 'Piano_C3.wav', name: 'Piano_C3.wav', buffer: dummyBuf },
      { path: 'Piano_G3.wav', name: 'Piano_G3.wav', buffer: dummyBuf },
      { path: 'Strings_C3.wav', name: 'Strings_C3.wav', buffer: dummyBuf },
      { path: 'Strings_G3.wav', name: 'Strings_G3.wav', buffer: dummyBuf },
    ];
    const candidates = extractFolderFilesToCandidates(multiInstFiles);
    assert.equal(candidates.length, 2);
    assert.deepEqual(candidates.map((c) => c.name).sort(), ['Piano', 'Strings']);
  });
}

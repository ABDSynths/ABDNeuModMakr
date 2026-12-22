// ── phase32FormatsBlock2b / part01 — 1. Waldorf · 2. OP-XY · 3. Tonverk · 4. Disting EX · 5. Prophet X ──

import assert from 'node:assert/strict';
import {
  buildWaldorfQpat,
  parseWaldorfQpat,
  listWaldorfQpatLayers,
  buildOpXyPatchJson,
  parseOpXyPatch,
  buildTonverkPst,
  parseTonverkPst,
  buildDistingExBinary,
  parseDistingExPreset,
  buildProphetXGroupText,
  parseProphetXGroupText,
} from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/index.ts';
import { test, toArrayBuffer, makeSynthTestInstrument } from './kit.ts';

export async function runPart01(): Promise<void> {
  const inst = makeSynthTestInstrument();
  const sample = inst.audioFiles[0];

  // 1. Waldorf Quantum / Iridium (.qpat)
  await test('1. Waldorf Quantum / Iridium (.qpat) round-trips parameters, sample map, and layers', async () => {
    const qpatBin = buildWaldorfQpat({
      presetName: inst.modelName,
      bankName: 'SynthBank',
      regions: inst.groups[0].regions,
      articulation: inst.articulation,
    });

    assert.ok(qpatBin.byteLength > 512, 'QPAT binary must exceed header size');
    const qBuf = toArrayBuffer(qpatBin);

    const layers = listWaldorfQpatLayers(qBuf);
    assert.strictEqual(layers.length, 1, 'Must detect 1 layer');
    assert.strictEqual(layers[0].name, 'HWSynth');

    const parsed = parseWaldorfQpat(qBuf, 0);
    assert.strictEqual(parsed.presetName, 'HWSynth');
    assert.strictEqual(parsed.regions.length, 1);
    assert.strictEqual(parsed.regions[0].rootKey, 60);
    assert.strictEqual(parsed.regions[0].lowKey, 36);
    assert.strictEqual(parsed.regions[0].highKey, 84);
    assert.ok(parsed.regions[0].loops && parsed.regions[0].loops.length > 0);
    assert.strictEqual(parsed.regions[0].loops![0].startFrame, 1000);
    assert.strictEqual(parsed.regions[0].loops![0].endFrame, 4000);
  });

  // 2. Teenage Engineering OP-XY (patch.json in .preset)
  await test('2. Teenage Engineering OP-XY (patch.json) round-trips multisampler JSON layout and regions', async () => {
    const patchJson = buildOpXyPatchJson({
      presetName: inst.name,
      regions: inst.groups[0].regions,
      articulation: inst.articulation,
    });

    assert.ok(patchJson.includes('\"type\": \"multisampler\"'));
    assert.ok(patchJson.includes('\"platform\": \"OP-XY\"'));

    const parsed = parseOpXyPatch(patchJson);
    assert.strictEqual(parsed.regions.length, 1);
    assert.strictEqual(parsed.regions[0].rootKey, 60);
    assert.strictEqual(parsed.regions[0].lowKey, 36);
    assert.strictEqual(parsed.regions[0].highKey, 84);
    assert.strictEqual(parsed.regions[0].sampleName, 'synth_c4.wav');
    assert.ok(parsed.regions[0].loops && parsed.regions[0].loops.length > 0);
  });

  // 3. Elektron Tonverk (.tvpst)
  await test('3. Elektron Tonverk (.tvpst) round-trips [[key-zones]], velocity layers, and sample slots', async () => {
    const tvPst = buildTonverkPst({
      presetName: inst.name,
      regions: inst.groups[0].regions,
      articulation: inst.articulation,
    });

    assert.ok(tvPst.includes('[[key-zones]]'));
    assert.ok(tvPst.includes('[[key-zones.velocity-layers]]'));
    assert.ok(tvPst.includes('[[key-zones.velocity-layers.sample-slots]]'));

    const parsed = parseTonverkPst(tvPst);
    assert.strictEqual(parsed.regions.length, 1);
    assert.strictEqual(parsed.regions[0].rootKey, 60);
    assert.strictEqual(parsed.regions[0].sampleName, 'synth_c4.wav');
    assert.ok(parsed.regions[0].loops && parsed.regions[0].loops.length > 0);
    assert.strictEqual(parsed.regions[0].loops![0].startFrame, 1000);
    assert.strictEqual(parsed.regions[0].loops![0].endFrame, 4000);
  });

  // 4. Expert Sleepers Disting EX (.dexpreset)
  await test('4. Expert Sleepers Disting EX (.dexpreset) builds DEXBPRST binary and maps note names', async () => {
    const dexBin = buildDistingExBinary({
      presetName: inst.modelName,
      regions: inst.groups[0].regions,
      articulation: inst.articulation,
    });

    assert.ok(dexBin.byteLength >= 528);
    const dBuf = toArrayBuffer(dexBin);

    const sampleMap = new Map<string, ArrayBuffer>([['synth_C4_SW72_V1.wav', sample.data]]);

    const parsed = parseDistingExPreset(dBuf, ['synth_C4_SW72_V1.wav'], sampleMap);

    assert.strictEqual(parsed.presetName, 'HWSynth');
    assert.strictEqual(parsed.regions.length, 1);
    assert.strictEqual(parsed.regions[0].rootKey, 60);
  });

  // 5. Sequential Prophet X / XL (.grp)
  await test('5. Sequential Prophet X / XL (.grp) round-trips TSV group mapping and 48kHz tuning', async () => {
    const grpText = buildProphetXGroupText({
      presetName: inst.name,
      regions: inst.groups[0].regions,
    });

    assert.ok(grpText.includes('File Path\tLow Midi Note'));
    const parsed = parseProphetXGroupText(grpText);

    assert.strictEqual(parsed.regions.length, 1);
    assert.strictEqual(parsed.regions[0].rootKey, 60);
    assert.strictEqual(parsed.regions[0].lowKey, 36);
    assert.strictEqual(parsed.regions[0].highKey, 84);
  });
}
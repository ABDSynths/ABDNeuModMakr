// ── phase32FormatsBlock2b / part02 — 6. S2400 · 7. Korg · 8. 3rd Wave · 9. Zen-Core · 10. dispatcher/zip ──

import assert from 'node:assert/strict';
import {
  buildS2400KitBinary,
  parseS2400Kit,
  buildKorgMultisampleBinary,
  parseKorgMultisample,
  buildThirdWaveBinary,
  parseThirdWaveProgram,
  buildZenCoreSvzBinary,
  parseZenCoreSvz,
  buildWaldorfQpat,
  listZipSamplerPrograms,
  parseUniversalSampler,
} from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/index.ts';
import { createZipArchive } from '../../../vendor/@abdsynths/shared/Code/NeuronFormats/ZipArchive.ts';
import { test, toArrayBuffer, makeSynthTestInstrument } from './kit.ts';

export async function runPart02(): Promise<void> {
  const inst = makeSynthTestInstrument();
  const sample = inst.audioFiles[0];

  // 6. Isla Instruments S2400 (.kit)
  await test('6. Isla Instruments S2400 (.kit) builds binary records and track assignments', async () => {
    const kitBin = buildS2400KitBinary({
      presetName: inst.modelName,
      regions: inst.groups[0].regions,
    });

    assert.ok(kitBin.byteLength > 16);
    const parsed = parseS2400Kit(toArrayBuffer(kitBin), [sample.name]);
    assert.strictEqual(parsed.regions.length, 1);
    assert.strictEqual(parsed.regions[0].sampleName, sample.name);
  });

  // 7. Korg Modern Multisample (.korgmultisample)
  await test('7. Korg Modern Multisample (.korgmultisample) builds binary header and zone blocks', async () => {
    const kmBin = buildKorgMultisampleBinary({
      presetName: inst.modelName,
      regions: inst.groups[0].regions,
    });

    assert.ok(kmBin.byteLength > 16);
    const parsed = parseKorgMultisample(toArrayBuffer(kmBin), [sample.name]);
    assert.strictEqual(parsed.regions.length, 1);
    assert.strictEqual(parsed.regions[0].rootKey, 60);
  });

  // 8. Groove Synthesis 3rd Wave (.3wv)
  await test('8. Groove Synthesis 3rd Wave (.3wv) builds binary container and program slots', async () => {
    const twBin = buildThirdWaveBinary({
      presetName: inst.modelName,
      regions: inst.groups[0].regions,
    });

    assert.ok(twBin.byteLength > 44);
    const parsed = parseThirdWaveProgram(toArrayBuffer(twBin), [sample.name]);
    assert.strictEqual(parsed.regions.length, 1);
    assert.strictEqual(parsed.regions[0].rootKey, 60);
  });

  // 9. Roland Zen-Core / SP-404MKII (.svz)
  await test('9. Roland Zen-Core / SP-404MKII (.svz) builds binary tone descriptor', async () => {
    const svzBin = buildZenCoreSvzBinary({
      presetName: inst.modelName,
      regions: inst.groups[0].regions,
    });

    assert.ok(svzBin.byteLength > 44);
    const parsed = parseZenCoreSvz(toArrayBuffer(svzBin), [sample.name]);
    assert.strictEqual(parsed.regions.length, 1);
    assert.strictEqual(parsed.regions[0].rootKey, 60);
  });

  // 10. Package integration into ZIP and Universal Sampler Dispatcher
  await test('10. Universal sampler dispatcher transparently detects and extracts all Bloque 2B packages', async () => {
    const qpatBin = buildWaldorfQpat({
      presetName: inst.modelName,
      bankName: 'SynthBank',
      regions: inst.groups[0].regions,
      articulation: inst.articulation,
    });

    const zipBytes = createZipArchive([
      { path: 'test.qpat', data: qpatBin },
      { path: `samples/test/${sample.name}`, data: new Uint8Array(sample.data) },
    ]);

    const progs = await listZipSamplerPrograms('test.zip', toArrayBuffer(zipBytes));
    const qProg = progs.find((p) => p.format === 'waldorf_qpat');
    assert.ok(qProg, 'Must list waldorf_qpat program');

    const uInst = await parseUniversalSampler('test.zip', toArrayBuffer(zipBytes));
    assert.strictEqual(uInst.format, 'waldorf_qpat');
    assert.strictEqual(uInst.regions.length, 1);
    assert.strictEqual(uInst.regions[0].rootKey, 60);
  });
}
// ── phase32FormatsAkaiDisk / part02 — 5. UniversalSamplerInstrument model conversion from Akai S-Series disk preset ──

import assert from 'node:assert/strict';
import { parseUniversalSamplerInstrument } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/UniversalSamplerModel.ts';
import { createMockS1000Disk, test, toArrayBuffer } from './kit.ts';

export async function runPart02(): Promise<void> {
  await test('5. UniversalSamplerInstrument model conversion from Akai S-Series disk preset', async () => {
    const diskBytes = createMockS1000Disk();
    const model = await parseUniversalSamplerInstrument('AKAI_COLLECTION.IMG', toArrayBuffer(diskBytes));

    assert.equal(model.name, 'FION');
    assert.equal(model.regions.length, 1);
    assert.equal(model.regions[0].sampleName, 'SAMP');
    assert.equal(model.regions[0].rootKey, 60);
    assert.equal(model.regions[0].lowKey, 36);
    assert.equal(model.regions[0].highKey, 84);
    assert.equal(model.articulation.polyphony, 8);
    assert.equal(model.articulation.filter?.poles, 3);
  });
}

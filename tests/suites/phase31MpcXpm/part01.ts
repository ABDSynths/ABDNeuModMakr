// ── Phase 31 suite / part01 — conversiones, writer y round-trip sintético ──

import assert from 'node:assert/strict';
import {
  hzToMpcCutoff,
  mpcCutoffToHz,
  mpcEnvToSeconds,
  parseMpcXpmXml,
  regionsToMpcInstruments,
  secondsToMpcEnv,
  writeMpcXpm,
  type MpcSourceRegion,
} from '../../../src/formats/MpcXpmFormat.ts';
import { parseUniversalSampler } from '../../../src/core/import/rawSamplerParsers.ts';
import { REGIONS } from './fixtures.ts';
import { test } from './kit.ts';

export async function runPart01(): Promise<void> {
  await test('Envelope and cutoff conversions are inverse', () => {
    for (const s of [0.001, 0.05, 1, 12]) assert.ok(Math.abs(mpcEnvToSeconds(secondsToMpcEnv(s)) - s) < 1e-9);
    for (const hz of [100, 880, 5000]) assert.ok(Math.abs(mpcCutoffToHz(hzToMpcCutoff(hz)) - hz) < 1e-6);
    assert.equal(mpcEnvToSeconds(0), 0.001);
  });

  await test('Writer emits 128 instruments x 4 layers with MPC conventions', () => {
    const xml = writeMpcXpm({ name: 'Bass Test', type: 'Keygroup', instruments: regionsToMpcInstruments(REGIONS, 'Keygroup') });
    assert.equal((xml.match(/<Instrument number=/g) ?? []).length, 128);
    assert.equal((xml.match(/<Layer number=/g) ?? []).length, 512);
    assert.match(xml, /<KeygroupNumKeygroups>3<\/KeygroupNumKeygroups>/);
    assert.match(xml, /<RootNote>37<\/RootNote>/); // MIDI 36 + 1
    assert.match(xml, /<SampleName>Bass_C2<\/SampleName>/); // no extension
    assert.match(xml, /<TriggerMode>1<\/TriggerMode>/); // release keygroup
    assert.match(xml, /<Active>True<\/Active>/);
    assert.match(xml, /<Pan>0\.400000<\/Pan>/);
  });

  await test('Write -> read round trip preserves mapping', async () => {
    const xml = writeMpcXpm({ name: 'Bass Test', type: 'Keygroup', instruments: regionsToMpcInstruments(REGIONS, 'Keygroup') });
    const prog = parseMpcXpmXml(xml);
    assert.equal(prog.type, 'Keygroup');
    assert.equal(prog.instruments.length, 3);
    const kg1 = prog.instruments[0];
    assert.deepEqual([kg1.lowNote, kg1.highNote, kg1.layers.length], [36, 47, 2]);
    assert.equal(kg1.layers[0].rootNote, 36);
    assert.deepEqual([kg1.layers[0].velStart, kg1.layers[0].velEnd], [1, 63]);
    assert.equal(kg1.layers[0].tuneCoarse, 1);
    assert.equal(kg1.layers[0].tuneFine, 25);
    assert.equal(kg1.layers[0].loopEnabled, true);
    const preset = await parseUniversalSampler('bass.xpm', new TextEncoder().encode(xml).buffer as ArrayBuffer);
    assert.equal(preset.format, 'xpm');
    assert.equal(preset.regions.length, 4);
    const first = preset.regions[0];
    assert.equal(first.detuneCents, 125);
    assert.ok(Math.abs(first.volumeDb - -3) < 0.01);
    assert.equal(first.pan, -10);
    assert.equal(first.loopMode, 'loop_continuous');
  });

  await test('More than 4 layers spill into overlapping keygroups', () => {
    const many: MpcSourceRegion[] = Array.from({ length: 6 }, (_, i) => ({
      ...REGIONS[2], sampleName: `L${i}.wav`, lowVel: i * 20 + 1, highVel: i * 20 + 20,
    }));
    const insts = regionsToMpcInstruments(many, 'Keygroup');
    assert.equal(insts.length, 2);
    assert.equal(insts[0].layers.length, 4);
    assert.equal(insts[1].layers.length, 2);
    assert.equal(insts[1].lowNote, insts[0].lowNote);
  });

  await test('Drum program: pads map from note 36, RootNote 0', () => {
    const xml = writeMpcXpm({ name: 'Kit', type: 'Drum', instruments: regionsToMpcInstruments(REGIONS.slice(2, 3), 'Drum') });
    assert.match(xml, /<PadNote number="1"><Note>36<\/Note><\/PadNote>/);
    const prog = parseMpcXpmXml(xml);
    assert.equal(prog.type, 'Drum');
    assert.equal(prog.instruments[0].layers[0].rootNote, -1);
  });
}

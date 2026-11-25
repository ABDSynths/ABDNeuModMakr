// ── Phase 31 suite / part02 — XPN con Expansion.xml y corpus real (.xpm) ──

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import {
  buildExpansionXml,
  parseExpansionXml,
  parseMpcXpm,
  regionsToMpcInstruments,
  writeMpcXpm,
} from '../../../src/formats/MpcXpmFormat.ts';
import { createZipArchive } from '../../../src/formats/ZipArchive.ts';
import { parseUniversalSampler } from '../../../src/core/import/rawSamplerParsers.ts';
import { corpusFiles } from './corpus.ts';
import { REGIONS } from './fixtures.ts';
import { test } from './kit.ts';

export async function runPart02(): Promise<void> {
  await test('XPN expansion with Expansion.xml + program + WAV imports via universal parser', async () => {
    const xml = writeMpcXpm({ name: 'Bass Test', type: 'Keygroup', instruments: regionsToMpcInstruments(REGIONS, 'Keygroup') });
    const meta = buildExpansionXml({ identifier: 'com.abd.test', title: 'Test', manufacturer: 'ABD', version: '1.0.0', type: 'instrument', description: 'x' });
    assert.equal(parseExpansionXml(meta).identifier, 'com.abd.test');
    const zip = createZipArchive([
      { path: 'Expansion.xml', data: meta },
      { path: 'Bass Test.xpm', data: xml },
      { path: 'Bass_C2.WAV', data: new Uint8Array([1, 2, 3]) },
    ]);
    const preset = await parseUniversalSampler('test.xpn', zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength) as ArrayBuffer);
    assert.equal(preset.format, 'xpm');
    assert.equal(preset.regions[0].sampleName, 'Bass_C2.WAV'); // case-insensitive stem resolution
  });

  // ── Real corpus ────────────────────────────────────────────────────────
  const xpms = corpusFiles('.xpm').filter((p) => !p.includes('[Previews]'));

  await test(`Real corpus: every .xpm parses (${xpms.length} files)`, async () => {
    if (xpms.length === 0) return 'skip';
    let layers = 0;
    for (const f of xpms) {
      const prog = await parseMpcXpm(new Uint8Array(readFileSync(f)));
      assert.ok(prog.instruments.length > 0, `no instruments in ${f}`);
      layers += prog.instruments.reduce((a, i) => a + i.layers.length, 0);
    }
    assert.ok(layers > xpms.length);
  });

  await test('Real keygroup (Electric Bass) RootNote offset and sibling WAVs resolve', async () => {
    const f = xpms.find((p) => /Bass-GPS Bass-Clean\.xpm$/.test(p));
    if (!f) return 'skip';
    const prog = await parseMpcXpm(new Uint8Array(readFileSync(f)));
    assert.equal(prog.type, 'Keygroup');
    const kg = prog.instruments.find((i) => i.lowNote === 33);
    assert.ok(kg);
    assert.equal(kg.layers[0].rootNote, 34); // file RootNote 35 -> MIDI 34
    const dir = path.dirname(f);
    const wavs = new Set(readdirSync(dir).map((n) => n.toLowerCase()));
    assert.ok(wavs.has(`${kg.layers[0].sampleName.toLowerCase()}.wav`), 'sample stem must match sibling WAV');
  });

  await test('Real drum kit parses as Drum with pad notes', async () => {
    const f = xpms.find((p) => /Kit-Dirty Drummer Demo Kit\.xpm$/.test(p));
    if (!f) return 'skip';
    const prog = await parseMpcXpm(new Uint8Array(readFileSync(f)));
    assert.equal(prog.type, 'Drum');
    assert.equal(prog.padNotes[0], 36);
    assert.ok(prog.instruments[0].layers.length >= 1);
  });
}

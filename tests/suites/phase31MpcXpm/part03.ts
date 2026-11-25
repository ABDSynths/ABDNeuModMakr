// ── Phase 31 suite / part03 — MPC3 (.xpn/.xtd/.xty), MPC 1.x y WAV con cues ──

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parseMpcXpm } from '../../../src/formats/MpcXpmFormat.ts';
import { parseSliceFile } from '../../../src/core/dsp/SliceFileParser.ts';
import { mpcProgramToPreset, parseUniversalSampler } from '../../../src/core/import/rawSamplerParsers.ts';
import { corpusFiles } from './corpus.ts';
import { test } from './kit.ts';

export async function runPart03(): Promise<void> {
  await test('Real MPC3 .xpn (GZIP JSON programs) parses', async () => {
    const xpn = corpusFiles('.xpn').find((p) => /MPC3/.test(p));
    if (!xpn) return 'skip';
    const buf = readFileSync(xpn);
    const preset = await parseUniversalSampler(path.basename(xpn), buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
    assert.equal(preset.format, 'xpm');
    assert.ok(preset.regions.length > 0, 'MPC3 program should yield regions');
    assert.ok(preset.audioBuffers.size > 0);
  });

  await test('Real MPC3 track files: .xtd parses as Drum, .xty as Keygroup', async () => {
    const xtd = corpusFiles('.xtd').find((p) => /Kit-RDK 001 Rusty Drum Kit\.xtd$/.test(p));
    const xty = corpusFiles('.xty').find((p) => /Bass-GPS Bass-Clean\.xty$/.test(p));
    if (!xtd || !xty) return 'skip';
    const d = await parseMpcXpm(new Uint8Array(readFileSync(xtd)));
    assert.equal(d.type, 'Drum');
    assert.equal(d.name, 'Kit-RDK 001 Rusty Drum Kit');
    assert.ok(d.instruments.length > 0);
    const k = await parseMpcXpm(new Uint8Array(readFileSync(xty)));
    assert.equal(k.type, 'Keygroup');
    assert.ok(k.instruments.length > 0);
  });

  await test('Real MPC 1.x program (File_Version 1.7) reads <Name>', async () => {
    const f = corpusFiles('.xpn').find((p) => /The Reaper MPC Software Installer\.xpn$/.test(p));
    if (!f) return 'skip';
    const buf = readFileSync(f);
    const preset = await parseUniversalSampler(path.basename(f), buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
    assert.equal(preset.presetName, 'Bass-Reaper Upright Bass');
    assert.equal(preset.programCount, 3);
    assert.equal(preset.regions.filter((r) => preset.audioBuffers.has(r.sampleName)).length, preset.regions.length);
  });

  await test('Real MPC3 sliced WAV ("atem" chunk) slices pads via shared DRY slicer', async () => {
    const xtd = corpusFiles('.xtd').find((p) => /Kit-RDK 001 Rusty Drum Kit\.xtd$/.test(p));
    const wav = corpusFiles('.wav').find((p) => /MPC3-RDK Snares\.wav$/.test(p));
    if (!xtd || !wav) return 'skip';
    const wavBuf = readFileSync(wav);
    const wavAb = wavBuf.buffer.slice(wavBuf.byteOffset, wavBuf.byteOffset + wavBuf.byteLength) as ArrayBuffer;
    const sliceRes = parseSliceFile(wavAb, 'MPC3-RDK Snares.wav');
    assert.ok(sliceRes);
    assert.equal(sliceRes.format, 'wav-cue');
    assert.equal(sliceRes.markers.length, 76);
    assert.equal(sliceRes.markers[9].frame, 527098);
    assert.equal(sliceRes.markers[9].durationFrames, 594002 - 527098);

    const prog = await parseMpcXpm(new Uint8Array(readFileSync(xtd)));
    const preset = mpcProgramToPreset(prog, new Map([['MPC3-RDK Snares.wav', wavAb]]));
    assert.equal(preset.isSliceChain, true);
    assert.ok(preset.audioBuffers.has('MPC3-RDK Snares_slice_s09.wav'));
    assert.ok(preset.audioBuffers.has('MPC3-RDK Snares_slice_s06.wav'));
    assert.ok((preset.audioBuffers.get('MPC3-RDK Snares_slice_s09.wav')?.byteLength ?? 0) < wavAb.byteLength / 10);
  });
}

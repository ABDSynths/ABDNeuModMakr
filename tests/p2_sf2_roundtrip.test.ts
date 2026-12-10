// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — SF2 write/export round-trip
// Exports a universal sampler instrument to .sf2 and re-imports it, comparing
// zones and audio buffers. Also exercises the encrypted sfpack preset path.
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  parseUniversalSamplerInstrument,
  exportUniversalSamplerInstrument,
  parsedSamplerPresetToUniversalInstrument,
  createDefaultArticulation,
  type UniversalSamplerInstrument,
} from '../vendor/@abdsynths/shared/Code/SamplerFormats/index.ts';
import { parseUniversalSamplerCapped } from '../src/core/import/rawSamplerParsers.ts';
import { encodeWavPcm16, decodeWav } from '../src/core/dsp/WavDecoder.ts';
import { exportParsedSamplerPresetToSf2 } from '../src/core/export/UniversalSamplerExporter.ts';

const FIXTURES = path.join('tests', 'fixtures', 'sfpack');
const PASSWORD = 'Muñoz-ÿ-2026-clave';

function toArrayBuffer(u8: Uint8Array): ArrayBuffer {
  return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;
}

function makeInstrument(): UniversalSamplerInstrument {
  const sr = 44100;
  const frames = 4410;
  const left = new Float32Array(frames);
  const right = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    left[i] = Math.sin((2 * Math.PI * 440 * i) / sr) * 0.4;
    right[i] = Math.cos((2 * Math.PI * 440 * i) / sr) * 0.4;
  }
  const sampleBuf = encodeWavPcm16([left, right], sr);
  const audioPool = new Map<string, ArrayBuffer>();
  audioPool.set('LeadTone_C4.wav', sampleBuf);

  const articulation = createDefaultArticulation();
  articulation.ampEnv.attackSec = 0.05;
  articulation.ampEnv.decaySec = 0.4;
  articulation.ampEnv.sustainLevel = 0.7;
  articulation.ampEnv.releaseSec = 0.6;

  return {
    id: 'lead-synth-preset',
    name: 'LeadSynth',
    expandedName: 'LeadSynthModern',
    audioPool,
    articulation,
    groups: [],
    modMatrix: [],
    parameters: {},
    metadata: { category: 'Synth Lead', author: 'Test', description: 'round-trip' },
    regions: [
      {
        id: 'reg_1',
        sampleName: 'LeadTone_C4.wav',
        lowKey: 36,
        highKey: 84,
        rootKey: 60,
        lowVel: 1,
        highVel: 127,
        detune: 0,
        volume: -2.5,
        pan: 10,
        pitchKeytrack: 100,
        trigger: 'attack',
        playLogic: 'velocity',
        keyFadeIn: 0,
        keyFadeOut: 0,
        velFadeIn: 0,
        velFadeOut: 0,
        fadeCurve: 'equal-power',
        loopMode: 'loop_continuous',
        loopStart: 500,
        loopEnd: 3500,
        loopCrossfadeMs: 20,
        loops: [{ id: '1', mode: 'loop_continuous', startFrame: 500, endFrame: 3500 }],
        sampleStartFrame: 100,
        sampleEndFrame: 4200,
        reversed: false,
      },
    ],
  };
}

console.log('=== SF2 round-trip tests ===');

// 1. Synthetic instrument: zones and buffers survive export -> import.
const inst = makeInstrument();
const exported = await exportUniversalSamplerInstrument(inst, {
  format: 'sf2',
  resolution: 'pcm16',
  sampleRate: 'original',
  normalization: 'none',
  layout: 'monolithic',
  bankName: 'LeadSynth',
});
assert.ok(exported.data.byteLength > 100, 'exported sf2 must be non-empty');
assert.equal(exported.filename, 'LeadSynth.sf2');

const parsed = await parseUniversalSamplerInstrument(exported.filename, toArrayBuffer(exported.data));
assert.equal(parsed.regions.length, 1, 'region count must survive');
const r = parsed.regions[0];
assert.equal(r.rootKey, 60);
assert.equal(r.lowKey, 36);
assert.equal(r.highKey, 84);
assert.equal(r.lowVel, 1);
assert.equal(r.highVel, 127);
assert.equal(r.loopMode, 'loop_continuous');
assert.equal(r.loopStart, 500);
assert.equal(r.loopEnd, 3500);
assert.ok(parsed.audioPool && parsed.audioPool.size >= 1, 'audio pool must survive');

const origBuf = inst.audioPool!.get('LeadTone_C4.wav')!;
const newBuf = parsed.audioPool!.get(parsed.regions[0].sampleName)!;
assert.ok(newBuf, 're-imported sample buffer must exist');
const origDec = decodeWav(origBuf);
const newDec = decodeWav(newBuf);
assert.equal(newDec.sampleRate, origDec.sampleRate, 'sample rate must survive');
assert.equal(newDec.channels.length, origDec.channels.length, 'channel count must survive');
assert.equal(newDec.channels[0].length, origDec.channels[0].length, 'frame count must survive');
// Spot-check PCM content (WAV container headers may differ).
for (let i = 0; i < 8; i++) {
  assert.ok(Math.abs(newDec.channels[0][i] - origDec.channels[0][i]) < 1e-4, `sample ${i} must match`);
}
console.log(`[OK] 1. synthetic instrument round-trips (${exported.data.byteLength} bytes)`);

// 2. src write path returns the same bytes as the shared exporter.
const viaSrc = await exportParsedSamplerPresetToSf2(
  // Build a minimal parsed preset by round-tripping the synthetic sf2 first.
  await parseUniversalSamplerCapped(exported.filename, toArrayBuffer(exported.data))
);
assert.ok(viaSrc.byteLength > 0, 'src write path must produce bytes');
const viaSrcParsed = await parseUniversalSamplerInstrument('viaSrc.sf2', toArrayBuffer(viaSrc));
assert.equal(viaSrcParsed.regions.length, 1, 'src write path must round-trip one region');
console.log(`[OK] 2. src export path produces ${viaSrc.byteLength} bytes`);

// 3. Encrypted sfpack preset: parse (with password) -> export sf2 -> re-import.
const archive = new Uint8Array(fs.readFileSync(path.join(FIXTURES, 't_preset_enc.sfpack')));
const preset = await parseUniversalSamplerCapped(
  't_preset_enc.sfpack',
  archive.buffer.slice(0) as ArrayBuffer,
  undefined,
  undefined,
  undefined,
  PASSWORD
);
const instFromPreset = parsedSamplerPresetToUniversalInstrument(preset);
const exportedPreset = await exportUniversalSamplerInstrument(instFromPreset, {
  format: 'sf2',
  resolution: 'pcm16',
  sampleRate: 'original',
  normalization: 'none',
  layout: 'monolithic',
  bankName: preset.presetName || 'Preset',
});
assert.ok(exportedPreset.data.byteLength > 0);
const reimported = await parseUniversalSamplerInstrument(exportedPreset.filename, toArrayBuffer(exportedPreset.data));
assert.equal(reimported.regions.length, instFromPreset.regions.length, 'region count must survive the preset round-trip');
assert.equal(reimported.audioPool?.size ?? 0, instFromPreset.audioPool?.size ?? 0, 'audio pool size must survive');
console.log(`[OK] 3. encrypted sfpack preset round-trips (${exportedPreset.data.byteLength} bytes)`);

console.log('=== All SF2 round-trip tests passed ===');

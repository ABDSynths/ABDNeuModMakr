// ABDNeuModMakr — End-to-end: akai-cd export path (writeTargets.ts branch).
//
// Builds a minimal parsed preset in memory and runs it through the same
// exportPresetToTarget entry point the CLI uses, then round-trips the
// produced image with the Akai S1000 disk reader.
import assert from 'node:assert/strict';
import { exportPresetToTarget } from '../cli/export/writeTargets.ts';
import type { ParsedSamplerPreset } from '../src/core/import/rawSamplerParsers.ts';
import { AkaiS1000DiskReader, identifyAkaiDisk } from '../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiDiskFormat.ts';

function makePreset(): ParsedSamplerPreset {
  const frames = 512;
  const pcm = new Int16Array(frames);
  for (let i = 0; i < frames; i++) pcm[i] = Math.round(Math.sin((2 * Math.PI * 440 * i) / 44100) * 16000);
  const audioBuffers = new Map<string, ArrayBuffer>();
  audioBuffers.set('tone.wav', pcm.buffer.slice(0));
  return {
    format: 'sfz',
    formatLabel: 'SFZ',
    presetName: 'TestTone',
    modelName: 'TestTone',
    detectedCategory: 'Synth',
    suggestedParameterSet: 7,
    regions: [
      {
        id: 'r0',
        sampleName: 'tone.wav',
        samplePath: 'tone.wav',
        rootKey: 60,
        lowKey: 36,
        highKey: 84,
        lowVel: 1,
        highVel: 127,
        detuneCents: 0,
        volumeDb: 0,
        pan: 0,
        loopMode: 'no_loop',
        loopStart: 0,
        loopEnd: 0,
      },
    ],
    audioBuffers,
    sampleRate: 44100,
  };
}

console.log('=== akai-cd export end-to-end ===');

const preset = makePreset();
const out = await exportPresetToTarget(preset, 'akai-cd', { bankName: 'TestTone' });

assert.equal(out.format, 'akai-cd');
assert.equal(out.filename, 'TestTone.akai-cd.img');
assert.ok(out.data instanceof Uint8Array, 'export must return bytes');
assert.ok(out.data.byteLength > 0, 'image must be non-empty');

const image = out.data instanceof Uint8Array ? out.data : new Uint8Array(out.data);
assert.equal(identifyAkaiDisk(image), 's1000', 'image must identify as S1000');

const reader = new AkaiS1000DiskReader(image);
const programs = reader.listPrograms();
assert.ok(programs.length >= 1, 'image must contain at least one program');
assert.equal(programs[0].name, 'TESTTONE');

console.log('  [OK] akai-cd export produces a valid, round-trippable S1000 image');
console.log('=== AKAI CD EXPORT END-TO-END PASSED ===');
// ── Phase 3 suite / part02 — Import by Name vs Import Samples ──

import { WebAudioPipeline } from '../../../src/core/WebAudioPipeline.ts';
import { encodePcm16Wav, synthesizeDemoWav } from '../../../src/core/dsp/WavDecoder.ts';
import { assert } from './kit.ts';

export async function runPart02(): Promise<WebAudioPipeline> {
  // 3. Test `importAudioFiles` in `'by-name'` mode (`Ctrl+N`) vs `'samples'` mode (`Ctrl+I`)
  console.log('3. Testing `importAudioFiles` (`by-name` velocity merging & contiguous 0..127 zones)...');
  const core = new WebAudioPipeline();
  await core.init();
  await core.newSession('ImportByNameTest');

  const wavLow1 = synthesizeDemoWav('strings', 48, 44100, 0.25);
  const wavLow2 = synthesizeDemoWav('strings', 60, 44100, 0.25);
  const wavHigh2 = synthesizeDemoWav('strings', 60, 44100, 0.25);
  const wavLow3 = synthesizeDemoWav('strings', 72, 44100, 0.25);

  const zonesByName = await core.importAudioFiles(
    [
      { name: 'Flute_72_68.wav', buffer: wavLow3 },
      { name: 'Flute_60_54_v2.wav', buffer: wavHigh2 },
      { name: 'Flute_48_36.wav', buffer: wavLow1 },
      { name: 'Flute_60_54_v1.wav', buffer: wavLow2 },
    ],
    'by-name'
  );

  assert(zonesByName.length === 3, `Expected 3 merged zones, got ${zonesByName.length}`);
  assert(
    zonesByName[0].lowKey === 0 && zonesByName[0].rootKey === 48 && zonesByName[0].highKey === 53,
    `Zone 0 bounds mismatch: ${JSON.stringify(zonesByName[0])}`
  );
  assert(
    zonesByName[1].lowKey === 54 &&
      zonesByName[1].rootKey === 60 &&
      zonesByName[1].highKey === 67 &&
      zonesByName[1].sampleLow === 'Flute_60_54_v1.wav' &&
      zonesByName[1].sampleHigh === 'Flute_60_54_v2.wav',
    `Zone 1 velocity merge mismatch: ${JSON.stringify(zonesByName[1])}`
  );
  assert(
    zonesByName[2].lowKey === 68 && zonesByName[2].rootKey === 72 && zonesByName[2].highKey === 127,
    `Zone 2 bounds mismatch: ${JSON.stringify(zonesByName[2])}`
  );
  assert(core.validateCoverage().length === 0, 'Expected 0 coverage errors after Import by Name');
  console.log('   -> `Import by Name` merged v1/v2 layers and mapped [0..53], [54..67], [68..127].');

  // Test `Import Samples` (`samples` mode) reading embedded `smpl` metadata
  const customSmplWav = encodePcm16Wav(new Float32Array(4410), 44100, {
    rootKey: 64,
    lowKey: 0,
    highKey: 127,
    detune: -12,
  });
  const zonesByInst = await core.importAudioFiles(
    [{ name: 'MysterySample.wav', buffer: customSmplWav }],
    'samples'
  );
  assert(zonesByInst.length === 1, 'Expected 1 zone');
  assert(zonesByInst[0].rootKey === 64, `Expected rootKey=64 from smpl chunk, got ${zonesByInst[0].rootKey}`);
  assert(zonesByInst[0].detune === -12, `Expected detune=-12 from smpl chunk, got ${zonesByInst[0].detune}`);
  console.log('   -> `Import Samples` embedded `smpl`/`INST` metadata extraction verified.');

  return core;
}

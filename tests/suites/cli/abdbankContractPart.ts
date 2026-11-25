// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI Test Suite — abdbank Contract Part
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { buildCanonicalAbdbank } from '../../../src/core/abdbank/builder.ts';
import { validateAbdbankBytes } from '../../../src/core/abdbank/validator.ts';
import { inspectAbdbankBytes, parseAbdbankPreset } from '../../../src/core/abdbank/reader.ts';
import { parseZipArchiveCapped } from '../../../src/formats/ZipArchive.ts';
import { sanitizeBankId, sanitizeBankName } from '../../../src/core/abdbank/taxonomy.ts';
import { synthesizeDemoWav } from '../../../src/core/dsp/WavDecoder.ts';
import type { AbdbankSampleEntry } from '../../../src/core/abdbank/types.ts';

export async function runAbdbankContractTests(): Promise<void> {
  const wavBuf = synthesizeDemoWav('strings', 60, 44100, 0.25);
  const sampleData = new Uint8Array(wavBuf);

  const samples: AbdbankSampleEntry[] = [
    {
      name: 'lead_c4.wav',
      data: sampleData,
      rootKey: 60,
      loopMode: 'loop_continuous',
      loopStart: 100,
      loopEnd: 2000,
    },
    {
      name: 'lead_duplicate.wav',
      data: sampleData, // Identical data -> should be deduplicated
      rootKey: 60,
    },
  ];

  // 1. Name and ID sanitization
  assert.equal(sanitizeBankName('My_Awesome_Synth_Bank'), 'My Awesome Synth Bank');
  assert.equal(sanitizeBankId('My Awesome Synth Bank!'), 'my_awesome_synth_bank');

  // 2. Build canonical soundbank
  const buildRes = buildCanonicalAbdbank(samples, {
    bankName: 'Test_Bank_Name',
    author: 'TestAuthor',
    category: 'Synth / Pads / Leads',
  });

  assert.equal(buildRes.manifest.bankName, 'Test Bank Name');
  assert.equal(buildRes.bankId, 'test_bank_name');
  assert.ok(buildRes.zipBytes.length > 0);

  // 3. Contract check: manifest.json MUST be entries[0]
  const entries = await parseZipArchiveCapped(buildRes.zipBytes);
  assert.equal(entries[0].path, 'manifest.json');

  // 4. Contract check: manifest.json serialized compactly
  const manifestRaw = new TextDecoder('utf-8').decode(entries[0].data);
  assert.ok(!manifestRaw.includes('\n'), 'Manifest JSON must be compact without linebreaks');
  assert.ok(manifestRaw.startsWith('{"schemaVersion":"1.0.0"'));

  // 5. Contract check: wavePool deduplication
  assert.equal(buildRes.manifest.wavePool.length, 1, 'Identical sample data must be deduplicated in wavePool');
  assert.equal(buildRes.manifest.wavePool[0].id, 'w_0000');

  // 6. Contract check: 'id' must be the first key in wavePool descriptor
  const waveKeys = Object.keys(buildRes.manifest.wavePool[0]);
  assert.equal(waveKeys[0], 'id', "Property 'id' must be the first serialized key of McxWaveDescriptor");

  // 7. Validate soundbank bytes
  const valReport = await validateAbdbankBytes(buildRes.zipBytes);
  assert.equal(valReport.ok, true, `Expected validation ok, errors: ${valReport.errors.join('; ')}`);
  assert.equal(valReport.stats.wavePoolCount, 1);
  assert.equal(valReport.stats.tonesCount, 1);

  // 8. Inspect soundbank bytes
  const inspectSummary = await inspectAbdbankBytes(buildRes.zipBytes);
  assert.equal(inspectSummary.bankName, 'Test Bank Name');
  assert.equal(inspectSummary.wavePoolCount, 1);
  assert.equal(inspectSummary.tones.length, 1);

  // 9. Read back as sampler preset
  const preset = await parseAbdbankPreset(buildRes.zipBytes);
  assert.equal(preset.format, 'abdsmpl');
  assert.equal(preset.presetName, 'Test Bank Name');
  assert.equal(preset.regions.length, 1);
  assert.ok(preset.audioBuffers.size >= 1);
}

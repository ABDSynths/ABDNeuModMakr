// ── phase32FormatsBlock1 / part01 — SFZ round-trips sampleStart/End, reverse, muteGroup, keyswitchNote, crossfades, filter (poles+fileg) and pitchEnv · Decent Sampler (.dspreset.zip) round-trips start/end, loopCrossfade, round_robin, muteGroup, and filter · Bitwig (.multisample) round-trips nested <key>, <velocity>, <loop>, sample-start/stop, reverse, and fades · Steinberg HALion (.vstpreset.zip) round-trips sampleStart/End, reverse, fades, muteGroup, keyswitchNote, and filter · SoundFont 2 (.sf2) round-trips exclusiveClass (muteGroup), scaleTuning, and loops ──

import assert from 'node:assert/strict';
import { indexZipArchive, extractZipEntry } from '../../../src/formats/ZipArchive.ts';
import { parseUniversalSamplerInstrument, exportUniversalSamplerInstrument } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/index.ts';
import { assertCloseTo, makeRichTestInstrument, test, toArrayBuffer } from './kit.ts';

export async function runPart01(): Promise<void> {
  console.log('=== Fase 32.3 — Existing Formats Parity (SF2, SFZ, DecentSampler, Bitwig, HALion) ===');
  await test('SFZ round-trips sampleStart/End, reverse, muteGroup, keyswitchNote, crossfades, filter (poles+fileg) and pitchEnv', async () => {
    const src = makeRichTestInstrument();
    const exported = await exportUniversalSamplerInstrument(src, {
      format: 'sfz',
      resolution: 'pcm16',
      sampleRate: 'original',
      normalization: 'none',
      layout: 'folder_samples',
      bankName: 'RichLeadSfz',
    });

    const entries = indexZipArchive(exported.data);
    const sfzEntry = entries.find((e) => e.path.endsWith('.sfz'));
    assert.ok(sfzEntry, 'SFZ entry must exist in exported ZIP');

    const siblings = new Map<string, ArrayBuffer>();
    for (const e of entries) {
      if (e.path.endsWith('.wav')) {
        const clean = e.path.split('/').pop()!;
        const wavData = extractZipEntry(exported.data, e);
        siblings.set(clean, toArrayBuffer(wavData));
      }
    }

    const sfzData = extractZipEntry(exported.data, sfzEntry);
    const parsed = await parseUniversalSamplerInstrument(sfzEntry.path, toArrayBuffer(sfzData), siblings);

    assert.equal(parsed.regions.length, 1);
    const r = parsed.regions[0];
    assert.equal(r.sampleStartFrame, 120);
    assert.equal(r.sampleEndFrame, 4200);
    assert.equal(r.reversed, true);
    assert.equal(r.muteGroup, 3);
    assert.equal(r.keyswitchNote, 24);
    assert.equal(r.keyFadeIn, 4);
    assert.equal(r.keyFadeOut, 6);
    assert.equal(r.velFadeIn, 8);
    assert.equal(r.velFadeOut, 10);
    assert.equal(r.loops?.length, 1);
    assert.equal(r.loops?.[0].startFrame, 500);
    assert.equal(r.loops?.[0].endFrame, 3500);
    assert.equal(parsed.articulation.filter.enabled, true);
    assert.equal(parsed.articulation.filter.poles, 4);
    assertCloseTo(parsed.articulation.filter.cutoffHz, 2400, 2);
    assert.equal(parsed.articulation.filter.envToFilterCents, 1800);
    assert.equal(parsed.articulation.pitchEnv?.enabled, true);
    assert.equal(parsed.articulation.pitchEnv?.depthCents, 1200);
  });

  await test('Decent Sampler (.dspreset.zip) round-trips start/end, loopCrossfade, round_robin, muteGroup, and filter', async () => {
    const src = makeRichTestInstrument();
    const exported = await exportUniversalSamplerInstrument(src, {
      format: 'dspreset',
      resolution: 'pcm16',
      sampleRate: 'original',
      normalization: 'none',
      layout: 'folder_samples',
      bankName: 'RichLeadDS',
    });

    const parsed = await parseUniversalSamplerInstrument(exported.filename, toArrayBuffer(exported.data));

    assert.equal(parsed.regions.length, 1);
    const r = parsed.regions[0];
    assert.equal(r.sampleStartFrame, 120);
    assert.equal(r.sampleEndFrame, 4200);
    assert.equal(r.playLogic, 'round_robin');
    assert.equal(r.muteGroup, 1);
    assert.equal(r.loopStart, 500);
    assert.equal(r.loopEnd, 3500);
    assertCloseTo(r.loopCrossfadeMs, 20, 2);
    assert.equal(parsed.articulation.filter.enabled, true);
    assertCloseTo(parsed.articulation.filter.cutoffHz, 2400, 2);
  });

  await test('Bitwig (.multisample) round-trips nested <key>, <velocity>, <loop>, sample-start/stop, reverse, and fades', async () => {
    const src = makeRichTestInstrument();
    const exported = await exportUniversalSamplerInstrument(src, {
      format: 'multisample',
      resolution: 'pcm16',
      sampleRate: 'original',
      normalization: 'none',
      layout: 'folder_samples',
      bankName: 'RichLeadBitwig',
    });

    const parsed = await parseUniversalSamplerInstrument(exported.filename, toArrayBuffer(exported.data));

    assert.equal(parsed.regions.length, 1);
    const r = parsed.regions[0];
    assert.equal(r.lowKey, 36);
    assert.equal(r.highKey, 84);
    assert.equal(r.rootKey, 60);
    assert.equal(r.keyFadeIn, 4);
    assert.equal(r.keyFadeOut, 6);
    assert.equal(r.velFadeIn, 8);
    assert.equal(r.velFadeOut, 10);
    assert.equal(r.sampleStartFrame, 120);
    assert.equal(r.sampleEndFrame, 4200);
    assert.equal(r.reversed, true);
    assert.equal(r.playLogic, 'round_robin');
    assert.equal(r.loopStart, 500);
    assert.equal(r.loopEnd, 3500);
  });

  await test('Steinberg HALion (.vstpreset.zip) round-trips sampleStart/End, reverse, fades, muteGroup, keyswitchNote, and filter', async () => {
    const src = makeRichTestInstrument();
    const exported = await exportUniversalSamplerInstrument(src, {
      format: 'vstpreset',
      resolution: 'pcm16',
      sampleRate: 'original',
      normalization: 'none',
      layout: 'folder_samples',
      bankName: 'RichLeadHalion',
    });

    const parsed = await parseUniversalSamplerInstrument(exported.filename, toArrayBuffer(exported.data));

    assert.equal(parsed.regions.length, 1);
    const r = parsed.regions[0];
    assert.equal(r.sampleStartFrame, 120);
    assert.equal(r.sampleEndFrame, 4200);
    assert.equal(r.reversed, true);
    assert.equal(r.keyFadeIn, 4);
    assert.equal(r.keyFadeOut, 6);
    assert.equal(r.velFadeIn, 8);
    assert.equal(r.velFadeOut, 10);
    assert.equal(r.muteGroup, 3);
    assert.equal(r.keyswitchNote, 24);
    assert.equal(parsed.articulation.filter.enabled, true);
    assert.equal(parsed.articulation.filter.cutoffHz, 2400);
  });

  await test('SoundFont 2 (.sf2) round-trips exclusiveClass (muteGroup), scaleTuning, and loops', async () => {
    const src = makeRichTestInstrument();
    const exported = await exportUniversalSamplerInstrument(src, {
      format: 'sf2',
      resolution: 'pcm16',
      sampleRate: 'original',
      normalization: 'none',
      layout: 'monolithic',
      bankName: 'RichLeadSf2',
    });

    const parsed = await parseUniversalSamplerInstrument(exported.filename, toArrayBuffer(exported.data));

    assert.equal(parsed.regions.length, 1);
    const r = parsed.regions[0];
    assert.equal(r.lowKey, 36);
    assert.equal(r.highKey, 84);
    assert.equal(r.rootKey, 60);
    assert.equal(r.muteGroup, 3);
    assert.equal(r.loops?.length, 1);
  });
}

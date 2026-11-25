// ── phase32FormatsBlock1 / part02 — 1. Ableton Sampler (.adv.zip) packs GZIP XML and round-trips parts, fades, reverse, filter, and pitchEnv · 2. Apple Logic EXS24 (.exs.zip) builds SOBT binary blocks and round-trips zones, groups, samples, and params · 3. TAL-Sampler (.talsmpl.zip) round-trips non-linear volume/ADSR/cutoff laws, layers, reverse, and pitch modmatrix · 4. CWITEC TX16Wx (.txprog.zip) round-trips <tx:wave>, <tx:loop>, <tx:soundshape>, <tx:group> and <tx:region> · 5. Korg Trinity/Triton/M3 (.kmp.zip) builds Big-Endian .KMP + .KSF + .KSC and round-trips zones + PCM audio ──

import assert from 'node:assert/strict';
import { parseUniversalSamplerInstrument, exportUniversalSamplerInstrument } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/index.ts';
import { assertCloseTo, makeRichTestInstrument, test, toArrayBuffer } from './kit.ts';

export async function runPart02(): Promise<void> {
  console.log('\n=== Fase 32.4 (Bloque 1) — 6 New Sampler Formats Round-Trip ===');
  await test('1. Ableton Sampler (.adv.zip) packs GZIP XML and round-trips parts, fades, reverse, filter, and pitchEnv', async () => {
    const src = makeRichTestInstrument();
    const exported = await exportUniversalSamplerInstrument(src, {
      format: 'ableton_adv',
      resolution: 'pcm16',
      sampleRate: 'original',
      normalization: 'none',
      layout: 'folder_samples',
      bankName: 'AbletonRichLead',
    });

    assert.equal(exported.filename, 'AbletonRichLead.adv.zip');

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
    assertCloseTo(r.volume, -3.0, 0.2);
    assert.equal(parsed.articulation.filter.enabled, true);
    assert.equal(parsed.articulation.filter.poles, 4);
    assertCloseTo(parsed.articulation.filter.cutoffHz, 2400, 5);
    assert.equal(parsed.articulation.pitchEnv?.enabled, true);
    assertCloseTo(parsed.articulation.pitchEnv?.depthCents, 1200, 20);
  });

  await test('2. Apple Logic EXS24 (.exs.zip) builds SOBT binary blocks and round-trips zones, groups, samples, and params', async () => {
    const src = makeRichTestInstrument();
    const exported = await exportUniversalSamplerInstrument(src, {
      format: 'exs24',
      resolution: 'pcm16',
      sampleRate: 'original',
      normalization: 'none',
      layout: 'folder_samples',
      bankName: 'LogicRichLead',
    });

    assert.equal(exported.filename, 'LogicRichLead.exs.zip');

    const parsed = await parseUniversalSamplerInstrument(exported.filename, toArrayBuffer(exported.data));

    assert.equal(parsed.regions.length, 1);
    const r = parsed.regions[0];
    assert.equal(r.lowKey, 36);
    assert.equal(r.highKey, 84);
    assert.equal(r.rootKey, 60);
    assert.equal(r.detune, 15);
    assert.equal(r.volume, -3);
    assert.equal(r.pan, 20);
    assert.equal(r.sampleStartFrame, 120);
    assert.equal(r.sampleEndFrame, 4200);
    assert.equal(r.reversed, true);
    assert.equal(r.loopStart, 500);
    assert.equal(r.loopEnd, 3500);
    assert.equal(r.loopCrossfadeMs, 20);
    assert.equal(r.muteGroup, 3);
    assert.equal(r.keyswitchNote, 24);
    assert.equal(parsed.articulation.filter.enabled, true);
    assert.equal(parsed.articulation.filter.poles, 4);
  });

  await test('3. TAL-Sampler (.talsmpl.zip) round-trips non-linear volume/ADSR/cutoff laws, layers, reverse, and pitch modmatrix', async () => {
    const src = makeRichTestInstrument();
    const exported = await exportUniversalSamplerInstrument(src, {
      format: 'tal_sampler',
      resolution: 'pcm16',
      sampleRate: 'original',
      normalization: 'none',
      layout: 'folder_samples',
      bankName: 'TalRichLead',
    });

    assert.equal(exported.filename, 'TalRichLead.talsmpl.zip');

    const parsed = await parseUniversalSamplerInstrument(exported.filename, toArrayBuffer(exported.data));

    assert.equal(parsed.regions.length, 1);
    const r = parsed.regions[0];
    assert.equal(r.lowKey, 36);
    assert.equal(r.highKey, 84);
    assert.equal(r.rootKey, 60);
    assert.equal(r.detune, 15);
    assertCloseTo(r.volume, -3.0, 0.2);
    assert.equal(r.pan, 20);
    assert.equal(r.sampleStartFrame, 120);
    assert.equal(r.sampleEndFrame, 4200);
    assert.equal(r.reversed, true);
    assert.equal(r.muteGroup, 3);
    assert.equal(r.playLogic, 'round_robin');
    assert.equal(parsed.articulation.filter.enabled, true);
    assertCloseTo(parsed.articulation.filter.cutoffHz, 2400, 15);
    assert.equal(parsed.articulation.pitchEnv?.enabled, true);
    assertCloseTo(parsed.articulation.pitchEnv?.depthCents, 1200, 15);
  });

  await test('4. CWITEC TX16Wx (.txprog.zip) round-trips <tx:wave>, <tx:loop>, <tx:soundshape>, <tx:group> and <tx:region>', async () => {
    const src = makeRichTestInstrument();
    const exported = await exportUniversalSamplerInstrument(src, {
      format: 'tx16wx',
      resolution: 'pcm16',
      sampleRate: 'original',
      normalization: 'none',
      layout: 'folder_samples',
      bankName: 'TxRichLead',
    });

    assert.equal(exported.filename, 'TxRichLead.txprog.zip');

    const parsed = await parseUniversalSamplerInstrument(exported.filename, toArrayBuffer(exported.data));

    assert.equal(parsed.regions.length, 1);
    const r = parsed.regions[0];
    assert.equal(r.lowKey, 36);
    assert.equal(r.highKey, 84);
    assert.equal(r.rootKey, 60);
    assert.equal(r.detune, 15);
    assertCloseTo(r.volume, -3.0, 0.2);
    assert.equal(r.pan, 20);
    assert.equal(r.keyFadeIn, 4);
    assert.equal(r.keyFadeOut, 6);
    assert.equal(r.velFadeIn, 8);
    assert.equal(r.velFadeOut, 10);
    assert.equal(r.sampleStartFrame, 120);
    assert.equal(r.sampleEndFrame, 4200);
    assert.equal(r.reversed, true);
    assert.equal(r.muteGroup, 3);
    assert.equal(r.loops?.length, 1);
    assert.equal(parsed.articulation.filter.enabled, true);
    assertCloseTo(parsed.articulation.filter.cutoffHz, 2400, 2);
    assert.equal(parsed.articulation.pitchEnv?.enabled, true);
    assert.equal(parsed.articulation.pitchEnv?.depthCents, 1200);
  });

  await test('5. Korg Trinity/Triton/M3 (.kmp.zip) builds Big-Endian .KMP + .KSF + .KSC and round-trips zones + PCM audio', async () => {
    const src = makeRichTestInstrument();
    const exported = await exportUniversalSamplerInstrument(src, {
      format: 'korg_kmp',
      resolution: 'pcm16',
      sampleRate: 'original',
      normalization: 'none',
      layout: 'folder_samples',
      bankName: 'KorgLead',
    });

    assert.equal(exported.filename, 'KorgLead.kmp.zip');

    const parsed = await parseUniversalSamplerInstrument(exported.filename, toArrayBuffer(exported.data));

    assert.equal(parsed.regions.length, 1);
    const r = parsed.regions[0];
    assert.equal(r.rootKey, 60);
    assert.equal(r.detune, 15);
    assertCloseTo(r.volume, -3.0, 1);
    assertCloseTo(r.pan, 20, 2);
    assert.equal(r.sampleStartFrame, 120);
    assert.equal(r.reversed, true);
    assert.equal(r.loopMode, 'loop_continuous');
    assert.equal(r.loopStart, 500);
    assert.equal(r.loopEnd, 3500);
    assert.equal(parsed.audioPool?.size, 1);
  });
}

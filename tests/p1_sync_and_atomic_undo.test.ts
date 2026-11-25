// P1.2 (C6, D4) Classic <-> Extended Sync & Atomic Batch Undo Suite
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePcm16Wav } from '../src/core/dsp/WavDecoder.ts';
import { WebAudioPipeline } from '../src/core/WebAudioPipeline.ts';
import type { ExtendedRegion, Zone } from '../src/core/types.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makeToneWav(freqHz: number): ArrayBuffer {
  const sr = 44100;
  const pcm = new Float32Array(sr);
  for (let i = 0; i < sr; i++) {
    const t = i / sr;
    pcm[i] = 0.65 * Math.sin(2 * Math.PI * freqHz * t) + 0.2 * Math.sin(4 * Math.PI * freqHz * t);
  }
  return encodePcm16Wav(pcm, sr);
}

function makeRegion(
  id: string,
  sampleName: string,
  lowKey: number,
  highKey: number,
  lowVel = 1,
  highVel = 127
): ExtendedRegion {
  return {
    id, sampleName, lowKey, highKey, rootKey: 60, lowVel, highVel,
    detune: 0, volume: 0, pan: 0, pitchKeytrack: 100, trigger: 'attack',
    keyFadeIn: 0, keyFadeOut: 0, velFadeIn: 0, velFadeOut: 0, fadeCurve: 'equal-power',
    loopMode: 'no_loop', loopStart: 0, loopEnd: 40000, loopCrossfadeMs: 0,
  };
}

async function runCheck1RemoveZoneSyncsExtended(): Promise<void> {
  const core = new WebAudioPipeline();
  await core.init();
  await core.newSession('P1_2_RemoveSync');

  const zones: Zone[] = [
    { id: 'z_low', lowKey: 0, rootKey: 36, highKey: 47, sampleLow: 'low.wav', sampleHigh: null, velSplit: 64, detune: 0, volume: 0, pan: 0 },
    { id: 'z_mid', lowKey: 48, rootKey: 60, highKey: 71, sampleLow: 'mid.wav', sampleHigh: null, velSplit: 64, detune: 0, volume: 0, pan: 0 },
    { id: 'z_hi', lowKey: 72, rootKey: 84, highKey: 127, sampleLow: 'hi.wav', sampleHigh: null, velSplit: 64, detune: 0, volume: 0, pan: 0 },
  ];
  const wav = makeToneWav(261.63);
  core.replaceSessionInstrument({
    historyLabel: 'Seed 3 Zones',
    zones,
    audioBuffers: [{ name: 'low.wav', buffer: wav }, { name: 'mid.wav', buffer: wav }, { name: 'hi.wav', buffer: wav }],
  });
  assert.equal(core.getExtendedRegions().length, 3);

  await core.removeZone('z_mid');
  assert.equal(core.getZones().length, 2);
  const afterExt = core.getExtendedRegions();
  assert.equal(afterExt.length, 2);
  assert.equal(afterExt.some((r) => r.sampleName === 'mid.wav'), false, 'Deleted zone lingered in extendedRegions');
  assert.equal(afterExt[0].lowKey, 0);
  assert.equal(afterExt[1].highKey, 127);

  const restored = core.undo();
  assert.equal(restored?.zones.length, 3);
  assert.equal(restored?.extendedRegions?.length, 3);
  assert.equal(restored?.extendedRegions?.some((r) => r.sampleName === 'mid.wav'), true);
  core.dispose();
  console.log('  [OK] P1.2.1 removeZone() keeps extendedRegions synced and reversible via Undo');
}

async function runCheck2AutoDetectSyncsExtendedPitch(): Promise<void> {
  const core = new WebAudioPipeline();
  await core.init();
  await core.newSession('P1_2_PitchSync');

  const a4Plus20 = makeToneWav(440 * Math.pow(2, 20 / 1200));
  const c3 = makeToneWav(130.81);
  const zones: Zone[] = [
    { id: 'z_0', lowKey: 0, rootKey: 60, highKey: 71, sampleLow: 'a4_p20.wav', sampleHigh: 'a4_p20.wav', velSplit: 64, detune: 0, volume: 0, pan: 0 },
    { id: 'z_1', lowKey: 72, rootKey: 48, highKey: 127, sampleLow: 'other.wav', sampleHigh: null, velSplit: 64, detune: -5, volume: 0, pan: 0 },
  ];
  const regions: ExtendedRegion[] = [
    makeRegion('r_vel1', 'a4_p20.wav', 0, 71, 1, 63),
    makeRegion('r_vel2', 'a4_p20.wav', 0, 71, 64, 127),
    { ...makeRegion('r_other', 'other.wav', 72, 127, 1, 127), rootKey: 48, detune: -5 },
  ];
  core.replaceSessionInstrument({
    historyLabel: 'Seed Layers',
    zones,
    extendedRegions: regions,
    audioBuffers: [{ name: 'a4_p20.wav', buffer: a4Plus20 }, { name: 'other.wav', buffer: c3 }],
  });

  core.autoDetectZonePitchAndParameterSet('z_0', true);
  const session = core.getSession()!;
  const updatedZ0 = session.zones.find((z) => z.id === 'z_0')!;
  assert.equal(updatedZ0.rootKey, 69, `Expected MIDI 69 (A4), got ${updatedZ0.rootKey}`);
  assert.ok(Math.abs(updatedZ0.detune - 20) <= 6, `Expected detune near +20, got ${updatedZ0.detune}`);

  const matchedRegs = session.extendedRegions!.filter((r) => r.sampleName === 'a4_p20.wav');
  assert.equal(matchedRegs.length, 2, 'Must preserve both velocity layers');
  for (const reg of matchedRegs) {
    assert.equal(reg.rootKey, updatedZ0.rootKey);
    assert.equal(reg.detune, updatedZ0.detune);
  }
  const untouched = session.extendedRegions!.find((r) => r.id === 'r_other')!;
  assert.equal(untouched.rootKey === 48 && untouched.detune === -5, true);

  const undone = core.undo()!;
  assert.equal(undone.zones[0].rootKey === 60 && undone.zones[0].detune === 0, true);
  assert.equal(undone.extendedRegions![0].rootKey === 60 && undone.extendedRegions![1].rootKey === 60, true);
  core.dispose();
  console.log('  [OK] P1.2.2 autoDetectZonePitchAndParameterSet syncs rootKey/detune to all matching extendedRegions');
}

async function runCheck3BatchAtomicUndo(): Promise<void> {
  const core = new WebAudioPipeline();
  await core.init();
  await core.newSession('P1_2_BatchUndo');
  const wav = makeToneWav(220);
  const regions = ['r1', 'r2', 'r3', 'r4'].map((id, i) =>
    makeRegion(id, `s${i}.wav`, i * 32, Math.min(127, i * 32 + 31))
  );
  core.replaceSessionInstrument({
    historyLabel: 'Seed 4 Regions',
    extendedRegions: regions,
    audioBuffers: regions.map((r) => ({ name: r.sampleName, buffer: wav })),
  });

  const beforeUndoCount = core.getHistoryState().undoCount;
  assert.deepEqual(core.updateExtendedRegionsBatch([]), []);
  assert.deepEqual(core.updateExtendedRegionsBatch([{ regionId: 'missing', changes: { loopStart: 100 } }]), []);
  assert.equal(core.getHistoryState().undoCount, beforeUndoCount);

  const res = core.updateExtendedRegionsBatch(
    regions.map((r, i) => ({
      regionId: r.id,
      changes: { loopMode: 'loop_continuous', loopStart: 1000 + i, loopEnd: 30000 + i, hasPlaybackOverride: true },
    })),
    'AutoLoop All Zones (4)'
  );
  assert.equal(res.length, 4);
  assert.equal(core.getHistoryState().undoCount, beforeUndoCount + 1, 'Batch update must push exactly 1 Undo entry');
  assert.ok(core.getExtendedRegions().every((r) => r.loopMode === 'loop_continuous' && r.hasPlaybackOverride === true));

  const undone = core.undo()!;
  assert.ok(undone.extendedRegions!.every((r) => r.loopMode === 'no_loop'));
  const redone = core.redo()!;
  assert.ok(redone.extendedRegions!.every((r) => r.loopMode === 'loop_continuous'));
  core.dispose();
  console.log('  [OK] P1.2.3 updateExtendedRegionsBatch collapses batch edits into 1 Undo/Redo step');
}

function runCheck4StaticAndLineLimits(): void {
  const actionsSrc = readFileSync(path.join(REPO_ROOT, 'src/app/bootstrap/appActions.ts'), 'utf8');
  const start = actionsSrc.indexOf('export async function handleAutoLoopAllZones');
  const end = actionsSrc.indexOf('export async function handleCoverImageUpload');
  assert.ok(start > 0 && end > start);
  const fnSlice = actionsSrc.slice(start, end);
  assert.ok(fnSlice.includes('ctx.core.updateExtendedRegionsBatch('));
  assert.equal(fnSlice.includes('updateExtendedRegion('), false);

  for (const rel of [
    'src/core/pipeline/extendedRegionBatchOps.ts',
    'src/core/pipeline/resynthOps.ts',
    'tests/p1_sync_and_atomic_undo.test.ts',
    'tests/run_all.ts',
  ]) {
    const lines = readFileSync(path.join(REPO_ROOT, rel), 'utf8').split(/\r?\n/).length;
    assert.ok(lines < 200, `${rel} exceeded 200 lines (${lines})`);
  }
  console.log('  [OK] P1.2.4 handleAutoLoopAllZones wiring & file line limits < 200 verified');
}

async function main(): Promise<void> {
  console.log('=== P1.2 Classic <-> Extended Sync & Atomic Batch Undo Suite ===');
  await runCheck1RemoveZoneSyncsExtended();
  await runCheck2AutoDetectSyncsExtendedPitch();
  await runCheck3BatchAtomicUndo();
  runCheck4StaticAndLineLimits();
  console.log('=== ALL P1.2 SYNC & ATOMIC UNDO CHECKS PASSED ===');
}

await main();

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { AudioPreviewService } from '../src/core/audioPreview.ts';
import { AudioBufferLruCache, mirrorLoopRangeForReverse } from '../src/core/audio/audioBufferLruCache.ts';
import { buildPolyNoteAttackOptions, buildPolyNoteReleaseOptions } from '../src/core/audio/polyNoteDispatch.ts';
import { resolveExtendedNoteTargets } from '../src/core/noteMapping.ts';
import { resolveResynatorTempoSync } from '../src/core/pipeline/resynthOps.ts';
import { synthesizeDemoWav, decodeWav } from '../src/core/dsp/WavDecoder.ts';
import { SamplerArticulationEngine } from '@abdsynths/shared/formats/sampler';
import type { ExtendedRegion, SynthArticulationConfig } from '../src/core/types.ts';

const ROOT = path.resolve(import.meta.dirname, '..');

function walkTs(dir: string): string[] {
  const out: string[] = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkTs(full));
    else if (ent.name.endsWith('.ts')) out.push(full);
  }
  return out;
}

function makeRegion(p: Partial<ExtendedRegion>): ExtendedRegion {
  return {
    id: 'r1', sampleName: 's.wav', lowKey: 0, highKey: 127, rootKey: 60, lowVel: 1, highVel: 127,
    detune: 0, volume: 0, pan: 0, pitchKeytrack: 100, trigger: 'attack', keyFadeIn: 0, keyFadeOut: 0,
    velFadeIn: 0, velFadeOut: 0, fadeCurve: 'equal-power', loopMode: 'no_loop', loopStart: 0, loopEnd: 0,
    loopCrossfadeMs: 0, ...p,
  };
}

interface MockNode {
  disconnects: number; stops: number; starts: number; loop: boolean; loopStart: number; loopEnd: number;
  buffer: unknown; playbackRate: { value: number }; detune: { value: number };
  frequency: { value: number }; Q: { value: number }; pan: { value: number };
  gain: { value: number; cancelScheduledValues: () => void; setValueAtTime: () => void; linearRampToValueAtTime: () => void };
  onended: (() => void) | null;
  connect: (d: unknown) => unknown; disconnect: () => void; start: () => void; stop: () => void;
}

async function withMockAudio(run: (m: { ctxCount: number; closedCount: number; bufCount: number; sources: MockNode[]; biquads: MockNode[]; gains: MockNode[]; panners: MockNode[] }) => Promise<void>): Promise<void> {
  const state = { ctxCount: 0, closedCount: 0, bufCount: 0, sources: [] as MockNode[], biquads: [] as MockNode[], gains: [] as MockNode[], panners: [] as MockNode[] };
  const mkNode = (bucket?: MockNode[]): MockNode => {
    const n: MockNode = {
      disconnects: 0, stops: 0, starts: 0, loop: false, loopStart: 0, loopEnd: 0, buffer: null,
      playbackRate: { value: 1 }, detune: { value: 0 }, frequency: { value: 1000 }, Q: { value: 1 }, pan: { value: 0 },
      gain: { value: 1, cancelScheduledValues: () => {}, setValueAtTime: () => {}, linearRampToValueAtTime: () => {} },
      onended: null, connect: (d) => d, disconnect: () => { n.disconnects++; },
      start: () => { n.starts++; }, stop: () => { n.stops++; },
    };
    bucket?.push(n);
    return n;
  };
  class MockAudioContext {
    sampleRate = 44100; currentTime = 0; state: 'running' | 'closed' = 'running'; destination = {};
    constructor() { state.ctxCount++; }
    resume = async () => {};
    close = async () => { this.state = 'closed'; state.closedCount++; };
    createAnalyser = () => ({ fftSize: 2048, frequencyBinCount: 1024, smoothingTimeConstant: 0, connect: () => {}, disconnect: () => {}, getByteFrequencyData: () => {}, getByteTimeDomainData: () => {} });
    createBuffer = (numCh: number, len: number, sr: number) => {
      state.bufCount++;
      return { numberOfChannels: numCh, length: len, sampleRate: sr, duration: len / sr, copyToChannel: () => {} };
    };
    createBufferSource = () => mkNode(state.sources);
    createBiquadFilter = () => mkNode(state.biquads);
    createGain = () => mkNode(state.gains);
    createStereoPanner = () => mkNode(state.panners);
  }
  const g = globalThis as Record<string, unknown>;
  const hadWin = 'window' in g;
  const prevWin = g.window;
  const prevCtx = g.AudioContext;
  if (!hadWin) g.window = g;
  g.AudioContext = MockAudioContext;
  try { await run(state); } finally {
    if (!hadWin) delete g.window;
    else g.window = prevWin;
    if (prevCtx === undefined) delete g.AudioContext;
    else g.AudioContext = prevCtx;
  }
}

async function main(): Promise<void> {
  console.log('=== P1.3 AudioContext & Signal Chain Suite ===');

  // 1. Static single AudioContext + cleanup checks
  const ctorOwners: string[] = [];
  for (const f of walkTs(path.join(ROOT, 'src'))) {
    const raw = fs.readFileSync(f, 'utf8');
    const rel = path.relative(ROOT, f).replace(/\\/g, '/');
    const ctors = raw.match(/\bnew\s+(?:\(\s*window\.AudioContext[^)]*\)|AudioContext)\s*\(/g) ?? [];
    for (let i = 0; i < ctors.length; i++) ctorOwners.push(rel);
    for (const bad of ['previewAudioCtx', 'auditionAudioContext', 'playAuditionPcm', 'stopAuditionPcm', 'decodeAudioData']) {
      assert.equal(raw.includes(bad), false, `${rel} must not contain ${bad}`);
    }
  }
  assert.deepEqual(ctorOwners, ['src/core/audioPreview.ts'], 'Only one new AudioContext() in src/');
  const capRaw = fs.readFileSync(path.join(ROOT, 'src/core/AudioCaptureService.ts'), 'utf8');
  assert.ok(capRaw.includes('getSharedAudioContext') && !/\bctx\.close\s*\(/.test(capRaw));
  assert.ok(/export\s+async\s+function\s+openAudioChopper\s*\([\s\S]{0,1200}decodeWav\s*\(/.test(fs.readFileSync(path.join(ROOT, 'src/app/bootstrap/appActions.ts'), 'utf8')));
  console.log('  [OK] P1.3.1 Single shared AudioContext & zero leaked contexts verified');

  // 2. LRU cache + reverse loop mirroring + node disconnects + released voice lifecycle
  const lru = new AudioBufferLruCache(2, 1024);
  const mkBuf = (len: number) => ({ numberOfChannels: 1, length: len, sampleRate: 44100, duration: len / 44100 } as unknown as AudioBuffer);
  lru.set('a', { buffer: mkBuf(10), sampleRate: 44100, numSamples: 10, loopStartFrame: 0, loopEndFrame: 10, hasLoop: false });
  lru.set('b', { buffer: mkBuf(10), sampleRate: 44100, numSamples: 10, loopStartFrame: 0, loopEndFrame: 10, hasLoop: false });
  assert.ok(lru.get('a'));
  lru.set('c', { buffer: mkBuf(10), sampleRate: 44100, numSamples: 10, loopStartFrame: 0, loopEndFrame: 10, hasLoop: false });
  assert.equal(lru.get('b'), undefined);
  assert.deepEqual(mirrorLoopRangeForReverse(100, 300, 1000), { loopStart: 700, loopEnd: 900 });

  const wavRaw = synthesizeDemoWav('strings', 60, 44100, 0.25);
  const totalFrames = decodeWav(wavRaw).numSamples;
  await withMockAudio(async (m) => {
    const bufs = new Map<string, ArrayBuffer>([['piano.wav', wavRaw]]);
    const svc = new AudioPreviewService({
      getZone: () => undefined, getFirstZone: () => undefined, getSampleBuffer: (n) => bufs.get(n),
      setSampleBuffer: (n, b) => { bufs.set(n, b); }, getResynthMono: () => undefined, ensureSpectrum: () => {},
    });
    const flt = { enabled: true, type: 'lpf' as const, cutoffHz: 1200, resonanceDb: 3, envToFilterCents: 0, velToFilterCents: 0, keytrackCents: 0 };
    await svc.auditionLoopSample({ sampleName: 'piano.wav', loopStartFrame: 1000, loopEndFrame: 5000, loopMode: 'loop_continuous', reversed: true, pan: -15, filter: flt });
    assert.ok(Math.abs(m.sources[0].loopStart - (totalFrames - 5000) / 44100) < 1e-5);
    assert.ok(Math.abs(m.sources[0].loopEnd - (totalFrames - 1000) / 44100) < 1e-5);
    m.sources[0].onended?.();
    assert.ok(m.biquads[0].disconnects >= 1 && m.gains[0].disconnects >= 1 && m.panners[0].disconnects >= 1 && m.sources[0].disconnects >= 1);

    await svc.playPolyNoteOn({ note: 60, sampleName: 'piano.wav', loopMode: 'loop_backward', loopStartFrame: 1000, loopEndFrame: 5000, filter: flt, maxPolyphony: 2 });
    assert.ok(Math.abs(m.sources[1].loopStart - (totalFrames - 5000) / 44100) < 1e-5);
    const bufsAfterFirst = m.bufCount;
    await svc.playPolyNoteOn({ note: 64, sampleName: 'piano.wav', loopMode: 'loop_backward', loopStartFrame: 1000, loopEndFrame: 5000, maxPolyphony: 2 });
    assert.equal(m.bufCount, bufsAfterFirst, 'LRU cache hit on repeated poly note');
    svc.releasePolyNote(60);
    assert.equal(svc.getActivePolyVoiceCount(), 2, 'released voice kept in activePolyVoices during release');
    assert.equal(svc.getRealtimeSpectrum().isPlaying, true);
    await svc.playPolyNoteOn({ note: 67, sampleName: 'piano.wav', maxPolyphony: 2 });
    assert.equal(svc.getActivePolyVoiceCount(), 2, 'voice stealing replaces released voice cleanly');
    await svc.auditionPcm([new Float32Array(32), new Float32Array(32)], 48000, 'resynator_v2');
    assert.equal(m.ctxCount, 1, 'auditionPcm shares single AudioContext');
    svc.disposeAudio();
    assert.ok(m.biquads[1].disconnects >= 1, 'poly BiquadFilterNode disconnected');
    assert.equal(svc.getBufferCacheStats().size, 0);
    assert.equal(svc.getRealtimeSpectrum().isPlaying, false);
    assert.equal(m.closedCount, 1);
  });
  console.log('  [OK] P1.3.2-3 LRU cache, reverse loops, biquad disconnect & released voices verified');

  // 3. Multi-region Extended layers + phase-locked RR + zone-independent dispatch + hostBpm override
  const regs: ExtendedRegion[] = [
    makeRegion({ id: 'layer-a', sampleName: 'close.wav', velFadeOut: 20 }),
    makeRegion({ id: 'layer-b', sampleName: 'pad.wav', velFadeIn: 20 }),
    makeRegion({ id: 'rr1-c', groupId: 'close', seqLength: 2, seqPosition: 1, sampleName: 'c_rr1.wav' }),
    makeRegion({ id: 'rr2-c', groupId: 'close', seqLength: 2, seqPosition: 2, sampleName: 'c_rr2.wav' }),
    makeRegion({ id: 'rr1-r', groupId: 'room', seqLength: 2, seqPosition: 1, sampleName: 'r_rr1.wav' }),
    makeRegion({ id: 'rr2-r', groupId: 'room', seqLength: 2, seqPosition: 2, sampleName: 'r_rr2.wav' }),
    makeRegion({ id: 'rel-1', trigger: 'release', rtDecayDbPerSec: 12, sampleName: 'rel.wav' }),
  ];
  const engine = new SamplerArticulationEngine();
  const atk = resolveExtendedNoteTargets(regs, 60, 120, 'attack', engine);
  assert.equal(atk.regions?.length, 4);
  const rrPicked = atk.regions!.filter((r) => (r.seqLength ?? 1) > 1);
  assert.equal(rrPicked[0].seqPosition, rrPicked[1].seqPosition);

  const fltOff = { enabled: false, type: 'lpf' as const, cutoffHz: 18000, resonanceDb: 0, envToFilterCents: 0, velToFilterCents: 0, keytrackCents: 0 };
  const env = { delaySec: 0, attackSec: 0.01, holdSec: 0, decaySec: 0.1, sustainLevel: 1, releaseSec: 0.2 };
  const lfo = { enabled: false, delaySec: 0, freqHz: 5, toPitchCents: 0, toFilterCents: 0, toVolumeDb: 0 };
  const art = { ampEnvEnabled: true, ampEnv: env, filter: fltOff, modEnvEnabled: false, modEnv: env, modEnvToPitchCents: 0, vibLfo: lfo, modLfo: lfo, polyphony: 16 } as SynthArticulationConfig;
  assert.equal(buildPolyNoteAttackOptions({ isExtended: true, targets: atk, zone: undefined, articulation: art, note: 60, velocity: 120 }).length, 4);
  const relList = buildPolyNoteReleaseOptions({ releaseTargets: resolveExtendedNoteTargets(regs, 60, 80, 'release', engine), articulation: art, note: 60, holdDurationSec: 0.5 });
  assert.equal(relList.length, 1);
  assert.ok(relList[0].isReleaseTrigger && relList[0].gainMultiplier! < 0.6);

  const baseSync = { enabled: true, sourceBpm: 95, targetBpm: 110, barCount: 2, timeSignature: [3, 4] as [number, number], grooveMode: 'free' as const, sliceStartFrames: [0, 128] };
  const overridden = resolveResynatorTempoSync(baseSync, 138);
  assert.equal(overridden?.targetBpm, 138);
  assert.equal(overridden?.sourceBpm, 95);
  assert.equal(resolveResynatorTempoSync(undefined, 124)?.targetBpm, 124);
  for (const rel of ['src/core/audio/audioBufferLruCache.ts', 'src/core/audio/polyNoteDispatch.ts', 'src/core/noteMapping.ts', 'src/core/pipeline/resynthOps.ts', 'src/core/AudioCaptureService.ts', 'src/ui/modelConfig/types.ts', 'tests/p1_audio_signal_chain.test.ts']) {
    const lines = fs.readFileSync(path.join(ROOT, rel), 'utf8').split(/\r?\n/).length;
    assert.ok(lines < 200, `${rel} must be < 200 lines (got ${lines})`);
  }
  console.log('  [OK] P1.3.4-5 Extended multi-layer/RR, hostBpm override & <200 line bounds verified');
  console.log('=== ALL P1.3 AUDIO & SIGNAL CHAIN CHECKS PASSED ===');
}

main().catch((err) => { console.error(err); process.exit(1); });

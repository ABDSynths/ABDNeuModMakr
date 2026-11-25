import { toast } from '../notify.ts';
import type { LoopEditorHost } from './types.ts';

export async function loadLoopAudioFile(host: LoopEditorHost, file: File): Promise<void> {
  try {
    const rawBuf = await file.arrayBuffer();
    const wavBuf = await host.context.media.transcodeAnyAudioToWavBuffer(rawBuf, file.name);
    const decoded = host.context.media.decodeWav(wavBuf);
    const pcm = decoded.mono;
    const sr = decoded.sampleRate;
    const totalFrames = pcm.length;

    host.context.onRegisterSampleBuffer?.(file.name, wavBuf);

    const inst = decoded.instrument;
    const hasEmbeddedLoop =
      inst &&
      inst.loopStart !== undefined &&
      inst.loopEnd !== undefined &&
      inst.loopEnd > inst.loopStart;

    host.loopData = {
      zoneId: host.currentZoneId ?? 'custom',
      sampleName: file.name,
      sampleRate: sr,
      totalFrames,
      numChannels: decoded.numChannels,
      durationSec: totalFrames / sr,
      monoPcm: pcm,
      loopStart: hasEmbeddedLoop ? inst.loopStart! : Math.floor(totalFrames * 0.2),
      loopEnd: hasEmbeddedLoop
        ? inst.loopEnd!
        : Math.max(Math.floor(totalFrames * 0.2) + 64, Math.floor(totalFrames * 0.85)),
      loopCrossfadeMs: 20,
      loopMode: hasEmbeddedLoop && inst.loopMode ? inst.loopMode : 'loop_continuous',
      rootKey: inst?.rootKey ?? 60,
    };

    host.zoomFactor = 1.0;
    host.viewCenterNorm = 0.5;
    host.render();
    toast(`Loaded "${file.name}" into AutoLoop Editor (${(totalFrames / sr).toFixed(2)}s)`, 'success');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    toast(`Failed to load audio: ${msg}`, 'error');
  }
}

export function loadLoopDemoSustained(host: LoopEditorHost): void {
  const sr = 44100;
  const durSec = 3.0;
  const totalFrames = Math.round(sr * durSec);
  const pcm = new Float32Array(totalFrames);

  const f0 = 220.0;
  for (let i = 0; i < totalFrames; i++) {
    const t = i / sr;
    const vib = Math.sin(2 * Math.PI * 4.8 * t) * 1.5;
    const freq = f0 + vib;
    const env = Math.min(1.0, t / 0.15) * Math.min(1.0, (durSec - t) / 0.25);
    const h1 = Math.sin(2 * Math.PI * freq * t) * 0.55;
    const h2 = Math.sin(2 * Math.PI * freq * 2 * t) * 0.28;
    const h3 = Math.sin(2 * Math.PI * freq * 3 * t) * 0.16;
    const h4 = Math.sin(2 * Math.PI * freq * 4 * t) * 0.08;
    const h5 = Math.sin(2 * Math.PI * freq * 5 * t) * 0.04;
    pcm[i] = (h1 + h2 + h3 + h4 + h5) * env;
  }

  host.loopData = {
    zoneId: host.currentZoneId ?? 'demo',
    sampleName: 'DemoSustainedCello.wav',
    sampleRate: sr,
    totalFrames,
    numChannels: 1,
    durationSec: durSec,
    monoPcm: pcm,
    loopStart: Math.floor(totalFrames * 0.25),
    loopEnd: Math.floor(totalFrames * 0.8),
    loopCrossfadeMs: 25,
    loopMode: 'loop_continuous',
    rootKey: 57,
  };

  host.zoomFactor = 1.0;
  host.viewCenterNorm = 0.5;
  host.render();
  toast('Loaded 3-second harmonic sustained test tone into AutoLoop Editor.', 'info');
}

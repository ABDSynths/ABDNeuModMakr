/**
 * AudioCaptureService — platform mic adapter (`getUserMedia` + `AudioWorklet` tap -> `RecordingEngine`).
 * Shares the application `AudioContext` from `audioPreview.ts` and never closes it on capture stop.
 */
import { RecordingEngine, type AudioInputSource, type FinalizedTake, type RecorderState, type TakeDescriptors } from '@abdsynths/shared/dsp/take/recordingEngine.ts';
import type { RecordingTake } from '@abdsynths/shared/contracts/recordingSession.ts';
import { getSharedAudioContext } from './audioPreview.ts';

export interface CaptureOpenOptions {
  deviceId?: string;
  echoCancellation?: boolean;
  noiseSuppression?: boolean;
  autoGainControl?: boolean;
  trimSilence?: boolean;
  minSilenceMs?: number;
  attachNoiseProfile?: boolean;
  descriptors?: TakeDescriptors;
  autoClassify?: boolean;
}

const TAP_PROCESSOR_NAME = 'abd-capture-tap';

const TAP_PROCESSOR_CODE = `
registerProcessor('${TAP_PROCESSOR_NAME}', class extends AudioWorkletProcessor {
  constructor() { super(); this.batch = []; }
  process(inputs) {
    const ch = inputs[0];
    if (ch && ch.length > 0) {
      this.batch.push(ch.map((c) => c.slice(0)));
      // ~8 bloques de 128 frames ≈ 21 ms a 48 kHz: menos mensajes, misma fidelidad.
      if (this.batch.length >= 8) { this.port.postMessage(this.batch); this.batch = []; }
    }
    return true;
  }
});`;

async function ensureTapProcessor(ctx: AudioContext): Promise<void> {
  const worklet = ctx.audioWorklet;
  const existing = (worklet as unknown as Record<string, unknown>).__abdTapLoaded;
  if (existing) return;
  const blob = new Blob([TAP_PROCESSOR_CODE], { type: 'application/javascript' });
  const url = URL.createObjectURL(blob);
  try {
    await worklet.addModule(url);
    (worklet as unknown as Record<string, unknown>).__abdTapLoaded = true;
  } finally {
    URL.revokeObjectURL(url);
  }
}

interface WorkletResources {
  stream: MediaStream;
  ctx: AudioContext;
  srcNode: MediaStreamAudioSourceNode;
  tap: AudioWorkletNode;
  sink: GainNode;
  onBlock: (channels: Float32Array[]) => void;
}

class WorkletInputSource implements AudioInputSource {
  readonly sampleRate: number;
  readonly channels: number;
  private readonly res: WorkletResources;

  constructor(res: WorkletResources) {
    this.res = res;
    this.sampleRate = res.ctx.sampleRate;
    this.channels = res.tap.channelCount;
    res.tap.port.onmessage = (ev: MessageEvent<Float32Array[][]>) => {
      for (const block of ev.data) res.onBlock(block);
    };
  }

  async start(): Promise<void> {
    if (this.res.ctx.state === 'suspended') await this.res.ctx.resume();
  }

  async stop(): Promise<void> {
    this.res.tap.port.onmessage = null;
    for (const node of [this.res.srcNode, this.res.tap, this.res.sink]) {
      try { node.disconnect(); } catch { /* ignore */ }
    }
    for (const track of this.res.stream.getTracks()) track.stop();
  }
}

export class AudioCaptureService {
  // Lifecycle owned by engine; stopping disconnects capture nodes without closing shared AudioContext.
  private engine: RecordingEngine | null = null;

  /** Lists physical audio input devices (may require prior mic permission). */
  static async listDevices(): Promise<MediaDeviceInfo[]> {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const all = await navigator.mediaDevices.enumerateDevices();
    return all.filter((d) => d.kind === 'audioinput');
  }

  isOpen(): boolean {
    return this.engine !== null;
  }

  getState(): RecorderState {
    return this.engine?.getState() ?? 'idle';
  }

  /** Opens mic stream on the shared AudioContext and puts engine into `monitoring`. */
  async open(options: CaptureOpenOptions = {}): Promise<RecordingEngine> {
    if (this.engine) return this.engine;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('AudioCaptureService.open() needs getUserMedia (secure context + input device).');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        ...(options.deviceId ? { deviceId: { exact: options.deviceId } } : {}),
        echoCancellation: options.echoCancellation ?? false,
        noiseSuppression: options.noiseSuppression ?? false,
        autoGainControl: options.autoGainControl ?? false,
      },
    });
    const ctx = getSharedAudioContext();
    if (!ctx) {
      for (const track of stream.getTracks()) track.stop();
      throw new Error('AudioCaptureService.open() requires Web Audio AudioContext.');
    }
    let srcNode: MediaStreamAudioSourceNode | null = null;
    let tap: AudioWorkletNode | null = null;
    let sink: GainNode | null = null;
    try {
      await ensureTapProcessor(ctx);
      srcNode = ctx.createMediaStreamSource(stream);
      const trackSettings = stream.getAudioTracks()[0]?.getSettings();
      const channels = Math.min(2, Math.max(1, trackSettings?.channelCount ?? srcNode.channelCount));
      tap = new AudioWorkletNode(ctx, TAP_PROCESSOR_NAME, {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [channels],
      });
      sink = ctx.createGain();
      sink.gain.value = 0; // Silent sink so AudioWorklet graph pulls audio frames cleanly.
      srcNode.connect(tap).connect(sink).connect(ctx.destination);

      let engineRef: RecordingEngine | null = null;
      const input = new WorkletInputSource({
        stream,
        ctx,
        srcNode,
        tap,
        sink,
        onBlock: (block) => engineRef?.pushSamples(block),
      });
      const engine = new RecordingEngine(input, {
        ...(options.trimSilence !== undefined ? { trimSilence: options.trimSilence } : {}),
        ...(options.minSilenceMs !== undefined ? { minSilenceMs: options.minSilenceMs } : {}),
        ...(options.attachNoiseProfile !== undefined ? { attachNoiseProfile: options.attachNoiseProfile } : {}),
        ...(options.descriptors ? { descriptors: options.descriptors } : {}),
        autoClassify: options.autoClassify ?? true,
      });
      engineRef = engine;
      this.engine = engine;
      await engine.beginMonitoring();
      return engine;
    } catch (err) {
      if (tap) tap.port.onmessage = null;
      for (const node of [srcNode, tap, sink]) {
        try { node?.disconnect(); } catch { /* ignore */ }
      }
      for (const track of stream.getTracks()) track.stop();
      throw err;
    }
  }

  /** Stops capture nodes and mic tracks, returning engine to `idle`. */
  async close(): Promise<void> {
    const engine = this.engine;
    this.engine = null;
    if (engine && engine.getState() !== 'idle') await engine.close();
  }

  /** Converts a FinalizedTake into a persisted session RecordingTake. */
  static toRecordingTake(take: FinalizedTake, id: string, index: number): RecordingTake {
    return {
      id,
      index,
      durationSec: take.durationSec,
      sampleRate: take.sampleRate,
      channels: take.channels,
      classification: take.classification,
      classificationConfidence: take.classificationConfidence,
      peakDbfs: take.peakDbfs,
      ...(take.noiseProfile ? { noiseProfile: take.noiseProfile } : {}),
    };
  }
}

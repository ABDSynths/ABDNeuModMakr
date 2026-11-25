// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Simple PCM / Sample Audition Operations
// ─────────────────────────────────────────────────────────

import { synthesizeDemoWav } from '../dsp/WavDecoder.ts';
import { DEFAULT_SAMPLE_NAME, parseRootKeyFromFilename } from '../sampleNaming.ts';
import type { MidiNote } from '../types.ts';
import { getOrDecodePlainBuffer } from './previewLoopBuffer.ts';
import type { PreviewPlaybackMode, PreviewRuntimeHost } from './previewTypes.ts';

export function attachSingleSourceCleanup(
  host: PreviewRuntimeHost,
  source: AudioBufferSourceNode,
  nodesToDisconnect: AudioNode[]
): void {
  source.onended = () => {
    try {
      source.disconnect();
    } catch {
      // Ignore if already disconnected
    }
    for (const node of nodesToDisconnect) {
      try {
        node.disconnect();
      } catch {
        // Ignore if already disconnected
      }
    }
    if (host.getActiveSourceNode() === source) {
      host.setSinglePlaybackState({
        sourceNode: null,
        gainNode: null,
        intermediateNodes: [],
        reversed: false,
        mode: host.activePolyVoices.size === 0 ? null : host.getActivePlaybackMode(),
      });
    }
  };
}

export async function runAuditionPcm(
  host: PreviewRuntimeHost,
  channels: Float32Array | Float32Array[],
  sampleRate: number,
  mode: PreviewPlaybackMode = 'original'
): Promise<void> {
  if (!(await host.ensureReadyContext())) return;
  const audioCtx = host.getAudioCtx();
  const analyser = host.getAnalyserNode();
  if (!audioCtx || !analyser) return;

  const chList = Array.isArray(channels) ? channels : [channels];
  if (chList.length === 0 || chList[0].length === 0) return;
  const frameCount = Math.min(...chList.map((c) => c.length));
  if (frameCount <= 0) return;

  host.stopAudition();

  const sr = Math.max(1, sampleRate || audioCtx.sampleRate || 44100);
  const audioBuffer = audioCtx.createBuffer(chList.length, frameCount, sr);
  for (let ch = 0; ch < chList.length; ch++) {
    audioBuffer.copyToChannel(new Float32Array(chList[ch].subarray(0, frameCount)), ch);
  }

  const source = audioCtx.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(analyser);
  attachSingleSourceCleanup(host, source, []);

  host.setSinglePlaybackState({
    sourceNode: source,
    gainNode: null,
    intermediateNodes: [],
    reversed: false,
    mode,
  });
  source.start();
}

export async function runAuditionSample(
  host: PreviewRuntimeHost,
  samplePath: string,
  rootKey: MidiNote = 60
): Promise<void> {
  if (!(await host.ensureReadyContext())) return;
  const audioCtx = host.getAudioCtx();
  const analyser = host.getAnalyserNode();
  if (!audioCtx || !analyser) return;

  host.stopAudition();

  let raw = host.sources.getSampleBuffer(samplePath);
  if (!raw) {
    const parsedKey = parseRootKeyFromFilename(samplePath, rootKey);
    raw = synthesizeDemoWav('strings', parsedKey, 44100, 1.0);
    host.sources.setSampleBuffer(samplePath, raw);
  }

  const audioBuffer = getOrDecodePlainBuffer(audioCtx, host.bufferCache, raw, true).buffer;
  const source = audioCtx.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(analyser);
  attachSingleSourceCleanup(host, source, []);

  host.setSinglePlaybackState({
    sourceNode: source,
    gainNode: null,
    intermediateNodes: [],
    reversed: false,
    mode: 'original',
  });
  source.start();
}

export function resolveFallbackSamplePath(sampleName?: string): string {
  return sampleName || DEFAULT_SAMPLE_NAME;
}

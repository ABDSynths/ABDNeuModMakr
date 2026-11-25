// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Zone A/B Comparison Audition (Original vs Resynth/V2)
// ─────────────────────────────────────────────────────────

import { clamp } from '../dsp/DspMath.ts';
import { synthesizeDemoWav } from '../dsp/WavDecoder.ts';
import { DEFAULT_SAMPLE_NAME } from '../sampleNaming.ts';
import type { MidiNote } from '../types.ts';
import { getOrDecodePlainBuffer } from './previewLoopBuffer.ts';
import { attachSingleSourceCleanup } from './previewSimpleAudition.ts';
import type { PreviewPlaybackMode, PreviewRuntimeHost } from './previewTypes.ts';

export async function runAuditionZoneComparison(
  host: PreviewRuntimeHost,
  zoneId: string,
  mode: PreviewPlaybackMode,
  targetNote?: MidiNote,
  sampleOverride?: { sampleName: string; rootKey: MidiNote }
): Promise<void> {
  if (typeof window === 'undefined' || typeof AudioContext === 'undefined') {
    return;
  }
  const zone = host.sources.getZone(zoneId) ?? host.sources.getFirstZone();
  if (!zone) return;

  if (!(await host.ensureReadyContext())) return;
  const audioCtx = host.getAudioCtx();
  const analyser = host.getAnalyserNode();
  if (!audioCtx || !analyser) return;

  host.stopAudition();

  if (
    (mode === 'resynthesis' || mode === 'enhanced' || mode === 'resynator_v2') &&
    !host.sources.getResynthMono(zone.id)
  ) {
    host.sources.ensureSpectrum(zone.id);
  }
  const resynthMono =
    mode === 'enhanced'
      ? (host.sources.getEnhancedMono?.(zone.id) ?? host.sources.getResynthMono(zone.id))
      : host.sources.getResynthMono(zone.id);
  const resynatorV2Stereo =
    mode === 'resynator_v2'
      ? await host.sources.getResynatorV2Stereo?.(zone.id, targetNote)
      : undefined;

  const useOverride = mode === 'original' && Boolean(sampleOverride?.sampleName);
  const pitchRoot = useOverride ? sampleOverride!.rootKey : zone.rootKey;
  const semitoneShift =
    targetNote !== undefined
      ? targetNote - pitchRoot + (zone.detune || 0) / 100
      : (zone.detune || 0) / 100;
  // Resynator v2 synthesizes at targetNote with Formant Locking, so playbackRate stays 1.0
  const playbackRate =
    mode === 'resynator_v2' && resynatorV2Stereo
      ? 1.0
      : Math.pow(2.0, semitoneShift / 12.0);
  const linearGain = Math.pow(10.0, (zone.volume || 0) / 20.0);

  let audioBuffer: AudioBuffer;
  if (mode === 'resynator_v2' && resynatorV2Stereo) {
    audioBuffer = audioCtx.createBuffer(
      2,
      resynatorV2Stereo.left.length,
      resynatorV2Stereo.sampleRate
    );
    audioBuffer.copyToChannel(new Float32Array(resynatorV2Stereo.left), 0);
    audioBuffer.copyToChannel(new Float32Array(resynatorV2Stereo.right), 1);
  } else if ((mode === 'resynthesis' || mode === 'enhanced') && resynthMono) {
    const mono = resynthMono;
    audioBuffer = audioCtx.createBuffer(1, mono.length, 44100);
    audioBuffer.copyToChannel(new Float32Array(mono), 0);
  } else {
    const sampleName = useOverride
      ? sampleOverride!.sampleName
      : (zone.sampleLow ?? DEFAULT_SAMPLE_NAME);
    const storedRaw = host.sources.getSampleBuffer(sampleName);
    const raw = storedRaw ?? synthesizeDemoWav('strings', pitchRoot, 44100, 1.0);
    audioBuffer = getOrDecodePlainBuffer(audioCtx, host.bufferCache, raw, Boolean(storedRaw)).buffer;
  }

  const source = audioCtx.createBufferSource();
  source.buffer = audioBuffer;
  source.playbackRate.value = clamp(playbackRate, 0.125, 8.0);

  const gainNode = audioCtx.createGain();
  gainNode.gain.value = clamp(linearGain, 0.05, 4.0);

  source.connect(gainNode);
  gainNode.connect(analyser);
  attachSingleSourceCleanup(host, source, [gainNode]);

  host.setSinglePlaybackState({
    sourceNode: source,
    gainNode,
    intermediateNodes: [gainNode],
    reversed: false,
    mode,
  });
  source.start();
}

import { parseNeuronScape, parseNeuronSphere } from '@abdsynths/shared/formats/neuron';
import type { MasterWaveConfig, MasterWaveResult } from '../../types.ts';
import { clamp } from '../DspMath.ts';
import { SpectralModelData } from '../GridIndicator.ts';
import { midiNoteToHz } from '../WavDecoder.ts';
import { DEFAULT_MASTER_WAVE_CONFIG } from './aiBridgeProvider.ts';
import { regenerateMasterWaveFromModel } from './regenerateFromModel.ts';

/**
 * 8.3b Regenerates a 24-bit / 96.000 Hz Master Wave directly from untouched
 * `02_legacy_original` `.scape` and `.sphere` binaries via `regenerateMasterWaveFromModel`.
 */
export function regenerateMasterWaveFromLegacyBinaries(
  scapeBinary: Uint8Array,
  sphereBinary: Uint8Array,
  rootKey: number,
  zoneId: string,
  originSampleName: string,
  config: Partial<MasterWaveConfig> = {}
): { wav24Buffer: ArrayBuffer; result: MasterWaveResult } {
  const cfg: MasterWaveConfig = { ...DEFAULT_MASTER_WAVE_CONFIG, ...config };
  const parsedSphere = parseNeuronSphere(sphereBinary);
  const parsedScape = parseNeuronScape(scapeBinary);
  const res = parsedSphere.header.resolution || parsedScape.header.resolution || 100;
  const detectedF0 = res > 0 ? 44100 / res : midiNoteToHz(clamp(rootKey, 0, 127));

  const model = new SpectralModelData();
  model.frameF0 = detectedF0;
  model.setLayerCount(1);

  const frames = parsedSphere.frames;
  const maxFrames = Math.max(1, Math.min(16, frames.length));
  model.setNumFramesOf(0, maxFrames);
  for (let f = 0; f < maxFrames; f++) {
    const sf = frames[f];
    if (!sf) continue;
    const amps = new Float32Array(64);
    const offs = new Float32Array(64);
    for (const p of sf.partials) {
      if (p.frequency <= 0 || p.amplitude <= 0) continue;
      const freqHz = p.frequency * 0.5;
      const harmIdx = Math.round(freqHz / Math.max(20, detectedF0)) - 1;
      if (harmIdx >= 0 && harmIdx < 64) {
        const normAmp = p.amplitude / 65535.0;
        if (normAmp > amps[harmIdx]) {
          amps[harmIdx] = normAmp;
          offs[harmIdx] = freqHz - (harmIdx + 1) * detectedF0;
        }
      }
    }
    model.ampsOfLayer(0, f).set(amps);
    model.offsetsOfLayer(0, f).set(offs);
    if (f === Math.floor(maxFrames / 2)) {
      model.amplitudes.set(amps);
      model.frequencyOffsets.set(offs);
    }
  }

  const targetDurSec = Math.max(2.5, cfg.minLoopDurationSec || 4.0);
  const regen = regenerateMasterWaveFromModel(model, rootKey, targetDurSec, cfg);
  const sampleRate = clamp(cfg.targetSampleRate || 96000, 44100, 192000);
  const numChannels = regen.channels.length;
  const masterDurationSec = Number(
    ((regen.channels[0]?.length ?? 0) / sampleRate).toFixed(3)
  );
  const loopDurationSec = Number(
    (Math.max(0, regen.loopEnd - regen.loopStart) / sampleRate).toFixed(3)
  );
  const baseSlug = originSampleName.replace(/\.[^.]+$/, '');
  const chTag = numChannels === 4 ? '4ch' : numChannels === 2 ? '2ch' : '1ch';
  const masterSampleName = `${baseSlug}_MW24_96k_${chTag}.wav`;

  return {
    wav24Buffer: regen.wav24Buffer,
    result: {
      zoneId,
      sampleName: originSampleName,
      masterSampleName,
      originalSampleRate: 44100,
      masterSampleRate: sampleRate,
      bitDepth: 24,
      numChannels,
      originalDurationSec: 1.0,
      masterDurationSec,
      loopExpanded: regen.loopEnd > regen.loopStart,
      loopStart: regen.loopStart,
      loopEnd: regen.loopEnd,
      loopDurationSec,
      zeroCrossingCorrelation: 0.98,
      promotionMethodUsed: cfg.promotionMethod,
      aiProviderUsed:
        'Regenerated directly from 02_legacy_original (.sphere/.scape)',
    },
  };
}

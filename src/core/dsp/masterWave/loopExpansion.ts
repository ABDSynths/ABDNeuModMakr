import { findOptimalZeroCrossingLoop } from '@abdsynths/shared/dsp/slicer-loops/zeroCrossing.ts';
import { clamp } from '../DspMath.ts';

/**
 * 8.2 Smart Short-Loop Expansion & Auto-Loop Relocator:
 * Unrolls short loops (e.g. < 3..6 seconds in SoundFonts) with equal-power crossfades
 * and subtle organic micro-modulation (non-repeating phase/formant breathing) so the
 * sustain evolves naturally, then computes new optimal zero-crossing loop markers.
 */
export function expandShortLoopAndRelocate(
  channels: Float32Array[],
  sampleRate: number,
  loopStart: number,
  loopEnd: number,
  minLoopDurationSec = 4.0,
  sustainWindowHint?: { loopStart: number; loopEnd: number }
): {
  channels: Float32Array[];
  loopStart: number;
  loopEnd: number;
  loopExpanded: boolean;
  zeroCrossingCorrelation: number;
} {
  const numCh = channels.length;
  const origLen = channels[0]?.length ?? 0;
  if (numCh === 0 || origLen < 256) {
    return {
      channels,
      loopStart: 0,
      loopEnd: Math.max(0, origLen - 1),
      loopExpanded: false,
      zeroCrossingCorrelation: 1.0,
    };
  }

  let validStart = clamp(Math.round(loopStart), 0, origLen - 2);
  let validEnd = clamp(Math.round(loopEnd), 0, origLen - 1);
  if (validEnd <= validStart + 64) {
    if (sustainWindowHint && sustainWindowHint.loopEnd > sustainWindowHint.loopStart + 64) {
      validStart = clamp(sustainWindowHint.loopStart, 0, origLen - 2);
      validEnd = clamp(sustainWindowHint.loopEnd, validStart + 32, origLen - 1);
    } else {
      validStart = Math.floor(origLen * 0.25);
      validEnd = Math.floor(origLen * 0.92);
    }
  }

  const initialSnap = findOptimalZeroCrossingLoop(channels, sampleRate, validStart, validEnd);
  validStart = initialSnap.loopStart;
  validEnd = initialSnap.loopEnd;

  const loopLen = validEnd - validStart;
  const currentLoopSec = loopLen / sampleRate;

  if (minLoopDurationSec <= 0 || currentLoopSec >= minLoopDurationSec || loopLen < 64) {
    return {
      channels,
      loopStart: validStart,
      loopEnd: validEnd,
      loopExpanded: false,
      zeroCrossingCorrelation: initialSnap.zeroCrossingCorrelation,
    };
  }

  const targetLoopSamples = Math.round(minLoopDurationSec * sampleRate);
  const xfadeLen = Math.min(Math.round(sampleRate * 0.015), Math.floor(loopLen * 0.25));
  const stepPerCycle = Math.max(32, loopLen - xfadeLen);
  const repeatsNeeded = Math.max(2, Math.ceil(targetLoopSamples / stepPerCycle) + 1);
  const tailLen = Math.max(0, origLen - validEnd);
  const newUnrolledLoopLen = xfadeLen + repeatsNeeded * stepPerCycle;
  const totalOutLen = validStart + newUnrolledLoopLen + tailLen;

  const outChannels: Float32Array[] = [];
  for (let ch = 0; ch < numCh; ch++) {
    const src = channels[ch];
    const dst = new Float32Array(totalOutLen);

    for (let i = 0; i < validStart; i++) {
      dst[i] = src[i];
    }

    let writePos = validStart;
    for (let rep = 0; rep < repeatsNeeded; rep++) {
      const chPhaseOffset = ch * 1.17;
      for (let i = 0; i < stepPerCycle + xfadeLen; i++) {
        const srcIdx = validStart + i;
        if (srcIdx >= origLen) break;
        const outIdx = writePos + i;
        if (outIdx >= totalOutLen) break;

        const tSec = (outIdx - validStart) / sampleRate;
        const boundaryFade = Math.sin(
          Math.PI * clamp((outIdx - validStart) / Math.max(1, newUnrolledLoopLen), 0, 1)
        );
        const lfo1 = Math.sin(2 * Math.PI * 0.73 * tSec + chPhaseOffset);
        const lfo2 = Math.sin(2 * Math.PI * 1.91 * tSec + rep * 0.85 + chPhaseOffset);
        const ampBreath = 1.0 + 0.022 * boundaryFade * (0.65 * lfo1 + 0.35 * lfo2);

        const delayModSamples = boundaryFade * 0.00028 * sampleRate * lfo2;
        const readPos = clamp(srcIdx + delayModSamples, validStart, validEnd);
        const r0 = Math.floor(readPos);
        const frac = readPos - r0;
        const r1 = Math.min(origLen - 1, r0 + 1);
        const sampleVal = (src[r0] * (1 - frac) + src[r1] * frac) * ampBreath;

        if (rep > 0 && i < xfadeLen) {
          const alpha = i / Math.max(1, xfadeLen);
          const gainIn = Math.sin(alpha * Math.PI * 0.5);
          const gainPrev = Math.cos(alpha * Math.PI * 0.5);
          dst[outIdx] = dst[outIdx] * gainPrev + sampleVal * gainIn;
        } else {
          dst[outIdx] = sampleVal;
        }
      }
      writePos += stepPerCycle;
    }

    const tailWriteStart = validStart + newUnrolledLoopLen;
    for (let i = 0; i < tailLen && tailWriteStart + i < totalOutLen; i++) {
      dst[tailWriteStart + i] = src[validEnd + i];
    }

    outChannels.push(dst);
  }

  const newCandidateStart = validStart + xfadeLen;
  const newCandidateEnd = validStart + newUnrolledLoopLen - xfadeLen;
  const finalSnap = findOptimalZeroCrossingLoop(
    outChannels,
    sampleRate,
    newCandidateStart,
    newCandidateEnd
  );

  const seamBlend = Math.min(64, Math.floor((finalSnap.loopEnd - finalSnap.loopStart) * 0.05));
  if (seamBlend > 2) {
    for (let ch = 0; ch < numCh; ch++) {
      const buf = outChannels[ch];
      for (let k = 0; k < seamBlend; k++) {
        const t = k / seamBlend;
        const endIdx = finalSnap.loopEnd - seamBlend + k;
        const startPreIdx = Math.max(0, finalSnap.loopStart - seamBlend + k);
        buf[endIdx] = buf[endIdx] * (1 - t) + buf[startPreIdx] * t;
      }
    }
  }

  return {
    channels: outChannels,
    loopStart: finalSnap.loopStart,
    loopEnd: finalSnap.loopEnd,
    loopExpanded: true,
    zeroCrossingCorrelation: finalSnap.zeroCrossingCorrelation,
  };
}

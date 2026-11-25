// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Spectral Surface Drum-Kit Branch & Post-Processing
// ─────────────────────────────────────────────────────────

import type { AxionikUnifiedSpectralSurface } from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import { clamp } from '../DspMath.ts';
import { interpolateVelocityAtKey } from './nodeBlending.ts';
import { roundTo, type BlendedSurfaceNodeResult, type EvaluateSurfaceQuery } from './types.ts';

export function evaluateDrumKitBranch(
  surface: AxionikUnifiedSpectralSurface,
  midiNote: number,
  velocity: number,
  roundRobinSeed?: number
): BlendedSurfaceNodeResult {
  const { partialCount, frameCount } = surface;
  const roundedKey = Math.round(midiNote);
  let keyNodes = surface.nodes.filter((n) => n.rootKey === roundedKey);
  if (keyNodes.length === 0) {
    keyNodes = surface.nodes.filter((n) => roundedKey >= n.lowKey && roundedKey <= n.highKey);
  }
  if (keyNodes.length === 0) {
    let bestKey = surface.nodes[0].rootKey;
    let bestDist = Math.abs(bestKey - roundedKey);
    for (const n of surface.nodes) {
      const d = Math.abs(n.rootKey - roundedKey);
      if (d < bestDist) {
        bestDist = d;
        bestKey = n.rootKey;
      }
    }
    keyNodes = surface.nodes.filter((n) => n.rootKey === bestKey);
  }
  keyNodes.sort((a, b) => a.velocityCenter - b.velocityCenter);
  const blended = interpolateVelocityAtKey(keyNodes, velocity, partialCount, frameCount);

  if (typeof roundRobinSeed === 'number') {
    const seed = clamp(roundRobinSeed, 0, 1);
    for (let t = 0; t < blended.frames.length; t++) {
      const res = blended.frames[t].residualBandsDb;
      if (res) {
        for (let b = 0; b < res.length; b++) {
          const pseudoVar = Math.sin((seed * 37.3 + b * 1.7 + t * 0.5) * Math.PI * 2) * 1.25;
          res[b] = roundTo(res[b] + pseudoVar, 2);
        }
      }
    }
  }

  return blended;
}

export function applyReleaseExtensionAndTempoSync(
  blended: BlendedSurfaceNodeResult,
  surface: AxionikUnifiedSpectralSurface,
  query: EvaluateSurfaceQuery
): number {
  const extraReleaseSec = Math.max(0, query.releaseExtendSec ?? 0);
  if (extraReleaseSec > 0 && blended.frames.length > 0) {
    const extraFramesCount = Math.min(64, Math.max(2, Math.round(extraReleaseSec * 12)));
    const lastFrame = blended.frames[blended.frames.length - 1];
    const baseTimeSec = lastFrame.timeSec ?? 1.0;
    const stepSec = extraReleaseSec / extraFramesCount;

    for (let i = 1; i <= extraFramesCount; i++) {
      const elapsedSec = i * stepSec;
      const envDecay = Math.exp(-elapsedSec * (blended.hfDampingDbPerSec * 0.18));
      const newAmps = lastFrame.amps.map((a, k) => {
        const harmonicDamp = Math.exp(-elapsedSec * 0.08 * Math.sqrt(k + 1));
        return roundTo(a * envDecay * harmonicDamp, 6);
      });
      const residDecayDb = elapsedSec * blended.hfDampingDbPerSec * 0.85;
      const newResid = lastFrame.residualBandsDb?.map((db) =>
        roundTo(Math.max(-96, db - residDecayDb), 2)
      );

      blended.frames.push({
        ...lastFrame,
        amps: newAmps,
        offsets: [...lastFrame.offsets],
        bandwidths: lastFrame.bandwidths ? [...lastFrame.bandwidths] : undefined,
        formantEnvelopeDb: lastFrame.formantEnvelopeDb
          ? [...lastFrame.formantEnvelopeDb]
          : undefined,
        residualBandsDb: newResid,
        timeSec: roundTo(baseTimeSec + elapsedSec, 4),
      });
    }
  }

  let tempoScaleFactor = 1.0;
  if (
    surface.tempoSync?.enabled &&
    typeof query.hostBpm === 'number' &&
    query.hostBpm > 0 &&
    surface.tempoSync.sourceBpm > 0
  ) {
    const safeHostBpm = clamp(query.hostBpm, 20, 300);
    const safeSourceBpm = clamp(surface.tempoSync.sourceBpm, 20, 300);
    tempoScaleFactor = roundTo(safeHostBpm / safeSourceBpm, 4);
    const timeInv = safeSourceBpm / safeHostBpm;
    for (const frame of blended.frames) {
      if (typeof frame.timeSec === 'number') {
        frame.timeSec = roundTo(frame.timeSec * timeInv, 4);
      }
    }
  }

  return tempoScaleFactor;
}

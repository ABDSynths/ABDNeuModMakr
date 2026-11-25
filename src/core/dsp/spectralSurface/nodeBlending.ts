// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Spectral Surface Node Blending & Velocity Interpolation
// ─────────────────────────────────────────────────────────

import type {
  AxionikSpectralFrame,
  AxionikSpectralSurfaceNode,
  AxionikSurfaceModulationProfile,
} from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import { clamp } from '../DspMath.ts';
import { roundTo, type BlendedSurfaceNodeResult } from './types.ts';

export function blendSurfaceNodes(
  nodeA: AxionikSpectralSurfaceNode,
  nodeB: AxionikSpectralSurfaceNode,
  alpha: number,
  partialCount: number,
  frameCount: number
): BlendedSurfaceNodeResult {
  const w = clamp(alpha, 0, 1);
  if (w <= 1e-4 || nodeA === nodeB) {
    return {
      frames: nodeA.frames.map((f) => ({
        ...f,
        amps: [...f.amps],
        offsets: [...f.offsets],
        bandwidths: f.bandwidths ? [...f.bandwidths] : undefined,
        formantEnvelopeDb: f.formantEnvelopeDb ? [...f.formantEnvelopeDb] : undefined,
        residualBandsDb: f.residualBandsDb ? [...f.residualBandsDb] : undefined,
      })),
      modulation: { ...nodeA.modulation },
      sustainBehavior: nodeA.sustainBehavior,
      hfDampingDbPerSec: nodeA.hfDampingDbPerSec,
      hybridTransient: nodeA.hybridTransient ? { ...nodeA.hybridTransient } : undefined,
    };
  }
  if (w >= 1 - 1e-4) {
    return blendSurfaceNodes(nodeB, nodeB, 0, partialCount, frameCount);
  }

  const frames: AxionikSpectralFrame[] = new Array<AxionikSpectralFrame>(frameCount);
  for (let t = 0; t < frameCount; t++) {
    const fA = nodeA.frames[t] ?? nodeA.frames[nodeA.frames.length - 1];
    const fB = nodeB.frames[t] ?? nodeB.frames[nodeB.frames.length - 1];

    const amps = new Array<number>(partialCount);
    const offsets = new Array<number>(partialCount);
    const bandwidths = new Array<number>(partialCount);

    for (let k = 0; k < partialCount; k++) {
      const a0 = fA?.amps[k] ?? 0;
      const a1 = fB?.amps[k] ?? 0;
      amps[k] = roundTo(a0 + (a1 - a0) * w, 6);

      const o0 = fA?.offsets[k] ?? 0;
      const o1 = fB?.offsets[k] ?? 0;
      offsets[k] = roundTo(o0 + (o1 - o0) * w, 4);

      const bw0 = fA?.bandwidths?.[k] ?? 0.05;
      const bw1 = fB?.bandwidths?.[k] ?? 0.05;
      bandwidths[k] = roundTo(bw0 + (bw1 - bw0) * w, 4);
    }

    const formantEnvelopeDb = new Array<number>(24);
    const residualBandsDb = new Array<number>(24);
    for (let b = 0; b < 24; b++) {
      const fm0 = fA?.formantEnvelopeDb?.[b] ?? -60;
      const fm1 = fB?.formantEnvelopeDb?.[b] ?? -60;
      formantEnvelopeDb[b] = roundTo(fm0 + (fm1 - fm0) * w, 2);

      const rs0 = fA?.residualBandsDb?.[b] ?? -78;
      const rs1 = fB?.residualBandsDb?.[b] ?? -78;
      residualBandsDb[b] = roundTo(rs0 + (rs1 - rs0) * w, 2);
    }

    frames[t] = {
      amps,
      offsets,
      f0Hz: roundTo((fA?.f0Hz ?? 220) + ((fB?.f0Hz ?? 220) - (fA?.f0Hz ?? 220)) * w, 3),
      timeSec: roundTo((fA?.timeSec ?? t * 0.03) + ((fB?.timeSec ?? t * 0.03) - (fA?.timeSec ?? t * 0.03)) * w, 4),
      bandwidths,
      formantEnvelopeDb,
      residualBandsDb,
    };
  }

  const modulation: AxionikSurfaceModulationProfile = {
    modulationRateHz: roundTo(
      nodeA.modulation.modulationRateHz +
        (nodeB.modulation.modulationRateHz - nodeA.modulation.modulationRateHz) * w,
      2
    ),
    modulationDepth: roundTo(
      nodeA.modulation.modulationDepth +
        (nodeB.modulation.modulationDepth - nodeA.modulation.modulationDepth) * w,
      4
    ),
    oddEvenModDepth: roundTo(
      nodeA.modulation.oddEvenModDepth +
        (nodeB.modulation.oddEvenModDepth - nodeA.modulation.oddEvenModDepth) * w,
      4
    ),
    estimatedDetuneCents: roundTo(
      nodeA.modulation.estimatedDetuneCents +
        (nodeB.modulation.estimatedDetuneCents - nodeA.modulation.estimatedDetuneCents) * w,
      2
    ),
  };

  return {
    frames,
    modulation,
    sustainBehavior: w < 0.5 ? nodeA.sustainBehavior : nodeB.sustainBehavior,
    hfDampingDbPerSec: roundTo(
      nodeA.hfDampingDbPerSec + (nodeB.hfDampingDbPerSec - nodeA.hfDampingDbPerSec) * w,
      2
    ),
    hybridTransient: (w < 0.5 ? nodeA.hybridTransient : nodeB.hybridTransient) ?? nodeA.hybridTransient,
  };
}

export function interpolateVelocityAtKey(
  nodesForKey: readonly AxionikSpectralSurfaceNode[],
  velocity: number,
  partialCount: number,
  frameCount: number
): BlendedSurfaceNodeResult {
  const vel = clamp(velocity, 1, 127);
  let lower = nodesForKey[0];
  let upper = nodesForKey[nodesForKey.length - 1];

  for (const n of nodesForKey) {
    if (n.velocityCenter <= vel) lower = n;
    if (n.velocityCenter >= vel) {
      upper = n;
      break;
    }
  }

  const span = upper.velocityCenter - lower.velocityCenter;
  const alpha = span > 0 ? clamp((vel - lower.velocityCenter) / span, 0, 1) : 0;
  return blendSurfaceNodes(lower, upper, alpha, partialCount, frameCount);
}

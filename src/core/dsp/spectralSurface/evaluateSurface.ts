// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Spectral Surface Real-Time Coordinate Evaluator
// ─────────────────────────────────────────────────────────

import type {
  AxionikSpectralSurfaceNode,
  AxionikUnifiedSpectralSurface,
} from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import { clamp } from '../DspMath.ts';
import { midiNoteToHz } from '../WavDecoder.ts';
import { blendSurfaceNodes, interpolateVelocityAtKey } from './nodeBlending.ts';
import {
  roundTo,
  type BlendedSurfaceNodeResult,
  type EvaluateSurfaceQuery,
  type EvaluatedSurfaceVoice,
} from './types.ts';
import {
  applyReleaseExtensionAndTempoSync,
  evaluateDrumKitBranch,
} from './voicePostProcess.ts';

export function evaluateUnifiedSpectralSurface(
  surface: AxionikUnifiedSpectralSurface,
  query: EvaluateSurfaceQuery
): EvaluatedSurfaceVoice {
  const midiNote = clamp(query.midiNote, 0, 127);
  const velocity = clamp(query.velocity, 1, 127);
  const targetF0Hz = roundTo(midiNoteToHz(midiNote), 3);
  const { partialCount, frameCount } = surface;

  let blended: BlendedSurfaceNodeResult;

  if (surface.topology === 'drum_kit_surface') {
    blended = evaluateDrumKitBranch(surface, midiNote, velocity, query.roundRobinSeed);
  } else {
    const candidateNodes =
      query.includeOutliers === true
        ? surface.nodes
        : surface.nodes.filter((n) => !n.isTimbralOutlier);
    const activeNodes = candidateNodes.length > 0 ? candidateNodes : surface.nodes;

    const byPitch = new Map<number, AxionikSpectralSurfaceNode[]>();
    for (const n of activeNodes) {
      const list = byPitch.get(n.rootKey) ?? [];
      list.push(n);
      byPitch.set(n.rootKey, list);
    }
    const distinctKeys = Array.from(byPitch.keys()).sort((a, b) => a - b);

    let lowKeyAnchor = distinctKeys[0];
    let highKeyAnchor = distinctKeys[distinctKeys.length - 1];
    for (const k of distinctKeys) {
      if (k <= midiNote) lowKeyAnchor = k;
      if (k >= midiNote) {
        highKeyAnchor = k;
        break;
      }
    }

    const lowVelEval = interpolateVelocityAtKey(
      byPitch.get(lowKeyAnchor)!,
      velocity,
      partialCount,
      frameCount
    );
    const highVelEval =
      highKeyAnchor === lowKeyAnchor
        ? lowVelEval
        : interpolateVelocityAtKey(
            byPitch.get(highKeyAnchor)!,
            velocity,
            partialCount,
            frameCount
          );

    const keySpan = highKeyAnchor - lowKeyAnchor;
    const pitchAlpha = keySpan > 0 ? clamp((midiNote - lowKeyAnchor) / keySpan, 0, 1) : 0;

    const virtualNodeA: AxionikSpectralSurfaceNode = {
      ...surface.nodes[0],
      frames: lowVelEval.frames,
      modulation: lowVelEval.modulation,
      sustainBehavior: lowVelEval.sustainBehavior,
      hfDampingDbPerSec: lowVelEval.hfDampingDbPerSec,
      hybridTransient: lowVelEval.hybridTransient,
    };
    const virtualNodeB: AxionikSpectralSurfaceNode = {
      ...surface.nodes[0],
      frames: highVelEval.frames,
      modulation: highVelEval.modulation,
      sustainBehavior: highVelEval.sustainBehavior,
      hfDampingDbPerSec: highVelEval.hfDampingDbPerSec,
      hybridTransient: highVelEval.hybridTransient,
    };

    blended = blendSurfaceNodes(virtualNodeA, virtualNodeB, pitchAlpha, partialCount, frameCount);

    const formantLock = clamp(query.formantLock01 ?? 1.0, 0, 1);
    for (const frame of blended.frames) {
      frame.f0Hz = targetF0Hz;
      if (frame.formantEnvelopeDb && formantLock > 0) {
        for (let b = 0; b < 24; b++) {
          const lockedDb =
            frame.formantEnvelopeDb[b] * (1 - formantLock * 0.25) +
            (surface.globalBodyFormantDb[b] ?? frame.formantEnvelopeDb[b]) * (formantLock * 0.25);
          frame.formantEnvelopeDb[b] = roundTo(lockedDb, 2);
        }
      }
    }
  }

  const shorten = clamp(query.attackShorten01 ?? 0, 0, 1);
  const startFrameIndex = Math.round(shorten * surface.canonicalAttackPeakFrame);
  const tempoScaleFactor = applyReleaseExtensionAndTempoSync(blended, surface, query);

  return {
    topology: surface.topology,
    midiNote,
    targetF0Hz,
    velocity,
    partialCount,
    frameCount: blended.frames.length,
    startFrameIndex,
    sustainStartFrame: surface.canonicalSustainStartFrame,
    sustainEndFrame: frameCount - 1,
    sustainBehavior: blended.sustainBehavior,
    modulation: blended.modulation,
    hybridTransient: shorten > 0.5 ? undefined : blended.hybridTransient,
    tempoScaleFactor,
    frames: blended.frames,
  };
}

// ── Phase 6 suite / part16a — 16. Common/Particular + overlaps ──

import assert from 'node:assert/strict';
import { createZone } from '../../../src/core/sessionFactory.ts';

export async function runPart16a() {
  // ── 16. Common/Particular Architecture, Smart Empty Region Creation, 2D Overlap Detection & A/B/C Spectral Graphs ──
  {
    const {
      computeNextAvailableExtendedRange,
      analyzeExtendedIntersections,
      analyzeClassicZoneOverlaps,
    } = await import('../../../src/core/extendedAdapter.ts');

    // 16a. computeNextAvailableExtendedRange finds gaps or splits largest span
    const next1 = computeNextAvailableExtendedRange([
      {
        id: 'r1',
        sampleName: 's1.wav',
        lowKey: 0,
        highKey: 59,
        rootKey: 36,
        lowVel: 1,
        highVel: 127,
        detune: 0,
        volume: 0,
        pan: 0,
        pitchKeytrack: 100,
        trigger: 'attack',
        keyFadeIn: 0,
        keyFadeOut: 0,
        velFadeIn: 0,
        velFadeOut: 0,
        fadeCurve: 'equal-power',
        loopMode: 'no_loop',
        loopStart: 0,
        loopEnd: 0,
        loopCrossfadeMs: 0,
      },
    ]);
    assert.equal(next1.lowKey, 60);
    assert.equal(next1.highKey, 127);

    // 16b. analyzeExtendedIntersections detects 2D (Key x Vel) vs Key-only overlaps
    const ovReport = analyzeExtendedIntersections([
      {
        id: 'r1',
        sampleName: 'a.wav',
        lowKey: 36,
        highKey: 72,
        rootKey: 60,
        lowVel: 1,
        highVel: 80,
        detune: 0,
        volume: 0,
        pan: 0,
        pitchKeytrack: 100,
        trigger: 'attack',
        keyFadeIn: 0,
        keyFadeOut: 0,
        velFadeIn: 0,
        velFadeOut: 0,
        fadeCurve: 'equal-power',
        loopMode: 'no_loop',
        loopStart: 0,
        loopEnd: 0,
        loopCrossfadeMs: 0,
      },
      {
        id: 'r2',
        sampleName: 'b.wav',
        lowKey: 48,
        highKey: 84,
        rootKey: 60,
        lowVel: 60,
        highVel: 127,
        detune: 0,
        volume: 0,
        pan: 0,
        pitchKeytrack: 100,
        trigger: 'attack',
        keyFadeIn: 0,
        keyFadeOut: 0,
        velFadeIn: 0,
        velFadeOut: 0,
        fadeCurve: 'equal-power',
        loopMode: 'no_loop',
        loopStart: 0,
        loopEnd: 0,
        loopCrossfadeMs: 0,
      },
      {
        id: 'r3',
        sampleName: 'c.wav',
        lowKey: 36,
        highKey: 72,
        rootKey: 60,
        lowVel: 81,
        highVel: 127,
        detune: 0,
        volume: 0,
        pan: 0,
        pitchKeytrack: 100,
        trigger: 'attack',
        keyFadeIn: 0,
        keyFadeOut: 0,
        velFadeIn: 0,
        velFadeOut: 0,
        fadeCurve: 'equal-power',
        loopMode: 'no_loop',
        loopStart: 0,
        loopEnd: 0,
        loopCrossfadeMs: 0,
      },
    ]);
    // r1 & r2 intersect in 2D: keys 48..72, vel 60..80
    // r2 & r3 intersect in 2D: keys 48..72, vel 81..127
    // r1 & r3 share keys 36..72 but velocities 1..80 vs 81..127 are disjoint -> keyOnlyOverlaps
    assert.equal(ovReport.byRegionId['r1'].fullIntersections.length, 1);
    assert.equal(ovReport.byRegionId['r1'].fullIntersections[0].id, 'r2');
    assert.equal(ovReport.byRegionId['r1'].keyOnlyOverlaps.length, 1);
    assert.equal(ovReport.byRegionId['r1'].keyOnlyOverlaps[0].id, 'r3');
    assert.ok(ovReport.intersectingKeySpans.length >= 1);
    assert.equal(ovReport.intersectingKeySpans[0].lowKey, 48);
    assert.equal(ovReport.intersectingKeySpans[0].highKey, 72);

    // Classic zone overlaps
    const classicOv = analyzeClassicZoneOverlaps([
      createZone(0, 48, 64, 'a.wav'),
      createZone(60, 72, 127, 'b.wav'),
    ]);
    const zIds = Object.keys(classicOv);
    assert.equal(classicOv[zIds[0]].overlappingZones.length, 1);
    assert.equal(classicOv[zIds[0]].overlappingZones[0].overlapLowKey, 60);
    assert.equal(classicOv[zIds[0]].overlappingZones[0].overlapHighKey, 64);
  }
}

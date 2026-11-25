// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Region Loop, Inheritance Exceptions & Acoustic Intel HTML
// ─────────────────────────────────────────────────────────

import { createDefaultCommonPlayback } from '../../../core/extendedAdapter.ts';
import type { ExtendedRegion, Zone } from '../../../core/types.ts';
import { ICONS } from '../../icons.ts';
import { midiNoteToString } from '../../ZoneRibbon.ts';
import { renderLoopEditorCanvasSectionHtml } from './regionLoopCanvasHtml.ts';
import {
  renderArticulationOverrideCardHtml,
  renderPlaybackOverrideCardHtml,
} from './regionOverridesHtml.ts';
import type { RegionLoopTemplateDeps } from './types.ts';

export function renderRegionLoopAndExceptionsHtml(
  z: Zone,
  activeReg: ExtendedRegion | null,
  deps: RegionLoopTemplateDeps
): string {
  const commonPb =
    deps.getCommonPlayback?.() ?? createDefaultCommonPlayback();
  const globalArt = deps.getArticulation?.();
  const cls = deps.getZoneClassification?.(z.id);
  const detectedCat =
    cls?.detectedCategory ??
    deps.getDetectedCategory?.() ??
    'Synth & Neutral';

  const hasPbOvr = Boolean(activeReg?.hasPlaybackOverride);
  const hasArtOvr = Boolean(activeReg?.hasArticulationOverride);

  const loopData = deps.getLoopData(z.id, activeReg?.id);
  const sr = Math.max(1, loopData?.sampleRate ?? 44100);
  const totalFrames = Math.max(2, loopData?.totalFrames ?? 44100);

  const loopMode = hasPbOvr
    ? (activeReg?.loopMode ?? loopData?.loopMode ?? commonPb.loopMode)
    : (commonPb.loopMode !== 'no_loop' ? commonPb.loopMode : (loopData?.loopMode ?? 'loop_continuous'));
  const keytrack = hasPbOvr
    ? (activeReg?.pitchKeytrack ?? commonPb.pitchKeytrack)
    : commonPb.pitchKeytrack;
  const triggerMode = hasPbOvr
    ? (activeReg?.trigger ?? commonPb.trigger)
    : commonPb.trigger;
  const fadeCurve = hasPbOvr
    ? (activeReg?.fadeCurve ?? commonPb.fadeCurve)
    : commonPb.fadeCurve;

  const loopStart =
    activeReg && activeReg.loopEnd > activeReg.loopStart
      ? activeReg.loopStart
      : (loopData?.loopStart ?? 0);
  const loopEnd =
    activeReg && activeReg.loopEnd > activeReg.loopStart
      ? activeReg.loopEnd
      : (loopData?.loopEnd ?? Math.floor(totalFrames * 0.85));
  const loopXfade = activeReg?.loopCrossfadeMs ?? loopData?.loopCrossfadeMs ?? 15;
  const keyFadeIn = activeReg?.keyFadeIn ?? 0;
  const keyFadeOut = activeReg?.keyFadeOut ?? 0;
  const velFadeIn = activeReg?.velFadeIn ?? 0;
  const velFadeOut = activeReg?.velFadeOut ?? 0;

  const startSecStr = (loopStart / sr).toFixed(3);
  const endSecStr = (loopEnd / sr).toFixed(3);
  const isPlayingLoop = Boolean(deps.isAuditionPlaying?.());

  const regAmpA =
    activeReg?.ampEnvOverride?.attackSec ?? globalArt?.ampEnv.attackSec ?? 0.005;
  const regAmpD =
    activeReg?.ampEnvOverride?.decaySec ?? globalArt?.ampEnv.decaySec ?? 0.25;
  const regAmpS =
    activeReg?.ampEnvOverride?.sustainLevel ??
    globalArt?.ampEnv.sustainLevel ??
    1.0;
  const regAmpR =
    activeReg?.ampEnvOverride?.releaseSec ??
    globalArt?.ampEnv.releaseSec ??
    0.2;
  const regFltCut =
    activeReg?.filterOverride?.cutoffHz ?? globalArt?.filter.cutoffHz ?? 18000;
  const regFltReso =
    activeReg?.filterOverride?.resonanceDb ??
    globalArt?.filter.resonanceDb ??
    0;

  const fmtInfo = deps.getZoneSampleFormatInfo?.(z.id) ?? null;
  const chBadge =
    fmtInfo?.numChannels === 4
      ? '4.0 Quad'
      : fmtInfo?.numChannels === 2
        ? '2.0 Stereo'
        : fmtInfo?.numChannels === 1
          ? '1.0 Mono'
          : 'Unassigned';
  const fmtBadge = fmtInfo
    ? `${(fmtInfo.sampleRate / 1000).toFixed(1)} kHz / ${fmtInfo.bitsPerSample}-bit • ${chBadge} • ${fmtInfo.durationSec.toFixed(2)}s`
    : 'No Sample Loaded';

  return `
      ${renderLoopEditorCanvasSectionHtml({
        activeRegId: activeReg?.id ?? '',
        fmtBadge,
        snapZeroCrossing: deps.snapZeroCrossing,
        selectedAlgo: deps.selectedAlgo,
        isPlayingLoop,
        totalFrames,
        loopStart,
        loopEnd,
        startSecStr,
        endSecStr,
        loopXfade,
        keyFadeIn,
        keyFadeOut,
        velFadeIn,
        velFadeOut,
      })}

      ${renderPlaybackOverrideCardHtml({
        hasPbOvr,
        loopMode,
        keytrack,
        triggerMode,
        fadeCurve,
      })}

      ${renderArticulationOverrideCardHtml({
        hasArtOvr,
        regAmpA,
        regAmpD,
        regAmpS,
        regAmpR,
        regFltCut,
        regFltReso,
      })}

      <!-- 4. Sample Acoustic Intelligence & Per-Sample 24/96 Action -->
      <div class="inspector-section section-acoustic-intel">
        <div class="section-header-row">
          <div class="section-title">SAMPLE ACOUSTIC INTELLIGENCE &amp; 24/96 PROMOTION</div>
          <div class="section-header-row">
            <button type="button" class="btn btn-xs btn-outline" id="btn-promote-zone-mw-reg" title="Promote this sample to 24-bit / 96.000 Hz Master Wave using the Model Common 24/96 standard">
              ${ICONS.wave} Promote This Sample (24b/96k)
            </button>
            <button type="button" class="btn btn-xs btn-accent" id="btn-auto-detect-zone-ext" title="Run YIN/MPM + HPS Pitch Detection &amp; Acoustic Parameter Set Classifier">
              ${ICONS.cpu} Auto-Detect Pitch &amp; Set
            </button>
          </div>
        </div>
        <div class="acoustic-intel-grid">
          <div class="acoustic-stat-chip">
            <span class="stat-chip-lbl">INSTRUMENT CATEGORY</span>
            <span class="stat-chip-val is-accent">${detectedCat}</span>
          </div>
          <div class="acoustic-stat-chip">
            <span class="stat-chip-lbl">RECOMMENDED SET</span>
            <span class="stat-chip-val">Set ${cls ? cls.recommendedParameterSet : 'Auto'} ${cls ? `(${Math.round(cls.confidence * 100)}%)` : ''}</span>
          </div>
          <div class="acoustic-stat-chip">
            <span class="stat-chip-lbl">DETECTED PITCH (F0)</span>
            <span class="stat-chip-val">${cls ? `${cls.descriptors.detectedF0Hz.toFixed(1)} Hz (${midiNoteToString(cls.descriptors.detectedMidiNote)})` : midiNoteToString(activeReg?.rootKey ?? z.rootKey)}</span>
          </div>
          <div class="acoustic-stat-chip">
            <span class="stat-chip-lbl">HARMONICITY / TYPE</span>
            <span class="stat-chip-val">${cls ? `${Math.round(cls.descriptors.harmonicity * 100)}% • ${cls.descriptors.isPercussiveOrNoise ? 'Perc/Noise' : 'Harmonic'}` : 'Harmonic'}</span>
          </div>
          <div class="acoustic-stat-chip">
            <span class="stat-chip-lbl">ATTACK / SUSTAIN</span>
            <span class="stat-chip-val">${cls ? `${cls.descriptors.attackMs} ms • ${Math.round(cls.descriptors.sustainRatio * 100)}%` : '—'}</span>
          </div>
          <div class="acoustic-stat-chip">
            <span class="stat-chip-lbl">STIFFNESS (B) / CENTROID</span>
            <span class="stat-chip-val">${cls ? `${cls.descriptors.inharmonicityB.toFixed(4)} • ${cls.descriptors.spectralCentroidHz} Hz` : '—'}</span>
          </div>
        </div>
        ${cls?.rationale ? `<div class="acoustic-rationale-banner">${cls.rationale}</div>` : ''}
      </div>
    `;
}

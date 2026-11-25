// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Region Waveform Loop Editor & Crossfade Inputs HTML
// ─────────────────────────────────────────────────────────

import type { AutoLoopAlgorithm } from '../../../core/types.ts';
import { ICONS } from '../../icons.ts';

export interface LoopCanvasSectionParams {
  activeRegId: string;
  fmtBadge: string;
  snapZeroCrossing: boolean;
  selectedAlgo: AutoLoopAlgorithm;
  isPlayingLoop: boolean;
  totalFrames: number;
  loopStart: number;
  loopEnd: number;
  startSecStr: string;
  endSecStr: string;
  loopXfade: number;
  keyFadeIn: number;
  keyFadeOut: number;
  velFadeIn: number;
  velFadeOut: number;
}

export function renderLoopEditorCanvasSectionHtml(p: LoopCanvasSectionParams): string {
  return `
      <!-- 1. Interactive Waveform Loop Editor, Zero-Crossing Seam Magnifier & Boundary Crossfades -->
      <div class="inspector-section section-extended-region" data-ext-region-id="${p.activeRegId}">
        <div class="section-header-row">
          <div class="section-title">INTERACTIVE WAVEFORM LOOP EDITOR &amp; ZERO-CROSSING SEAM MAGNIFIER</div>
          <span class="val-pill" title="Current Sample Audio Format">${p.fmtBadge}</span>
        </div>

        <div class="drawer-loop-editor-box">
          <div class="drawer-loop-toolbar">
            <button type="button" class="btn-overlay-toggle ${p.snapZeroCrossing ? 'is-on' : ''}" id="btn-drawer-loop-snap" title="Snap dragged L-START / L-END handles to nearest rising zero-crossing">
              0-X Snap: ${p.snapZeroCrossing ? 'ON' : 'OFF'}
            </button>
            <label class="loop-ed-field" title="Select Auto-Loop Algorithm">
              <select id="sel-drawer-loop-algo" class="loop-ed-select">
                <option value="pitch_periodic" ${p.selectedAlgo === 'pitch_periodic' ? 'selected' : ''}>F0 Period-Lock</option>
                <option value="ncc_zc" ${p.selectedAlgo === 'ncc_zc' ? 'selected' : ''}>NCC Zero-Crossing</option>
                <option value="min_seam_energy" ${p.selectedAlgo === 'min_seam_energy' ? 'selected' : ''}>Min Seam Discontinuity</option>
                <option value="equal_power_xfade" ${p.selectedAlgo === 'equal_power_xfade' ? 'selected' : ''}>Equal-Power X-Fade</option>
              </select>
            </label>
            <button type="button" class="btn-overlay-toggle is-action-accent" id="btn-drawer-loop-autofind" title="Automatically find optimal click-free loop points using the selected algorithm">
              ${ICONS.cpu} Run Auto-Loop
            </button>
            <button type="button" class="btn-overlay-toggle" id="btn-drawer-loop-zoom-in" title="Zoom In Waveform around Loop Region">
              Zoom +
            </button>
            <button type="button" class="btn-overlay-toggle" id="btn-drawer-loop-zoom-out" title="Zoom Out Waveform">
              Zoom -
            </button>
            <button type="button" class="btn-overlay-toggle" id="btn-drawer-loop-zoom-reset" title="Reset Waveform Zoom (1x)">
              1x
            </button>
            <button type="button" class="btn btn-xs btn-accent" id="btn-drawer-loop-play" title="Audition sample in continuous hardware loop (updates live while dragging L-START / L-END)">
              ${p.isPlayingLoop ? `■ Stop Loop` : `${ICONS.play} Loop Play`}
            </button>
          </div>
          <div class="drawer-loop-canvas-wrap">
            <canvas id="drawer-loop-canvas" class="drawer-loop-canvas" width="680" height="190"></canvas>
          </div>
          <div class="drawer-loop-hint">
            Drag <strong>L-START</strong> or <strong>L-END</strong> handles (or double-click waveform) • Right pane shows <strong>Zero-Crossing Seam Magnifier</strong> (±64 samples)
          </div>
        </div>

        <div class="drawer-grid-3" style="margin-top: 8px;">
          <div class="form-group">
            <div class="label-with-val">
              <label for="inp-ext-loop-start">LOOP START (FRAMES)</label>
              <span class="val-pill" id="lbl-drawer-loop-start-sec">${p.startSecStr}s</span>
            </div>
            <input type="number" id="inp-ext-loop-start" class="drawer-input" min="0" max="${Math.max(0, p.totalFrames - 2)}" value="${p.loopStart}" />
          </div>
          <div class="form-group">
            <div class="label-with-val">
              <label for="inp-ext-loop-end">LOOP END (FRAMES)</label>
              <span class="val-pill" id="lbl-drawer-loop-end-sec">${p.endSecStr}s</span>
            </div>
            <input type="number" id="inp-ext-loop-end" class="drawer-input" min="1" max="${p.totalFrames}" value="${p.loopEnd}" />
          </div>
          <div class="form-group">
            <div class="label-with-val">
              <label for="inp-ext-loop-xfade">LOOP XFADE (MS)</label>
              <span class="val-pill">Equal-Power</span>
            </div>
            <input type="number" id="inp-ext-loop-xfade" class="drawer-input" min="0" max="5000" value="${p.loopXfade}" />
          </div>
        </div>

        <div class="drawer-grid-2" style="margin-top: 8px;">
          <div class="form-group">
            <label for="inp-ext-key-fade-in">KEY XFADE IN / OUT (SEMITONES)</label>
            <div class="drawer-pair-inputs">
              <input type="number" id="inp-ext-key-fade-in" class="drawer-input" min="0" max="64" value="${p.keyFadeIn}" title="Key Crossfade In (semitones)" />
              <input type="number" id="inp-ext-key-fade-out" class="drawer-input" min="0" max="64" value="${p.keyFadeOut}" title="Key Crossfade Out (semitones)" />
            </div>
          </div>
          <div class="form-group">
            <label for="inp-ext-vel-fade-in">VEL XFADE IN / OUT (VELOCITY UNITS)</label>
            <div class="drawer-pair-inputs">
              <input type="number" id="inp-ext-vel-fade-in" class="drawer-input" min="0" max="127" value="${p.velFadeIn}" title="Velocity Crossfade In" />
              <input type="number" id="inp-ext-vel-fade-out" class="drawer-input" min="0" max="127" value="${p.velFadeOut}" title="Velocity Crossfade Out" />
            </div>
          </div>
        </div>
      </div>
    `;
}

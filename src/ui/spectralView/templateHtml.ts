import { tApp } from '../../core/i18n.ts';
import type { ZoneSpectralInspection } from '../../core/types.ts';
import { escAttr, escHtml } from '../escape.ts';
import { ICONS } from '../icons.ts';
import type { AuditionTargetMode, SpectralDisplayMode } from './types.ts';

export function renderSpectralEmptyHtml(): string {
  return `
    <div class="spectral-view-panel is-empty">
      <div class="empty-icon">${ICONS.wave}</div>
      <div class="empty-text">${escHtml(tApp('spectralView.emptyPrompt'))}</div>
    </div>
  `;
}

export function renderSpectralShellHtml(
  inspection: ZoneSpectralInspection,
  displayMode: SpectralDisplayMode,
  showPartialsOverlay: boolean,
  keyboardMode: AuditionTargetMode
): string {
  const { summary, sampleName, sampleRate, durationSec } = inspection;
  const bandClass =
    summary.gridBand === 'green'
      ? 'band-green'
      : summary.gridBand === 'amber'
        ? 'band-amber'
        : summary.gridBand === 'orange'
          ? 'band-orange'
          : 'band-nodata';

  const qScore = inspection.qualityScore ?? summary.qualityScore;
  const enhancedPeaks = inspection.enhancedResynthPeaks ?? inspection.resynthPeaks;
  const layerWord =
    summary.layerCount > 1
      ? tApp('spectralView.layerPlural')
      : tApp('spectralView.layerSingular');

  return `
    <div class="spectral-view-panel">
      <div class="spectral-header">
        <div class="spectral-title-group">
          <span class="panel-badge">${ICONS.wave} ${escHtml(tApp('spectralView.headerBadge'))}</span>
          <span class="spectral-sample-title" title="${escAttr(sampleName)}">${escHtml(sampleName)}</span>
          <span class="spectral-meta-pill">${(sampleRate / 1000).toFixed(1)} kHz | ${durationSec.toFixed(2)}s</span>
          <span class="spectral-grid-pill ${bandClass}" title="${escAttr(summary.gridNotice)}">
            f0: ${summary.detectedF0Hz.toFixed(2)} Hz (${summary.gridResidualCents.toFixed(1)} ct) | ${summary.activePartials} ${escHtml(tApp('spectralView.partialsWord'))} | ${summary.layerCount} ${escHtml(layerWord)}
          </span>
          ${
            qScore
              ? `<span class="spectral-meta-pill" title="${escAttr(tApp('spectralView.qualityTitle'))}">
                  ${escHtml(tApp('spectralView.qualityPill', { enhanced: qScore.enhancedScore.toFixed(1), legacy: qScore.legacyScore.toFixed(1) }))}
                </span>`
              : ''
          }
        </div>

        <div class="spectral-mode-tabs">
          <button type="button" class="btn-spec-tab ${displayMode === 'spectrogram' ? 'is-active' : ''}" data-mode="spectrogram">
            ${escHtml(tApp('spectralView.tabSpectrogram'))}
          </button>
          <button type="button" class="btn-spec-tab ${displayMode === 'partials' ? 'is-active' : ''}" data-mode="partials">
            ${escHtml(tApp('spectralView.tabPartials'))}
          </button>
          <button type="button" class="btn-spec-tab ${displayMode === 'waveform-ab' ? 'is-active' : ''}" data-mode="waveform-ab">
            ${escHtml(tApp('spectralView.tabWaveform'))}
          </button>
          <button type="button" class="btn-spec-tab ${displayMode === 'log-curve' ? 'is-active' : ''}" data-mode="log-curve" title="${escAttr(tApp('spectralView.tabLogCurveTitle'))}">
            ${escHtml(tApp('spectralView.tabLogCurve'))}
          </button>
        </div>
      </div>

      <div class="spectral-canvas-wrap" id="spectral-canvas-wrap">
        <canvas id="spectral-canvas" style="display: ${displayMode === 'log-curve' ? 'none' : 'block'}"></canvas>
        <div id="shared-spectrum-plotter" class="shared-plotter-mount" style="display: ${displayMode === 'log-curve' ? 'block' : 'none'}"></div>
        <div class="spectral-overlay-bar">
          <div class="layer-legend">
            <span class="legend-item"><i class="layer-swatch layer-swatch-1"></i>${escHtml(tApp('spectralView.legendL1'))}</span>
            <span class="legend-item"><i class="layer-swatch layer-swatch-2"></i>${escHtml(tApp('spectralView.legendL2'))}</span>
            <span class="legend-item"><i class="layer-swatch layer-swatch-3"></i>${escHtml(tApp('spectralView.legendL3'))}</span>
            ${
              displayMode === 'spectrogram'
                ? `<button type="button" class="btn-overlay-toggle ${showPartialsOverlay ? 'is-on' : ''}" id="btn-toggle-overlay">
                    ${ICONS.layers} ${escHtml(tApp('spectralView.overlayToggle', { state: showPartialsOverlay ? tApp('spectralView.stateOn') : tApp('spectralView.stateOff') }))}
                  </button>`
                : ''
            }
          </div>
          <div class="spectral-hover-readout" id="spectral-hover-readout">
            ${escHtml(tApp('spectralView.hoverDefault'))}
          </div>
        </div>
      </div>

      <div class="spectral-ab-footer">
        <div class="ab-buttons-group">
          <button type="button" class="btn btn-xs ${keyboardMode === 'original' ? 'btn-info' : 'btn-outline'}" id="btn-play-orig" title="Play &amp; Inspect Original Sample (A) [Space]">
            ${ICONS.play} ${escHtml(tApp('spectralView.btnPlayOrig', { rms: inspection.waveformPeaks.rmsDb }))}
          </button>
          <button type="button" class="btn btn-xs ${keyboardMode === 'resynthesis' ? 'btn-accent' : 'btn-outline'}" id="btn-play-resynth" title="Play &amp; Inspect Legacy Additive Scape/Sphere Resynthesis (B)">
            ${ICONS.cpu} ${escHtml(tApp('spectralView.btnPlayLegacy', { rms: inspection.resynthPeaks.rmsDb }))}
          </button>
          <button type="button" class="btn btn-xs ${keyboardMode === 'enhanced' ? 'btn-accent' : 'btn-outline'}" id="btn-play-enhanced" title="Play &amp; Inspect Enhanced DSP Resynthesis (C: HPSS + Trajectory Smoothing + Noise Floor Gate)">
            ${ICONS.cpu} ${escHtml(tApp('spectralView.btnPlayEnhanced', { rms: enhancedPeaks.rmsDb }))}
          </button>
          <button type="button" class="btn btn-xs ${keyboardMode === 'resynator_v2' ? 'btn-accent' : 'btn-outline'}" id="btn-play-resv2" title="Play &amp; Inspect ABDShared Resinator v2 (D: Unified Spectral Surface + 24-Bark Formant Lock + Sonic Matter Shapers)">
            ${ICONS.cpu} ${escHtml(tApp('spectralView.btnPlayResv2'))}
          </button>
          <button type="button" class="btn btn-xs btn-outline" id="btn-stop-audition" title="Stop Playback [Space]">
            ${ICONS.stop} ${escHtml(tApp('spectralView.btnStop'))}
          </button>
        </div>

        <div class="ab-keyb-toggle" title="Choose active signal for Graph Inspection &amp; MIDI Keyboard Audition: Original (A), Legacy DSP (B), Enhanced DSP (C), or Resinator v2 (D)">
          <span class="keyb-mode-label">${ICONS.piano} ${escHtml(tApp('spectralView.sourceKeybLabel'))}</span>
          <button type="button" class="btn-keyb-mode ${keyboardMode === 'original' ? 'is-active' : ''}" data-keyb="original">
            ${escHtml(tApp('spectralView.keybOrig'))}
          </button>
          <button type="button" class="btn-keyb-mode ${keyboardMode === 'resynthesis' ? 'is-active' : ''}" data-keyb="resynthesis">
            ${escHtml(tApp('spectralView.keybLegacy'))}
          </button>
          <button type="button" class="btn-keyb-mode ${keyboardMode === 'enhanced' ? 'is-active' : ''}" data-keyb="enhanced">
            ${escHtml(tApp('spectralView.keybEnhanced'))}
          </button>
          <button type="button" class="btn-keyb-mode ${keyboardMode === 'resynator_v2' ? 'is-active' : ''}" data-keyb="resynator_v2" title="Tocar el teclado MIDI con el nuevo motor Resinator v2 (ABDShared)">
            ${escHtml(tApp('spectralView.keybResv2'))}
          </button>
        </div>

        <div class="ab-level-meter">
          <span class="meter-label">OUT</span>
          <div class="meter-track">
            <div class="meter-fill" id="spectral-meter-fill" style="width: 0%"></div>
          </div>
          <span class="meter-val" id="spectral-meter-val">-96.0 dB</span>
        </div>
      </div>
    </div>
  `;
}

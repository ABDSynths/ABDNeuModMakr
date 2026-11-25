// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Model Master 24/96 & 5-Layer Time Capsule Panes HTML
// ─────────────────────────────────────────────────────────

import type { MasterWaveConfig, ModelProvenance } from '../../../core/types.ts';
import { ICONS } from '../../icons.ts';
import type { ModelSubTab } from './types.ts';

export interface ModelMasterWavePaneParams {
  subTab: ModelSubTab;
  fmtBadge: string;
  mwCfg: MasterWaveConfig;
}

export interface ModelTimeCapsuleLayerItem {
  id: '01_raw_source' | '02_legacy_original' | '03_enhanced_audio' | '04_classic_enhanced' | '05_extended_model';
  label: string;
}

export interface ModelTimeCapsulePaneParams {
  subTab: ModelSubTab;
  storeBadge: string;
  primaryLabel: string;
  activeLabel: string;
  reprocessCnt: number;
  layerList: ModelTimeCapsuleLayerItem[];
  prov: ModelProvenance | null;
}

export function renderModelMasterWavePaneHtml(p: ModelMasterWavePaneParams): string {
  const { subTab, fmtBadge, mwCfg } = p;
  return `
      <!-- MODEL SUB-PANE 3: Master Wave 24-bit / 96 kHz Standard -->
      <div class="drawer-subtab-pane ${subTab === 'master' ? 'is-active' : 'is-hidden'}" data-model-subpane="master">
        <div class="inspector-section">
          <div class="section-header-row">
            <div class="section-title">MODEL-WIDE MASTER WAVE STANDARD (24-BIT / 96 KHZ &amp; SURROUND)</div>
            <span class="val-pill" title="Current Selected Sample Format">${fmtBadge}</span>
          </div>
          <div class="articulation-card is-enabled">
            <div class="drawer-grid-3">
              <div class="form-group">
                <label for="sel-mw-method" title="Selects how audio is promoted to 24-bit / 96.000 Hz Master Wave across the instrument">PROMOTION ENGINE (MODEL STANDARD)</label>
                <select id="sel-mw-method" class="drawer-select">
                  <option value="direct-conversion" ${mwCfg.promotionMethod === 'direct-conversion' ? 'selected' : ''}>Direct (Sinc 96k / 24b)</option>
                  <option value="dsp-enhanced" ${mwCfg.promotionMethod === 'dsp-enhanced' ? 'selected' : ''}>DSP Enhanced (BWE + DeNoise)</option>
                  <option value="ai-bridge" ${mwCfg.promotionMethod === 'ai-bridge' ? 'selected' : ''}>AI Bridge (AudioSR/BigVGAN)</option>
                </select>
              </div>
              <div class="form-group">
                <label for="sel-mw-channels" title="Preserve original channels or expand instrument to Stereo 2.0 or Quad Surround 4.0">SPATIAL CHANNELS</label>
                <select id="sel-mw-channels" class="drawer-select">
                  <option value="original" ${mwCfg.channelLayout === 'original' ? 'selected' : ''}>Original Channels</option>
                  <option value="stereo" ${mwCfg.channelLayout === 'stereo' ? 'selected' : ''}>Stereo 2.0 (Mono-Safe)</option>
                  <option value="quad-surround" ${mwCfg.channelLayout === 'quad-surround' ? 'selected' : ''}>Quad Surround 4.0 (Neuron)</option>
                </select>
              </div>
              <div class="form-group">
                <label for="inp-mw-loop-sec" title="Unroll short SF2/WAV loops to X seconds with organic modulation & zero-crossing Auto-Loop Finder (0 = keep original length)">MIN LOOP DURATION (S)</label>
                <input type="number" id="inp-mw-loop-sec" class="drawer-input" min="0" max="16" step="0.5" value="${mwCfg.minLoopDurationSec}" />
              </div>
            </div>
            <div class="articulation-card-header">
              <label class="articulation-sub-toggle" title="Harmonic Bandwidth Extension up to 42 kHz in 96 kHz Master Wave">
                <input type="checkbox" class="articulation-checkbox switch--sm" id="chk-mw-bwe" ${mwCfg.enableBandwidthExtension ? 'checked' : ''} />
                <span>Ultrasonic BWE (42 kHz Air)</span>
              </label>
              <label class="articulation-sub-toggle" title="Suppress quantization floor noise from legacy 8/16-bit samples">
                <input type="checkbox" class="articulation-checkbox switch--sm" id="chk-mw-denoise" ${mwCfg.enableDenoiseGate ? 'checked' : ''} />
                <span>Quantization De-Noise Gate</span>
              </label>
              <div class="section-header-row">
                <button type="button" class="btn btn-xs btn-outline" id="btn-promote-zone-mw" title="Promote only the currently selected sample to 24-bit / 96.000 Hz Master Wave">
                  ${ICONS.wave} Promote Selected Sample
                </button>
                <button type="button" class="btn btn-xs btn-accent" id="btn-promote-all-mw" title="Promote all samples in the model to 24-bit / 96.000 Hz Master Wave">
                  ${ICONS.layers} Promote All Samples (24b/96k)
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
}

export function renderModelTimeCapsulePaneHtml(p: ModelTimeCapsulePaneParams): string {
  const { subTab, storeBadge, primaryLabel, activeLabel, reprocessCnt, layerList, prov } = p;
  return `
      <!-- MODEL SUB-PANE 4: 5-Layer Time Capsule Container & Anti-Photocopy Lineage -->
      <div class="drawer-subtab-pane ${subTab === 'capsule' ? 'is-active' : 'is-hidden'}" data-model-subpane="capsule">
        <div class="inspector-section">
          <div class="section-header-row">
            <div class="section-title">TIME CAPSULE (5-LAYER CONTAINER &amp; ANTI-PHOTOCOPY LINEAGE)</div>
            <span class="val-pill" title="NeuronAssetStore Persistence Status">${storeBadge}</span>
          </div>

          <div class="acoustic-intel-grid">
            <div class="acoustic-stat-chip is-present">
              <span class="stat-chip-lbl">PUREST ORIGIN LAYER</span>
              <span class="stat-chip-val is-accent" title="${primaryLabel}">${primaryLabel}</span>
            </div>
            <div class="acoustic-stat-chip is-present">
              <span class="stat-chip-lbl">ACTIVE ANALYSIS INPUT</span>
              <span class="stat-chip-val" title="${activeLabel}">${activeLabel}</span>
            </div>
            <div class="acoustic-stat-chip is-present">
              <span class="stat-chip-lbl">REPROCESS PASSES</span>
              <span class="stat-chip-val">${reprocessCnt} (0 Gen-Loss)</span>
            </div>
          </div>

          <div class="section-title" style="margin-top: var(--space-3);">CONTAINER LAYERS (01 .. 05)</div>
          <div class="acoustic-intel-grid">
            ${layerList
              .map((l) => {
                const st = prov?.layerStats?.[l.id];
                const kb = st ? (st.totalBytes / 1024).toFixed(1) : '0.0';
                const isPresent = Boolean(st?.present);
                return `
            <div class="acoustic-stat-chip ${isPresent ? 'is-present' : 'is-empty'}">
              <span class="stat-chip-lbl">${l.label.toUpperCase()}</span>
              <span class="stat-chip-val">${isPresent ? `${st!.fileCount} file(s) • ${kb} KB` : 'Empty (—)'}</span>
            </div>`;
              })
              .join('')}
          </div>

          <div class="articulation-card is-enabled" style="margin-top: var(--space-3);">
            <div class="articulation-card-header">
              <span class="stat-chip-lbl" title="Guarantees re-analysis always pulls from 01_raw_source or 02_legacy_original, never re-compressing 04_classic_enhanced">
                Zero Generation-Loss Lineage Active
              </span>
              <div class="section-header-row">
                <button type="button" class="btn btn-xs btn-accent" id="btn-reprocess-purest" title="Re-analyze all zones strictly from purest origin layer (01_raw_source or 02_legacy_original) with zero generation loss">
                  ${ICONS.cpu} Reprocess Purest Source
                </button>
                <button type="button" class="btn btn-xs btn-outline" id="btn-export-time-capsule" title="Export 5-Layer Multi-Format Time Capsule (.zip) with manifest.json & provenance.json">
                  ${ICONS.database} Export Time Capsule (.zip)
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
}

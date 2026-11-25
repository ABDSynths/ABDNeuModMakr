// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Region Playback & Articulation Override Cards HTML
// ─────────────────────────────────────────────────────────

import type { CommonPlaybackDefaults } from '../../../core/types.ts';

export interface PlaybackOverrideCardParams {
  hasPbOvr: boolean;
  loopMode: CommonPlaybackDefaults['loopMode'];
  keytrack: number;
  triggerMode: CommonPlaybackDefaults['trigger'];
  fadeCurve: CommonPlaybackDefaults['fadeCurve'];
}

export interface ArticulationOverrideCardParams {
  hasArtOvr: boolean;
  regAmpA: number;
  regAmpD: number;
  regAmpS: number;
  regAmpR: number;
  regFltCut: number;
  regFltReso: number;
}

export function renderPlaybackOverrideCardHtml(p: PlaybackOverrideCardParams): string {
  return `
      <!-- 2. Playback Rules: Inherited from Model Common vs Custom Region Exception -->
      <div class="inspector-section">
        <div class="inheritance-card ${p.hasPbOvr ? 'is-overridden' : 'is-inherited'}">
          <div class="inheritance-card-header">
            <div class="inheritance-status">
              <span class="inheritance-badge ${p.hasPbOvr ? 'is-override' : 'is-common'}">
                ${p.hasPbOvr ? 'CUSTOM EXCEPTION (OVR)' : 'INHERITED FROM MODEL COMMON'}
              </span>
              <span class="inheritance-desc">
                ${
                  p.hasPbOvr
                    ? 'This region uses custom playback rules instead of Model Common.'
                    : 'Replicated from Model Common. Toggle Custom Exception to override only for this region.'
                }
              </span>
            </div>
            <div class="inheritance-actions">
              <label class="articulation-toggle-label" title="Enable custom Loop Mode, Keytrack, Trigger &amp; XFade Curve exception for this region">
                <input type="checkbox" class="articulation-checkbox switch--sm" id="chk-reg-playback-override" ${p.hasPbOvr ? 'checked' : ''} />
                <span>Custom Exception</span>
              </label>
              <button type="button" class="btn btn-xs btn-ghost" id="btn-goto-model-common-pb" title="Edit Model Common Playback Defaults for all regions">
                Edit Common &rarr;
              </button>
            </div>
          </div>

          <div class="drawer-grid-4 ${p.hasPbOvr ? '' : 'is-inherited-disabled'}">
            <div class="form-group">
              <label for="sel-ext-loop-mode">LOOP MODE</label>
              <select id="sel-ext-loop-mode" class="drawer-select" ${p.hasPbOvr ? '' : 'disabled'}>
                <option value="no_loop" ${p.loopMode === 'no_loop' ? 'selected' : ''}>No Loop</option>
                <option value="loop_continuous" ${p.loopMode === 'loop_continuous' ? 'selected' : ''}>Continuous (Forward)</option>
                <option value="ping_pong" ${p.loopMode === 'ping_pong' ? 'selected' : ''}>Ping-Pong (⇄ Alternating)</option>
                <option value="loop_sustain" ${p.loopMode === 'loop_sustain' ? 'selected' : ''}>Sustain Loop</option>
                <option value="loop_backward" ${p.loopMode === 'loop_backward' ? 'selected' : ''}>Reverse Loop</option>
                <option value="one_shot" ${p.loopMode === 'one_shot' ? 'selected' : ''}>One Shot</option>
              </select>
            </div>
            <div class="form-group">
              <label for="inp-ext-keytrack">KEYTRACK (%)</label>
              <input type="number" id="inp-ext-keytrack" class="drawer-input" min="0" max="100" value="${p.keytrack}" ${p.hasPbOvr ? '' : 'disabled'} title="100% = Chromatic, 0% = Unpitched/Drum" />
            </div>
            <div class="form-group">
              <label for="sel-ext-trigger">TRIGGER</label>
              <select id="sel-ext-trigger" class="drawer-select" ${p.hasPbOvr ? '' : 'disabled'}>
                <option value="attack" ${p.triggerMode === 'attack' ? 'selected' : ''}>Attack</option>
                <option value="release" ${p.triggerMode === 'release' ? 'selected' : ''}>Release</option>
                <option value="first" ${p.triggerMode === 'first' ? 'selected' : ''}>First Note</option>
                <option value="legato" ${p.triggerMode === 'legato' ? 'selected' : ''}>Legato</option>
              </select>
            </div>
            <div class="form-group">
              <label for="sel-ext-fade-curve">XFADE CURVE</label>
              <select id="sel-ext-fade-curve" class="drawer-select" ${p.hasPbOvr ? '' : 'disabled'}>
                <option value="equal-power" ${p.fadeCurve === 'equal-power' ? 'selected' : ''}>Equal Power</option>
                <option value="linear" ${p.fadeCurve === 'linear' ? 'selected' : ''}>Linear</option>
                <option value="spectral-morph" ${p.fadeCurve === 'spectral-morph' ? 'selected' : ''}>Spectral Morph</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    `;
}

export function renderArticulationOverrideCardHtml(p: ArticulationOverrideCardParams): string {
  return `
      <!-- 3. Articulation Exception: Inherited from Global Instrument Articulation vs Custom Region ADSR/Filter -->
      <div class="inspector-section">
        <div class="inheritance-card ${p.hasArtOvr ? 'is-overridden' : 'is-inherited'}">
          <div class="inheritance-card-header">
            <div class="inheritance-status">
              <span class="inheritance-badge ${p.hasArtOvr ? 'is-override' : 'is-common'}">
                ${p.hasArtOvr ? 'CUSTOM ARTICULATION EXCEPTION' : 'INHERITED FROM MODEL ARTICULATION'}
              </span>
              <span class="inheritance-desc">
                ${
                  p.hasArtOvr
                    ? 'Custom per-region ADSR / Filter active for this sample.'
                    : 'Uses global Instrument Articulation (ADSR, Silver Filter, LFO).'
                }
              </span>
            </div>
            <div class="inheritance-actions">
              <label class="articulation-toggle-label" title="Override ADSR Envelope &amp; Filter Cutoff/Reso specifically for this region">
                <input type="checkbox" class="articulation-checkbox switch--sm" id="chk-reg-art-override" ${p.hasArtOvr ? 'checked' : ''} />
                <span>Custom ADSR / Filter</span>
              </label>
              <button type="button" class="btn btn-xs btn-ghost" id="btn-goto-model-common-art" title="Open Global Instrument Articulation">
                Edit Global &rarr;
              </button>
            </div>
          </div>

          ${
            p.hasArtOvr
              ? `
          <div class="drawer-grid-4">
            <div class="form-group">
              <label for="inp-reg-amp-a">ATTACK (S)</label>
              <input type="number" id="inp-reg-amp-a" class="drawer-input" min="0" max="12" step="0.01" value="${p.regAmpA}" />
            </div>
            <div class="form-group">
              <label for="inp-reg-amp-d">DECAY (S)</label>
              <input type="number" id="inp-reg-amp-d" class="drawer-input" min="0" max="15" step="0.01" value="${p.regAmpD}" />
            </div>
            <div class="form-group">
              <label for="inp-reg-amp-s">SUSTAIN (0..1)</label>
              <input type="number" id="inp-reg-amp-s" class="drawer-input" min="0" max="1" step="0.05" value="${p.regAmpS}" />
            </div>
            <div class="form-group">
              <label for="inp-reg-amp-r">RELEASE (S)</label>
              <input type="number" id="inp-reg-amp-r" class="drawer-input" min="0" max="15" step="0.01" value="${p.regAmpR}" />
            </div>
          </div>
          <div class="drawer-grid-2" style="margin-top: 6px;">
            <div class="form-group">
              <label for="inp-reg-flt-cut">REGION FILTER CUTOFF (HZ)</label>
              <input type="number" id="inp-reg-flt-cut" class="drawer-input" min="20" max="20000" step="10" value="${p.regFltCut}" />
            </div>
            <div class="form-group">
              <label for="inp-reg-flt-reso">REGION FILTER RESO (DB)</label>
              <input type="number" id="inp-reg-flt-reso" class="drawer-input" min="0" max="40" step="0.5" value="${p.regFltReso}" />
            </div>
          </div>
          `
              : ''
          }
        </div>
      </div>
    `;
}

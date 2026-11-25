// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Model Common Playback & Articulation Sub-Panes HTML
// ─────────────────────────────────────────────────────────

import type { CommonPlaybackDefaults, SynthArticulationConfig } from '../../../core/types.ts';
import type { ModelSubTab } from './types.ts';

export function renderCommonPlaybackPaneHtml(
  subTab: ModelSubTab,
  commonPb: CommonPlaybackDefaults,
  totalRegions: number,
  pbOverrideCount: number
): string {
  return `
      <!-- MODEL SUB-PANE 1: Common Playback Defaults -->
      <div class="drawer-subtab-pane ${subTab === 'common-playback' ? 'is-active' : 'is-hidden'}" data-model-subpane="common-playback">
        <div class="inspector-section">
          <div class="section-header-row">
            <div class="section-title">COMMON PLAYBACK DEFAULTS (REPLICATED TO ALL REGIONS)</div>
            <span class="val-pill">
              ${totalRegions - pbOverrideCount}/${totalRegions} inheriting${pbOverrideCount > 0 ? ` • ${pbOverrideCount} OVR` : ''}
            </span>
          </div>
          <div class="articulation-card is-enabled">
            <div class="articulation-card-header">
              <span class="stat-chip-lbl">
                Changes here automatically apply to all regions except those marked with a custom exception (OVR).
              </span>
              ${
                pbOverrideCount > 0
                  ? `<button type="button" class="btn btn-xs btn-outline" id="btn-reset-all-pb-overrides" title="Clear all regional playback exceptions so every region inherits Model Common">
                      Reset ${pbOverrideCount} Exception(s) to Common
                    </button>`
                  : ''
              }
            </div>
            <div class="drawer-grid-4">
              <div class="form-group">
                <label for="sel-common-loop-mode">DEFAULT LOOP MODE</label>
                <select id="sel-common-loop-mode" class="drawer-select">
                  <option value="no_loop" ${commonPb.loopMode === 'no_loop' ? 'selected' : ''}>No Loop</option>
                  <option value="loop_continuous" ${commonPb.loopMode === 'loop_continuous' ? 'selected' : ''}>Continuous (Forward)</option>
                  <option value="ping_pong" ${commonPb.loopMode === 'ping_pong' ? 'selected' : ''}>Ping-Pong (⇄ Alternating)</option>
                  <option value="loop_sustain" ${commonPb.loopMode === 'loop_sustain' ? 'selected' : ''}>Sustain Loop</option>
                  <option value="loop_backward" ${commonPb.loopMode === 'loop_backward' ? 'selected' : ''}>Reverse Loop</option>
                  <option value="one_shot" ${commonPb.loopMode === 'one_shot' ? 'selected' : ''}>One Shot</option>
                </select>
              </div>
              <div class="form-group">
                <label for="inp-common-keytrack">DEFAULT KEYTRACK (%)</label>
                <input type="number" id="inp-common-keytrack" class="drawer-input" min="0" max="100" value="${commonPb.pitchKeytrack}" title="100% = Chromatic instrument, 0% = Unpitched/Drum kit" />
              </div>
              <div class="form-group">
                <label for="sel-common-trigger">DEFAULT TRIGGER</label>
                <select id="sel-common-trigger" class="drawer-select">
                  <option value="attack" ${commonPb.trigger === 'attack' ? 'selected' : ''}>Attack</option>
                  <option value="release" ${commonPb.trigger === 'release' ? 'selected' : ''}>Release</option>
                  <option value="first" ${commonPb.trigger === 'first' ? 'selected' : ''}>First Note</option>
                  <option value="legato" ${commonPb.trigger === 'legato' ? 'selected' : ''}>Legato</option>
                </select>
              </div>
              <div class="form-group">
                <label for="sel-common-fade-curve">DEFAULT XFADE CURVE</label>
                <select id="sel-common-fade-curve" class="drawer-select">
                  <option value="equal-power" ${commonPb.fadeCurve === 'equal-power' ? 'selected' : ''}>Equal Power</option>
                  <option value="linear" ${commonPb.fadeCurve === 'linear' ? 'selected' : ''}>Linear</option>
                  <option value="spectral-morph" ${commonPb.fadeCurve === 'spectral-morph' ? 'selected' : ''}>Spectral Morph</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>`;
}

export function renderModelArticulationPaneHtml(
  subTab: ModelSubTab,
  art: SynthArticulationConfig | undefined,
  totalRegions: number,
  artOverrideCount: number
): string {
  return `
      <!-- MODEL SUB-PANE 2: Global Instrument Articulation (ADSR, Filter, LFO) -->
      <div class="drawer-subtab-pane ${subTab === 'articulation' ? 'is-active' : 'is-hidden'}" data-model-subpane="articulation">
        ${
          art
            ? `
        <div class="inspector-section section-articulation">
          <div class="section-header-row">
            <div class="section-title">INSTRUMENT SYNTH ARTICULATION (ADSR / FILTER / LFO &rarr; SAFE SOUND.SCRIPT)</div>
            <span class="val-pill">${totalRegions - artOverrideCount}/${totalRegions} inheriting</span>
          </div>

          <!-- Amp Envelope -->
          <div class="articulation-card ${art.ampEnvEnabled ? 'is-enabled' : ''}">
            <div class="articulation-card-header">
              <label class="articulation-toggle-label">
                <input type="checkbox" class="articulation-checkbox switch--sm" id="chk-art-amp-env" ${art.ampEnvEnabled ? 'checked' : ''} />
                <span>Export Amp Envelope (DAHDSR &rarr; R1AmpEnvA/D/S/R)</span>
              </label>
              <label class="articulation-sub-toggle" title="Bake amplitude decay contour into classic wave before analysis">
                <input type="checkbox" class="articulation-checkbox switch--sm" id="chk-art-bake-env" ${art.bakeEnvelopeIntoWave ? 'checked' : ''} />
                <span>Bake ADSR</span>
              </label>
            </div>
            <div class="drawer-grid-4">
              <div class="form-group">
                <label for="inp-art-amp-a">ATTACK (S)</label>
                <input type="number" id="inp-art-amp-a" class="drawer-input" min="0" max="12" step="0.01" value="${art.ampEnv.attackSec}" />
              </div>
              <div class="form-group">
                <label for="inp-art-amp-d">DECAY (S)</label>
                <input type="number" id="inp-art-amp-d" class="drawer-input" min="0" max="15" step="0.01" value="${art.ampEnv.decaySec}" />
              </div>
              <div class="form-group">
                <label for="inp-art-amp-s">SUSTAIN (0..1)</label>
                <input type="number" id="inp-art-amp-s" class="drawer-input" min="0" max="1" step="0.05" value="${art.ampEnv.sustainLevel}" />
              </div>
              <div class="form-group">
                <label for="inp-art-amp-r">RELEASE (S)</label>
                <input type="number" id="inp-art-amp-r" class="drawer-input" min="0" max="15" step="0.01" value="${art.ampEnv.releaseSec}" />
              </div>
            </div>
          </div>

          <!-- Filter -->
          <div class="articulation-card ${art.filter.enabled ? 'is-enabled' : ''}">
            <div class="articulation-card-header">
              <label class="articulation-toggle-label">
                <input type="checkbox" class="articulation-checkbox switch--sm" id="chk-art-filter" ${art.filter.enabled ? 'checked' : ''} />
                <span>Export Filter (Silver Filter Cutoff / Reso / Env)</span>
              </label>
            </div>
            <div class="drawer-grid-3">
              <div class="form-group">
                <label for="sel-art-filter-type">TYPE</label>
                <select id="sel-art-filter-type" class="drawer-select">
                  <option value="lpf" ${art.filter.type === 'lpf' ? 'selected' : ''}>LPF (Low-Pass)</option>
                  <option value="bpf" ${art.filter.type === 'bpf' ? 'selected' : ''}>BPF (Band-Pass)</option>
                  <option value="hpf" ${art.filter.type === 'hpf' ? 'selected' : ''}>HPF (High-Pass)</option>
                </select>
              </div>
              <div class="form-group">
                <label for="inp-art-filter-cutoff">CUTOFF (HZ)</label>
                <input type="number" id="inp-art-filter-cutoff" class="drawer-input" min="20" max="20000" step="10" value="${art.filter.cutoffHz}" />
              </div>
              <div class="form-group">
                <label for="inp-art-filter-reso">RESO (DB)</label>
                <input type="number" id="inp-art-filter-reso" class="drawer-input" min="0" max="40" step="0.5" value="${art.filter.resonanceDb}" />
              </div>
            </div>
          </div>

          <!-- Vibrato / Mod LFO -->
          <div class="articulation-card ${art.vibLfo.enabled ? 'is-enabled' : ''}">
            <div class="articulation-card-header">
              <label class="articulation-toggle-label" title="Safe-mapped: Scape, Sphere & Blender LFO depths are explicitly locked to 0 so LFO never causes unwanted spectral morphing">
                <input type="checkbox" class="articulation-checkbox switch--sm" id="chk-art-lfo" ${art.vibLfo.enabled ? 'checked' : ''} />
                <span>Export LFO (Isolated Pitch / Filter / Amp &mdash; Scape/Sphere Zeroed)</span>
              </label>
            </div>
            <div class="drawer-grid-3">
              <div class="form-group">
                <label for="inp-art-lfo-freq">RATE (HZ)</label>
                <input type="number" id="inp-art-lfo-freq" class="drawer-input" min="0.05" max="30" step="0.1" value="${art.vibLfo.freqHz}" />
              </div>
              <div class="form-group">
                <label for="inp-art-lfo-delay">DELAY (S)</label>
                <input type="number" id="inp-art-lfo-delay" class="drawer-input" min="0" max="10" step="0.05" value="${art.vibLfo.delaySec}" />
              </div>
              <div class="form-group">
                <label for="inp-art-lfo-pitch">PITCH (CENTS)</label>
                <input type="number" id="inp-art-lfo-pitch" class="drawer-input" min="-1200" max="1200" step="5" value="${art.vibLfo.toPitchCents}" />
              </div>
            </div>
          </div>
        </div>`
            : ''
        }
      </div>`;
}

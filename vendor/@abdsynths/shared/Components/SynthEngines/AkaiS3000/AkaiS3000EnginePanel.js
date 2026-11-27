/**
 * ABDShared — Components/SynthEngines/AkaiS3000/AkaiS3000EnginePanel.js
 * Hardware faceplate & parameter editor component for Akai S3000 / S3000XL sampler.
 * Strictly < 180 lines. 100% tokenized, zero hardcoded values.
 */

import { registerEngineMetadata, registerEnginePanel } from '../enginePanelRegistry.js';
import { AKAI_S3K_PARAM_SPECS, AKAI_S3K_PARAM_LOOKUP } from './akaiS3000ParamSpecs.js';

registerEngineMetadata('akai_s3k_synth', {
  engineTypeId: 'akai_s3k_synth',
  displayName: 'Akai S3000/S3000XL Sampler',
  shortName: 'S3K',
  shortBadge: 'S3K',
  category: 'Sampler',
  manufacturer: 'Akai Professional',
  chassisModel: 's3000',
  year: 1993,
  description: 'Stereo 16-bit 44.1kHz professional rack sampler with dual resonant filters, 3 envelopes and EB16 effects.',
  tags: ['sampler', 'akai', 's3000', 's3000xl', 's3200', '16bit', 'eb16'],
  accentColor: 'var(--color-accent)',
  heroImage: '/assets/models/akai-s3000.webp',
  chassisImage: '/assets/engines/akai_s3k_chassis.webp',
  supportsBankArchives: true,
  supportsDrumMode: false,
  supportsChromaticMode: true,
  maxRecommendedInstances: 64,
  parameterSpecs: AKAI_S3K_PARAM_SPECS,
});

export class AkaiS3000EnginePanel {
  constructor(container, bridge, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.bridge = bridge;
    this.options = options;
    this.state = options.state || {};
    this.el = document.createElement('section');
    this.el.className = 'abd-engine-panel abd-engine-panel--akais3k akai-s3k-panel';
    this.render();
    if (this.container) this.container.appendChild(this.el);
    const u1 = bridge?.subscribe?.((ev) => {
      if (ev?.type === 'stateChanged' || ev?.type === 'presetLoaded') this.syncFromBridge();
      else if (ev?.type === 'paramChanged') this.setParamVisual(ev.key, ev.value);
    });
    this.unsub = () => u1?.();
    this.syncFromBridge();
  }

  getElement() { return this.el; }

  syncFromBridge() {
    if (!this.bridge) return;
    const st = this.bridge.getState?.() || {};
    this.setState(st);
  }

  setParamVisual(key, value) {
    this.state[key] = value;
    const inp = this.el.querySelector(`input[data-param="${key}"]`);
    const valEl = this.el.querySelector(`[data-val="${key}"]`);
    if (inp) inp.value = String(value);
    const spec = AKAI_S3K_PARAM_LOOKUP.get(key);
    if (valEl && spec) valEl.textContent = `${value}${spec.unit ? ' ' + spec.unit : ''}`;
  }

  setState(nextState = {}) {
    this.state = { ...this.state, ...nextState };
    for (const spec of AKAI_S3K_PARAM_SPECS) {
      if (this.state[spec.id] !== undefined) {
        this.setParamVisual(spec.id, this.state[spec.id]);
      }
    }
  }

  render() {
    const sections = [
      { id: 'tuning', title: 'PROGRAM & TUNING', params: ['programTune', 'pitchBendRange', 'polyphony', 'outputPort'] },
      { id: 'filter', title: 'DUAL FILTERS (VCF1 & VCF2)', params: ['filter1Cutoff', 'filter1Resonance', 'filter1KeyTrack', 'filter2Cutoff', 'filter2Resonance'] },
      { id: 'env1', title: 'AMP ENVELOPE (TVA)', params: ['env1Attack', 'env1Decay', 'env1Sustain', 'env1Release'] },
      { id: 'env2', title: 'FILTER ENVELOPE (TVF)', params: ['env2Attack', 'env2Decay', 'env2Sustain', 'env2Release'] },
      { id: 'env3', title: 'AUX / PITCH ENVELOPE', params: ['env3Attack', 'env3Decay', 'env3Sustain', 'env3Release'] },
      { id: 'lfo', title: 'LFO 1 & 2 MODULATION', params: ['lfo1Shape', 'lfo1Rate', 'lfo1Depth', 'lfo1Delay', 'lfo2Rate', 'lfo2Depth'] },
      { id: 'effects', title: 'EB16 EFFECTS & SENDS', params: ['fx1Send', 'fx2Send', 'modWheelDepth', 'aftertouchDepth'] },
      { id: 'master', title: 'MASTER OUTPUT', params: ['masterLevel', 'masterPan'] },
    ];

    const gridHtml = sections.map((sec) => `
      <div class="s3k-section">
        <span class="s3k-sec-title">${sec.title}</span>
        <div class="s3k-controls">
          ${sec.params.map((pid) => {
            const spec = AKAI_S3K_PARAM_LOOKUP.get(pid);
            if (!spec) return '';
            const curVal = this.state[pid] ?? spec.defaultValue;
            return `
              <div class="s3k-row">
                <label class="s3k-lbl" for="s3k-${spec.id}">${spec.label}</label>
                <input id="s3k-${spec.id}" type="range" class="s3k-range" data-param="${spec.id}"
                  min="${spec.min}" max="${spec.max}" step="${spec.step}" value="${curVal}" />
                <span class="s3k-val" data-val="${spec.id}">${curVal}${spec.unit ? ' ' + spec.unit : ''}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `).join('');

    this.el.innerHTML = `
      <div class="s3k-chassis">
        <div class="s3k-badge-row">
          <span class="s3k-brand-badge">AKAI professional</span>
          <span class="s3k-model-badge">S3000XL STEREO DIGITAL SAMPLER</span>
        </div>
        <div class="s3k-lcd">
          <div class="s3k-lcd-line">P01: STEREO MULTI-SAMPLE · 32 VOICES</div>
          <div class="s3k-lcd-sub">DUAL FILTERS · 3 ENVELOPES · EB16 READY</div>
          <div class="s3k-fn-row">
            <button type="button" class="s3k-fn-btn is-active">F1:PROG</button>
            <button type="button" class="s3k-fn-btn">F2:SAMPLE</button>
            <button type="button" class="s3k-fn-btn">F3:KEYGRP</button>
            <button type="button" class="s3k-fn-btn">F4:FILTER</button>
            <button type="button" class="s3k-fn-btn">F5:ENV</button>
            <button type="button" class="s3k-fn-btn">F6:LFO</button>
            <button type="button" class="s3k-fn-btn">F7:FX</button>
            <button type="button" class="s3k-fn-btn">F8:TUNE</button>
          </div>
        </div>
      </div>
      <div class="s3k-grid">${gridHtml}</div>
    `;

    this.bindEvents();
  }

  bindEvents() {
    this.el.querySelectorAll('input[data-param]').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        const target = e.target;
        const pid = target.dataset.param;
        const num = parseFloat(target.value);
        this.state[pid] = num;
        const valEl = this.el.querySelector(`[data-val="${pid}"]`);
        const spec = AKAI_S3K_PARAM_LOOKUP.get(pid);
        if (valEl && spec) valEl.textContent = `${num}${spec.unit ? ' ' + spec.unit : ''}`;
        this.bridge?.setParam?.(pid, num);
        this.options.onParamChange?.(pid, num);
      });
    });
  }

  destroy() {
    this.unsub?.();
    this.el.remove();
  }
}

export function createAkaiS3000EnginePanel(container, bridge, options = {}) {
  return new AkaiS3000EnginePanel(container, bridge, options);
}

registerEnginePanel('akai_s3k_synth', createAkaiS3000EnginePanel);

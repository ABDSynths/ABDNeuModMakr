import { ICONS } from '../icons';
import { createModalFocusTrap, type FocusTrap } from '../modalFocusTrap';

export interface DocModalState {
  el: HTMLElement | null;
  trap: FocusTrap | null;
}

export function closeNavbarDocModal(state: DocModalState): void {
  state.trap?.deactivate();
  state.el?.classList.add('is-hidden');
}

export function showNavbarDocModal(state: DocModalState, mode: 'manual' | 'specs'): void {
  if (!state.el) {
    state.el = document.createElement('div');
    state.el.className = 'nmm-modal-backdrop is-hidden';
    state.el.addEventListener('click', (e) => {
      if (e.target === state.el) closeNavbarDocModal(state);
    });
    document.body.appendChild(state.el);
  }

  const isManual = mode === 'manual';
  const title = isManual
    ? 'HARTMANN NEURON MODELMAKER — USER GUIDE'
    : 'NASANALYSIS.DLL & DUAL-TARGET ENGINE SPECS';

  const bodyHtml = isManual
    ? `
      <div>
        <h4>1. Canonical Key Zone Table (MIDI 0 C-2 .. 127 G8)</h4>
        <p>Every Neuron model requires continuous coverage of all 128 MIDI keys (<code>0 C-2</code> through <code>127 G8</code>) with no gaps or overlaps. Each row in the canonical Zone Table defines 9 fields: <strong>Zone</strong>, <strong>Low Key</strong>, <strong>Root Key</strong>, <strong>High Key</strong>, <strong>Low Vel</strong>, <strong>High Vel</strong>, <strong>Detune</strong> (<code>-99..+99</code>), <strong>Volume</strong> (<code>-32dB..+12dB</code>), and <strong>Pan</strong> (<code>-50..+50</code>).</p>
        <h4>2. Importing Audio Samples &amp; Banks</h4>
        <ul>
          <li><strong>Universal Smart Import (Ctrl+I)</strong>: Single entry point for all import formats. Drop or browse <code>.wav</code>, <code>.aif</code>, <code>.sf2</code>, <code>.sfz</code>, <code>.dspreset</code>, <code>.nki</code>, <code>.vstpreset</code>, <code>.multisample</code>, <code>.rx2</code>/<code>.rex</code>, <code>.cue</code>, <code>.zip</code>. Auto-detects by binary header and routes to: SoundFont/SFZ importer, Decent Sampler/Kontakt/HALion parser, or Audio Chopper (REX/slice files). Interactive Preflight panel for incompatibilities and auto-adaptations.</li>
          <li><strong>Advanced Import submenu</strong>: Direct access to legacy paths: Import Audio Files, Import by Name (Hartmann <code>name_rrr_lll_v1.aif</code>), Import Folder, Import SoundFont/SFZ.</li>
          <li><strong>Export Active Zone as Legacy AIFF</strong>: Converts any loaded zone to <code>44.1 kHz / 16-bit / Mono Big-Endian FORM/AIFF</code> with <code>INST</code> chunk for legacy hardware tools.</li>
        </ul>
        <h4>3. Keyboard Shortcuts</h4>
        <p><code>Ctrl+O</code> Open Session &bull; <code>Ctrl+S</code> Save Session &bull; <code>Ctrl+I</code> Universal Smart Import &bull; <code>Ctrl+N</code> Import by Name &bull; <code>Ctrl+Z / Ctrl+Y</code> Undo / Redo &bull; <code>Insert</code> New Zone &bull; <code>Delete</code> Remove Zone &bull; <code>Ctrl+P</code> Process Model &bull; <code>Ctrl+T</code> Export Time Capsule (.zip) &bull; <code>Ctrl+Shift+X</code> Export by Destination &bull; <code>Space</code> Play/Stop Audition.</p>
      </div>
    `
    : `
      <div>
        <h4>1. Native Pipeline Reconstructed from NASAnalysis.dll (SHA-256 434e2ac9...)</h4>
        <ul>
          <li><strong>Complexity 1..10 &rarr; Recursion Depth</strong>: <code>[1, 4, 8, 12, 16, 24, 32, 42, 54, 64]</code> modes (<code>stick</code>), with <code>paso = max(4, nextpow2(stick))</code> and <code>nb &isin; {1, 25, 61}</code>.</li>
          <li><strong>6152-Byte Additive Partial Block (FUN_10007e00)</strong>: 2048-point Welch-windowed Phase Vocoder with 512-sample hop, storing 1024 partials sorted descending by amplitude (<code>uint16 freq[1024]</code> in <code>0.5 Hz</code> units, <code>uint16 amp[1024]</code>, <code>uint16 bin[1024]</code>).</li>
          <li><strong>20 Parameter Set Axis Tables (0..9)</strong>: Exact 12x8-byte ASCII morph axes in <code>mnAN</code> (104 B) and 6 float pairs in <code>fdAN</code> (56 B) for both <code>.scape</code> (<code>csAN</code>) and <code>.sphere</code> (<code>psAN</code>).</li>
        </ul>
        <h4>2. Dual-Target Architecture</h4>
        <ul>
          <li><strong>Legacy Hardware (<code>.model</code> / <code>.sound</code>)</strong>: Generates <code>&lt;NNN&gt;.model/</code> (<code>MName</code>, <code>map.script</code>, <code>%06d.scape</code>, <code>%06d.sphere</code>) and 445-parameter <code>&lt;NNN&gt;.sound/</code>.</li>
          <li><strong>Extended Spectral (<code>.nmmodel</code>)</strong>: Preserves unquantized <code>Float32</code> frequencies in Hz, multi-layer harmonic/interlaced clustering, and stereo metadata.</li>
        </ul>
      </div>
    `;

  state.trap?.deactivate();
  state.el.innerHTML = `
    <div class="nmm-modal-window nmm-modal-m" role="dialog" aria-modal="true" aria-labelledby="doc-modal-title">
      <div class="nmm-modal-header">
        <div class="nmm-modal-header-title">
          <span class="modal-icon">${ICONS.cpu}</span>
          <span id="doc-modal-title">${title}</span>
        </div>
        <button type="button" class="nmm-modal-close" id="btn-close-doc-modal" aria-label="Close">${ICONS.close}</button>
      </div>
      <div class="nmm-modal-body doc-modal-body">${bodyHtml}</div>
      <div class="nmm-modal-footer">
        <div class="footer-right">
          <button type="button" class="btn btn-primary" id="btn-ok-doc-modal">Close</button>
        </div>
      </div>
    </div>
  `;

  state.el.classList.remove('is-hidden');
  state.el.querySelector('#btn-close-doc-modal')?.addEventListener('click', () => closeNavbarDocModal(state));
  state.el.querySelector('#btn-ok-doc-modal')?.addEventListener('click', () => closeNavbarDocModal(state));
  state.trap = createModalFocusTrap(state.el, {
    onEscape: () => closeNavbarDocModal(state),
    initialFocusSelector: '#btn-ok-doc-modal',
  });
  state.trap.activate();
}

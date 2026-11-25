// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal Import: dropzone & inspecting views
// ─────────────────────────────────────────────────────────

import { escHtml } from '../../escape.ts';
import { MUSICIAN_TERMS } from '../../preflightGateView.ts';
import { ICONS } from '../../icons.ts';

const ACCEPTED_FILES =
  '.model,.neuronikmodel,.nmmodel,.scape,.sphere,.nmpack,.script,.wav,.aif,.aiff,.aifc,.flac,.mp3,.ogg,.oga,.m4a,.aac,.opus,.webm,.caf,.ncw,.sf2,.sfz,.sfpack,.nki,.vstpreset,.fxp,.dspreset,.multisample,.adv,.exs,.talsmpl,.txprog,.kmp,.ksf,.dls,.akp,.pgm,.set,.exb,.e4b,.esi,.krz,.k25,.k26,.x7u,.x8u,.x3a,.fzv,.fzf,.s3p,.sxt,.dwp,.xpm,.xty,.xtd,.xpn,.iso,.img,.dsk,.out,.hda,.efe,.ede,.rx2,.rex,.rcy,.cue,.zip';

export function renderInspectingState(isEs: boolean): string {
  return `
            <div class="uimport-inspecting-state">
              <div class="neural-pulse-spinner">${ICONS.spinner}</div>
              <h3>${escHtml(MUSICIAN_TERMS.preflightImport)}…</h3>
              <p>${isEs ? 'Analizando descriptores de zonas, capas de velocidad, cobertura de teclado y muestras de audio.' : 'Analyzing zone descriptors, velocity layers, keybed coverage, and audio samples.'}</p>
            </div>
          `;
}

export function renderDropZoneView(isEs: boolean): string {
  return `
      <div class="uimport-dropzone-container">
        <div class="uimport-dropzone" id="uimport-dropzone" tabindex="0">
          <div class="dropzone-icon">${ICONS.folder}</div>
          <h3 class="dropzone-title">${isEs ? 'Arrastra y suelta audio, bancos, cortes o carpetas aquí' : 'Drag & Drop Audio, Bank, Slice Files or Folders Here'}</h3>
          <p class="dropzone-sub">
            ${isEs ? 'Formatos admitidos: <strong>Carpetas completas (.model / librerías / audio)</strong> y archivos' : 'Supported formats: <strong>Full folders (.model / libraries / audio)</strong> and files'} <strong>.model, .neuronikmodel, .nmmodel, .scape, .sphere, .sf2, .sfz, .sfpack, .dspreset, .nki, .vstpreset, .fxp, .multisample, .adv, .exs, .talsmpl, .txprog, .kmp, .ksf, .dls, .akp, .pgm, .set, .exb, .e4b, .esi, .xpm, .xty, .xtd, .xpn, .iso, .img, .dsk, .out, .hda, .efe, .ede, .rx2, .rex, .rcy, .cue, .wav, .aif, .flac, .mp3, .ogg, .m4a, .opus, .caf, .ncw, .zip</strong>
          </p>
          <div class="dropzone-actions">
            <label class="btn btn-primary btn-browse-files" id="lbl-uimport-browse-files">
              ${ICONS.folder} ${isEs ? 'Examinar Archivo...' : 'Browse File...'}
              <input type="file" id="uimport-file-input" class="is-hidden-file" accept="${ACCEPTED_FILES}" multiple />
            </label>
            <button type="button" class="btn btn-secondary btn-browse-folder" id="btn-uimport-browse-folder">
              ${ICONS.folder} ${isEs ? 'Examinar Carpeta...' : 'Browse Folder...'}
            </button>
            <input type="file" id="uimport-folder-input" class="is-hidden-file" webkitdirectory directory multiple />
          </div>
        </div>

        <div class="uimport-supported-formats-strip">
          <div class="fmt-chip"><strong>${isEs ? 'Bancos Multimuestra y Discos:' : 'Multisample Banks & Disks:'}</strong> Hartmann Neuron / Neuronik (.model / .neuronikmodel / .nmmodel / .scape / .sphere / NeuronDB .zip), Akai S1000/S3000 &amp; S5000/S6000/Z4/Z8 (.akp/.iso), E-mu (Emulator III / EOS E4 .e4b / Emulator X .exb), Roland (S-7xx / S-5xx / Zen-Core .svz), Ensoniq (EPS/ASR), Yamaha (A-Series / YSFC .x7u/.x8u/.x3a), SoundFont 2, SFZ, Decent Sampler, Ableton .adv, Logic .exs, TAL .talsmpl, TX16Wx .txprog, Korg .KMP/.KSF, DLS, Kontakt XML, HALion (.vstpreset/.fxp), Bitwig, Akai MPC</div>
          <div class="fmt-chip"><strong>${isEs ? 'Bucles y Cortes:' : 'Loops & Slices:'}</strong> ReCycle (REX/RX2), CUE Sheets, Octatrack/SP-404 Sample Chains</div>
          <div class="fmt-chip"><strong>${isEs ? 'Audio Crudo:' : 'Raw Audio:'}</strong> WAV, AIFF/AIFC, FLAC, MP3, OGG, M4A/AAC, Opus, CAF, NCW (${isEs ? 'auto-mapeado a zonas o chopper' : 'auto-mapped to zones or chopper'})</div>
        </div>
      </div>
    `;
}

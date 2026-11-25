// ─────────────────────────────────────────────────────────
// Zone ribbon — overlay tecla x velocidad de la fila auditada
// ─────────────────────────────────────────────────────────

import type { RowAuditionSpan } from '../../core/noteMapping';
import { midiToNoteName } from '../../core/dsp/audioSlicer/SlicerTypes';

export function applyAuditionOverlay(container: HTMLElement, span: RowAuditionSpan | null): void {
  const track = container.querySelector<HTMLElement>('#ribbon-track');
  if (!track) return;
  track.querySelector('.ribbon-audition-overlay')?.remove();
  track
    .querySelectorAll('.ribbon-zone-block.is-auditioning')
    .forEach((el) => el.classList.remove('is-auditioning'));
  if (!span) return;

  if (span.zoneId) {
    track
      .querySelector(`.ribbon-zone-block[data-zone-id="${CSS.escape(span.zoneId)}"]`)
      ?.classList.add('is-auditioning');
  }
  const leftPct = (span.lowKey / 128) * 100;
  const widthPct = (Math.max(1, span.highKey - span.lowKey + 1) / 128) * 100;
  const bottomPct = ((span.lowVel - 1) / 127) * 100;
  const heightPct = (Math.max(1, span.highVel - span.lowVel + 1) / 127) * 100;
  const overlay = document.createElement('div');
  overlay.className = 'ribbon-audition-overlay';
  overlay.style.left = `${leftPct.toFixed(3)}%`;
  overlay.style.width = `${widthPct.toFixed(3)}%`;
  overlay.style.bottom = `${bottomPct.toFixed(2)}%`;
  overlay.style.height = `${heightPct.toFixed(2)}%`;
  overlay.title = `Auditioning: Keys ${midiToNoteName(span.lowKey)}..${midiToNoteName(span.highKey)}, Root ${midiToNoteName(span.rootKey)}, Vel ${span.lowVel}..${span.highVel}`;
  const keySpan = Math.max(1, span.highKey - span.lowKey + 1);
  const rootPct = ((span.rootKey - span.lowKey + 0.5) / keySpan) * 100;
  overlay.innerHTML = `<span class="ribbon-audition-tag">▶ ${midiToNoteName(span.lowKey)}–${midiToNoteName(span.highKey)} · V${span.lowVel}–${span.highVel}</span><span class="ribbon-audition-root" style="left:${Math.max(0, Math.min(100, rootPct)).toFixed(1)}%"></span>`;
  track.appendChild(overlay);
}

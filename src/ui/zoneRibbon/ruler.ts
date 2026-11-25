// ─────────────────────────────────────────────────────────
// Zone ribbon — regla de octavas 0..127
// ─────────────────────────────────────────────────────────

import { midiToNoteName } from '../../core/dsp/audioSlicer/SlicerTypes';

export function renderRulerMarkers(): string {
  const markers: string[] = [];
  for (let note = 0; note <= 120; note += 12) {
    const leftPct = (note / 128) * 100;
    markers.push(`
      <div class="ruler-mark" style="left: ${leftPct.toFixed(2)}%;">
        <span class="ruler-tick">|</span>
        <span class="ruler-label">${midiToNoteName(note)} (${note})</span>
      </div>
    `);
  }
  // Add end marker 127
  markers.push(`
    <div class="ruler-mark ruler-mark-end" style="left: ${(127 / 128 * 100).toFixed(2)}%;">
      <span class="ruler-tick">|</span>
      <span class="ruler-label">${midiToNoteName(127)} (127)</span>
    </div>
  `);
  return markers.join('');
}

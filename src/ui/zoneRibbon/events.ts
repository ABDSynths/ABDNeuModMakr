// ─────────────────────────────────────────────────────────
// Zone ribbon — cableado: onda, bloques, drag & drop y fronteras
// ─────────────────────────────────────────────────────────

import type { RibbonHost, WaveMode } from './types.ts';
import { splitZoneAtMouse } from './split.ts';

export function bindRibbonEvents(host: RibbonHost, trackEl: HTMLElement | null): void {
  const { container, handlers } = host;

  // Bind waveform mode toggle buttons (A: Original vs B: Processed)
  const waveBtns = container.querySelectorAll<HTMLButtonElement>('.btn-ribbon-wave');
  waveBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      const mode = (btn.getAttribute('data-wave-mode') || 'original') as WaveMode;
      if (mode !== host.waveMode) {
        host.setWaveMode(mode);
      }
    });
  });

  // Bind click and split events on zone blocks
  const blocks = container.querySelectorAll<HTMLElement>('.ribbon-zone-block');
  blocks.forEach((el) => {
    el.addEventListener('click', (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest('.zone-key-resizer, .zone-vel-resizer')) {
        return;
      }
      const id = el.getAttribute('data-zone-id');
      if (!id) return;
      if (e.altKey) {
        e.preventDefault();
        splitZoneAtMouse(el, id, e, host.zones, handlers.onSplitZone);
        return;
      }
      host.selectZone(id);
    });

    el.addEventListener('dblclick', (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest('.zone-key-resizer, .zone-vel-resizer')) {
        return;
      }
      const id = el.getAttribute('data-zone-id');
      if (!id) return;
      e.preventDefault();
      splitZoneAtMouse(el, id, e, host.zones, handlers.onSplitZone);
    });

    el.addEventListener('keydown', (e: KeyboardEvent) => {
      const id = el.getAttribute('data-zone-id');
      if (!id) return;
      const blockList = Array.from(blocks);
      const curIdx = blockList.indexOf(el);

      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        host.selectZone(id);
        return;
      }

      if (e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        const zIdx = host.zones.findIndex((z) => z.id === id);
        if (zIdx >= 0 && zIdx < host.zones.length - 1) {
          e.preventDefault();
          const currZone = host.zones[zIdx];
          const nextZone = host.zones[zIdx + 1];
          const delta = e.key === 'ArrowRight' ? 1 : -1;
          const nextHigh = Math.max(currZone.lowKey, Math.min(nextZone.highKey - 1, currZone.highKey + delta));
          if (nextHigh !== currZone.highKey) {
            host.updateZone(id, { highKey: nextHigh });
          }
        }
        return;
      }

      let targetIdx = -1;
      if (e.key === 'ArrowRight') targetIdx = Math.min(blockList.length - 1, curIdx + 1);
      else if (e.key === 'ArrowLeft') targetIdx = Math.max(0, curIdx - 1);
      else if (e.key === 'Home') targetIdx = 0;
      else if (e.key === 'End') targetIdx = blockList.length - 1;

      if (targetIdx >= 0 && targetIdx !== curIdx) {
        e.preventDefault();
        const targetEl = blockList[targetIdx];
        const targetId = targetEl?.getAttribute('data-zone-id');
        if (targetEl && targetId) {
          host.selectZone(targetId);
          host.setActiveZone(targetId);
          targetEl.focus();
        }
      }
    });
  });

  // Bind sample drag & drop onto velocity bands
  const velBands = container.querySelectorAll<HTMLElement>('.zone-vel-band');
  velBands.forEach((band) => {
    band.addEventListener('dragover', (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      band.classList.add('is-drag-over');
    });
    band.addEventListener('dragleave', (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      band.classList.remove('is-drag-over');
    });
    band.addEventListener('drop', (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      band.classList.remove('is-drag-over');
      const block = band.closest('.ribbon-zone-block');
      const zoneId = block?.getAttribute('data-zone-id');
      const slot = band.classList.contains('zone-vel-high') ? 'high' : 'low';
      const file = e.dataTransfer?.files?.[0];
      if (zoneId && file && handlers.onDropSample) {
        handlers.onDropSample(zoneId, slot, file);
      }
    });
  });

  // Bind collision-free vertical Key Boundary dragging between Zone i and Zone i+1
  const keyResizers = container.querySelectorAll<HTMLElement>('.zone-key-resizer');
  keyResizers.forEach((handle) => {
    handle.addEventListener('mousedown', (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const zoneId = handle.getAttribute('data-zone-id');
      const idx = host.zones.findIndex((z) => z.id === zoneId);
      if (!zoneId || idx < 0 || idx >= host.zones.length - 1 || !trackEl) return;

      const currZone = host.zones[idx];
      const nextZone = host.zones[idx + 1];
      const minHigh = currZone.lowKey;
      const maxHigh = nextZone.highKey - 1;
      let lastHigh = currZone.highKey;

      const onMove = (moveEvt: MouseEvent) => {
        const rect = trackEl.getBoundingClientRect();
        const relX = Math.max(0, Math.min(1, (moveEvt.clientX - rect.left) / Math.max(1, rect.width)));
        const midiAtCursor = Math.floor(relX * 128);
        const clampedHigh = Math.max(minHigh, Math.min(maxHigh, midiAtCursor));
        if (clampedHigh !== lastHigh) {
          lastHigh = clampedHigh;
          host.updateZone(zoneId, { highKey: clampedHigh });
        }
      };

      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  });
}

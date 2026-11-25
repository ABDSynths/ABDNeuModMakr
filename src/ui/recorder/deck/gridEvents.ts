import { mixToMono } from '../recorderUtils.ts';
import type { RecorderContext } from '../types.ts';

export function bindAutoSamplerGridEvents(
  ctx: RecorderContext,
  grid: HTMLElement,
  velColCount: number
): void {
  const allCellBtns = Array.from(grid.querySelectorAll<HTMLButtonElement>('[data-cell-idx]'));
  allCellBtns.forEach((btn, flatIdx) => {
    btn.addEventListener('keydown', (e: KeyboardEvent) => {
      const rIdx = Number(btn.getAttribute('data-row-idx') ?? 0);
      const cIdx = Number(btn.getAttribute('data-col-idx') ?? 0);
      let targetBtn: HTMLButtonElement | null = null;

      if (e.key === 'ArrowRight') {
        targetBtn = allCellBtns[Math.min(allCellBtns.length - 1, flatIdx + 1)] ?? null;
      } else if (e.key === 'ArrowLeft') {
        targetBtn = allCellBtns[Math.max(0, flatIdx - 1)] ?? null;
      } else if (e.key === 'ArrowDown') {
        targetBtn =
          grid.querySelector<HTMLButtonElement>(`[data-row-idx="${rIdx + 1}"][data-col-idx="${cIdx}"]`) ??
          allCellBtns[Math.min(allCellBtns.length - 1, flatIdx + velColCount)] ??
          null;
      } else if (e.key === 'ArrowUp') {
        targetBtn =
          grid.querySelector<HTMLButtonElement>(`[data-row-idx="${rIdx - 1}"][data-col-idx="${cIdx}"]`) ??
          allCellBtns[Math.max(0, flatIdx - velColCount)] ??
          null;
      } else if (e.key === 'Home') {
        targetBtn = allCellBtns[0] ?? null;
      } else if (e.key === 'End') {
        targetBtn = allCellBtns[allCellBtns.length - 1] ?? null;
      }

      if (targetBtn) {
        e.preventDefault();
        targetBtn.focus();
      }
    });

    btn.addEventListener('click', (e) => {
      const idx = Number(btn.getAttribute('data-cell-idx'));
      const activeTake = ctx.getSelectedTake();
      if (e.shiftKey && !ctx.state.isSweepRunning) {
        void ctx.runAutoSamplerSweep({ resumeTakeId: activeTake?.id, specificCellIndex: idx });
        return;
      }
      if (activeTake?.manifest && ctx.state.context.onAuditionPcm) {
        const ev = activeTake.manifest.events[idx];
        if (ev && ev.tailEndFrame > ev.noteOnFrame) {
          const mono = mixToMono(activeTake.take);
          const slice = mono.subarray(
            Math.max(0, ev.noteOnFrame),
            Math.min(mono.length, ev.tailEndFrame)
          );
          if (slice.length > 0) {
            ctx.state.context.onAuditionPcm(slice, activeTake.take.sampleRate);
          }
        }
      }
    });
  });
}

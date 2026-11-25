import type { ProcessPanelHandlers } from './types';

/** Cableado del rail colapsado: expandir, CTA mini e iconos de tarjeta. */
export function bindRailEvents(
  container: HTMLElement,
  handlers: ProcessPanelHandlers,
  toggleCollapse: () => void,
): void {
  // Expand toggle
  container.querySelector('#btn-expand-sidebar')?.addEventListener('click', () => {
    toggleCollapse();
  });

  // Mini CTA Generate
  container.querySelector('#btn-cta-process-mini')?.addEventListener('click', () => {
    handlers.onStartProcess();
  });

  // Rail icon buttons
  container.querySelector('#rail-btn-model')?.addEventListener('click', () => {
    handlers.onOpenModelConfig?.('general');
  });
  container.querySelector('#rail-btn-mode')?.addEventListener('click', () => {
    handlers.onOpenModelConfig?.('general');
  });
  container.querySelector('#rail-btn-engine')?.addEventListener('click', () => {
    handlers.onOpenModelConfig?.('general');
  });
  container.querySelector('#rail-btn-param')?.addEventListener('click', () => {
    handlers.onOpenModelConfig?.('general');
  });
  container.querySelector('#rail-btn-metadata')?.addEventListener('click', () => {
    handlers.onOpenModelConfig?.('metadata');
  });
  container.querySelector('#rail-btn-artwork')?.addEventListener('click', () => {
    handlers.onOpenModelConfig?.('artwork');
  });
  container.querySelector('#rail-btn-ai')?.addEventListener('click', () => {
    handlers.onOpenAiEngineModal?.();
  });
}

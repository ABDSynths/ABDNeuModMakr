import type { ProcessPanelHandlers } from './types';

/** Cableado del HUD expandido: CTA, plegado, cabecera y tarjetas. */
export function bindExpandedEvents(
  container: HTMLElement,
  handlers: ProcessPanelHandlers,
  toggleCollapse: () => void,
): void {
  // Generate Button
  container.querySelector('#btn-cta-process')?.addEventListener('click', () => {
    handlers.onStartProcess();
  });

  // Collapse toggle
  container.querySelector('#btn-collapse-sidebar')?.addEventListener('click', () => {
    toggleCollapse();
  });

  // Configure model header button
  container.querySelector('#btn-header-open-wizard')?.addEventListener('click', () => {
    handlers.onOpenMusicianWizard?.();
  });
  container.querySelector('#btn-header-open-config')?.addEventListener('click', () => {
    handlers.onOpenModelConfig?.('general');
  });
  container.querySelector('#btn-header-open-export')?.addEventListener('click', () => {
    handlers.onOpenExportDestination?.();
  });

  // HUD Card click / edit links
  container.querySelector('#hud-card-model')?.addEventListener('click', () => {
    handlers.onOpenModelConfig?.('general');
  });
  container.querySelector('#hud-card-engine')?.addEventListener('click', () => {
    handlers.onOpenModelConfig?.('general');
  });
  container.querySelector('#hud-card-metadata')?.addEventListener('click', () => {
    handlers.onOpenModelConfig?.('metadata');
  });
  container.querySelector('#btn-hud-ai-artwork')?.addEventListener('click', (e) => {
    e.stopPropagation();
    handlers.onOpenAiCoverGenerator?.();
  });
  container.querySelector('#hud-card-artwork')?.addEventListener('click', () => {
    handlers.onOpenModelConfig?.('artwork');
  });
  container.querySelector('#hud-card-ai')?.addEventListener('click', () => {
    handlers.onOpenAiEngineModal?.();
  });
}

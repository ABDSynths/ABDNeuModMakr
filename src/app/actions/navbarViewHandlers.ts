// ─────────────────────────────────────────────────────────
// MenuActions — handlers de navbar: paneles, modales, IA y temas
// ─────────────────────────────────────────────────────────

import type { MenuContext, NavbarHandlers } from './menuTypes.ts';

/** Único punto de aplicación de tema: DOM, navbar, vista espectral y log. */
function applyTheme(ctx: MenuContext, theme: string): void {
  document.documentElement.setAttribute('data-theme', theme);
  ctx.shell.getNavbar().setTheme(theme);
  ctx.shell.getSpectralView()?.refreshTheme();
  ctx.shell.getTelemetry().addLog(`Theme switched to: ${theme}`);
}

/**
 * `satisfies Partial<NavbarHandlers>` rechaza claves desconocidas y valores mal
 * tipados sin repetir la lista de claves; la completitud la exige
 * `buildNavbarHandlers`, cuyo retorno es `NavbarHandlers`.
 */
export function buildViewHandlers(ctx: MenuContext) {
  return {
    onOpenBatchModal: () => ctx.openBatchModal?.(),
    onOpenMusicianWizard: () => ctx.openMusicianWizard?.(),
    onOpenModelConfig: () => ctx.openModelConfig?.('general'),
    onOpenAiCoverGenerator: () => ctx.openAiCoverGenerator?.(),
    onOpenAudioChopper: () => ctx.openAudioChopper?.(),
    onOpenAudioRecorder: () => ctx.openAudioRecorder?.(),
    onOpenLoopEditor: () => ctx.openLoopEditor?.(),
    onAutoLoopAllZones: () => ctx.autoLoopAllZones?.(),
    onToggleCopilot: () => {
      if (ctx.shell.getCopilot) {
        ctx.shell.getCopilot()?.toggle();
      } else {
        ctx.shell.getTelemetry().toggle();
      }
    },
    onToggleLogs: () => {
      const willOpen = !ctx.shell.getTelemetry().isVisible();
      ctx.shell.getTelemetry().toggle();
      if (willOpen) ctx.shell.getBank().close();
    },
    // Coverage-pill click: always surface the audit, never toggle it
    // closed, and move the Bank drawer out of the way first.
    onOpenAudit: () => {
      ctx.shell.getBank().close();
      ctx.shell.getTelemetry().open();
    },
    onOpenSettingsModal: (tab) => ctx.openSettingsModal?.(tab),
    onOpenConfigHealthModal: () => ctx.openConfigHealthModal?.(),
    onOpenAiEngineModal: () => ctx.openAiEngineModal?.(),
    onToggleAiAssistance: () => ctx.toggleAiAssistance?.(),
    onOpenBridgeModal: () => ctx.openBridgeModal?.(),
    onSelectTheme: (theme) => {
      const idx = ctx.themes.indexOf(theme);
      if (idx >= 0) ctx.themeIndex = idx;
      applyTheme(ctx, theme);
    },
    onToggleTheme: () => {
      if (ctx.cycleThemeFamily) {
        ctx.cycleThemeFamily();
        return;
      }
      ctx.themeIndex = (ctx.themeIndex + 1) % ctx.themes.length;
      applyTheme(ctx, ctx.themes[ctx.themeIndex]);
    },
    onSelectThemeFamily: (family: string) => ctx.selectThemeFamily?.(family),
    onSetThemeMode: (mode: 'light' | 'dark') => ctx.setThemeMode?.(mode),
    onToggleThemeMode: () => ctx.toggleThemeMode?.(),
  } satisfies Partial<NavbarHandlers>;
}

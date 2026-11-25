import { tApp, type AppLocale } from '../../core/i18n';
import type { Session } from '../../core/types';
import { buildCoveragePopoverHtml } from './coveragePopover.ts';
import type { NavbarHandlers } from './types';

export interface NavbarMountBindingsContext {
  handlers: NavbarHandlers;
  centerSlot: HTMLElement;
  rightSlot: HTMLElement;
  coverageElement: HTMLElement | null;
  aiPillElement: HTMLElement | null;
  undoBtn: HTMLButtonElement | null;
  redoBtn: HTMLButtonElement | null;
  langBtn: HTMLButtonElement | null;
  themeModeBtn: HTMLButtonElement | null;
  getCoverageState: () => { session: Session | null; coverage: string[] };
  onToggleLocale: () => void;
}

export function bindNavbarSlotEvents(ctx: NavbarMountBindingsContext): void {
  ctx.aiPillElement?.addEventListener('click', () => {
    if (ctx.handlers.onOpenSettingsModal) ctx.handlers.onOpenSettingsModal('web');
    else ctx.handlers.onOpenAiEngineModal?.();
  });

  ctx.aiPillElement?.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (ctx.handlers.onOpenSettingsModal) ctx.handlers.onOpenSettingsModal('bridge');
    else ctx.handlers.onOpenAiEngineModal?.();
  });

  const covPopover = ctx.centerSlot.querySelector<HTMLElement>('#hud-coverage-popover');
  const renderCovPopover = () => {
    if (!covPopover) return;
    const { session, coverage } = ctx.getCoverageState();
    covPopover.innerHTML = buildCoveragePopoverHtml(session, coverage);
    covPopover.querySelector('#btn-coverage-auto-repair')?.addEventListener('click', () => {
      covPopover.classList.remove('is-open');
      ctx.handlers.onAutoRepairCoverage();
    });
    covPopover.querySelector('#btn-coverage-open-audit')?.addEventListener('click', () => {
      covPopover.classList.remove('is-open');
      if (ctx.handlers.onOpenAudit) ctx.handlers.onOpenAudit();
      else ctx.handlers.onToggleLogs();
    });
  };
  ctx.coverageElement?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!covPopover) return;
    const opening = !covPopover.classList.contains('is-open');
    if (opening) renderCovPopover();
    covPopover.classList.toggle('is-open', opening);
  });
  document.addEventListener('click', (e) => {
    if (covPopover?.classList.contains('is-open') && !ctx.centerSlot.querySelector('.nav-coverage-wrap')?.contains(e.target as Node)) {
      covPopover.classList.remove('is-open');
    }
  });

  ctx.undoBtn?.addEventListener('click', () => ctx.handlers.onUndo());
  ctx.redoBtn?.addEventListener('click', () => ctx.handlers.onRedo());
  ctx.rightSlot.querySelector('#nav-btn-spectral')?.addEventListener('click', () => ctx.handlers.onToggleSpectral());
  ctx.rightSlot.querySelector('#nav-btn-bank')?.addEventListener('click', () => ctx.handlers.onToggleBank());
  ctx.rightSlot.querySelector('#nav-btn-batch')?.addEventListener('click', () => ctx.handlers.onOpenBatchModal?.());
  ctx.rightSlot.querySelector('#nav-btn-copilot')?.addEventListener('click', () => {
    if (ctx.handlers.onToggleCopilot) ctx.handlers.onToggleCopilot();
    else ctx.handlers.onToggleLogs();
  });

  const prefsBtn = ctx.rightSlot.querySelector<HTMLButtonElement>('#nav-btn-prefs');
  const prefsPopover = ctx.rightSlot.querySelector<HTMLElement>('#nav-prefs-popover');
  const closePrefs = () => {
    prefsPopover?.classList.remove('is-open');
    prefsBtn?.setAttribute('aria-expanded', 'false');
  };
  prefsBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = prefsPopover?.classList.toggle('is-open') ?? false;
    prefsBtn.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', (e) => {
    if (prefsPopover?.classList.contains('is-open') && !ctx.rightSlot.querySelector('.nav-prefs-wrap')?.contains(e.target as Node)) {
      closePrefs();
    }
  });

  ctx.rightSlot.querySelector('#nav-btn-logs')?.addEventListener('click', () => {
    closePrefs();
    ctx.handlers.onToggleLogs();
  });
  ctx.langBtn?.addEventListener('click', () => ctx.onToggleLocale());
  ctx.themeModeBtn?.addEventListener('click', () => ctx.handlers.onToggleThemeMode?.());
  ctx.rightSlot.querySelector('#nav-btn-theme')?.addEventListener('click', () => ctx.handlers.onToggleTheme());
  ctx.rightSlot.querySelector('#nav-btn-settings')?.addEventListener('click', () => {
    if (ctx.handlers.onOpenSettingsModal) ctx.handlers.onOpenSettingsModal('general');
    else ctx.handlers.onOpenAiEngineModal?.();
  });
}

export function refreshNavbarLocaleElements(
  container: HTMLElement,
  locale: AppLocale,
  themeMode: 'light' | 'dark'
): void {
  const es = locale === 'es';
  const modelLabel = container.querySelector('#hud-model-label');
  if (modelLabel) modelLabel.textContent = tApp('navbar.hudTargetModel');

  const setTitle = (sel: string, val: string) => {
    const el = container.querySelector<HTMLElement>(sel);
    if (el) el.title = val;
  };
  const setText = (sel: string, val: string) => {
    const el = container.querySelector<HTMLElement>(sel);
    if (el) el.textContent = val;
  };

  setTitle('#nav-btn-spectral', `${tApp('navbar.viewSpectral')} (Ctrl+E)`);
  setTitle('#nav-btn-bank', `${tApp('navbar.btnBankTitle')} (Ctrl+B)`);
  setTitle('#nav-btn-batch', `${tApp('navbar.btnBatchTitle')} (Ctrl+Shift+B)`);
  setTitle('#nav-btn-copilot', `${es ? 'Asistente Copiloto' : 'Copilot Assistant'} (F1)`);
  setTitle('#nav-btn-prefs', es ? 'Apariencia, Idioma y Logs' : 'Appearance, Language & Logs');
  setText('#nav-lbl-theme', es ? 'Cambiar Skin' : 'Next Skin');
  setText('#nav-lbl-logs', es ? 'Registro / Logs (Ctrl+L)' : 'Validation Logs (Ctrl+L)');
  setText('#nav-lbl-theme-mode', themeMode === 'light' ? (es ? 'Modo Oscuro' : 'Dark Mode') : (es ? 'Modo Claro' : 'Light Mode'));
  setTitle('#nav-btn-logs', `${tApp('navbar.btnTelemetryTitle')} (Ctrl+L)`);
  setTitle('#nav-btn-theme', tApp('navbar.btnThemeTitle'));
  setTitle('#nav-btn-settings', `${tApp('navbar.btnSettingsTitle')} (Ctrl+,)`);
}

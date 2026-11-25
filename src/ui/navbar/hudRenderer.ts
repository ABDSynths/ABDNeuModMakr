import type { HistoryState, Session } from '../../core/types';
import { tApp, type AppLocale } from '../../core/i18n';
import { ICONS } from '../icons';

export function buildRightSlotHtml(
  locale: AppLocale,
  themeMode: 'light' | 'dark',
  langButtonTitle: string
): string {
  const es = locale === 'es';
  const modeTitle = themeMode === 'light'
    ? (es ? 'Cambiar a Modo Oscuro' : 'Switch to Dark Mode')
    : (es ? 'Cambiar a Modo Claro' : 'Switch to Light Mode');
  const modeLabel = themeMode === 'light'
    ? (es ? 'Modo Oscuro' : 'Dark Mode')
    : (es ? 'Modo Claro' : 'Light Mode');
  return `
    <button type="button" class="btn btn-hud-icon" id="nav-btn-undo" title="${es ? 'Nada que deshacer (Ctrl+Z)' : 'Nothing to Undo (Ctrl+Z)'}" disabled>${ICONS.undo}</button>
    <button type="button" class="btn btn-hud-icon" id="nav-btn-redo" title="${es ? 'Nada que rehacer (Ctrl+Y)' : 'Nothing to Redo (Ctrl+Y)'}" disabled>${ICONS.redo}</button>
    <button type="button" class="btn btn-hud-icon" id="nav-btn-spectral" title="${es ? 'Inspector Espectral y Resíntesis A/B (Ctrl+E)' : 'Toggle Spectral &amp; A/B Resynthesis Inspector (Ctrl+E)'}">${ICONS.wave}</button>
    <button type="button" class="btn btn-hud-icon" id="nav-btn-bank" data-ai-target="nav-bank-btn" title="${es ? 'Explorador de Banco NeuronDB (Ctrl+B)' : 'NeuronDB Bank Browser (Ctrl+B)'}">${ICONS.database}</button>
    <button type="button" class="btn btn-hud-icon" id="nav-btn-batch" data-ai-target="nav-batch-processor" title="${es ? 'Procesador por Lotes y Cola Multi-Modelo (Ctrl+Shift+B)' : 'Batch Processor &amp; Multi-Model Queue (Ctrl+Shift+B)'}">${ICONS.layers}</button>
    <button type="button" class="btn btn-hud-icon" id="nav-btn-copilot" data-ai-target="nav-copilot-toggle" title="${es ? 'Asistente Copilot (F1)' : 'Copilot Assistant (F1)'}">${ICONS.sparkle || ICONS.ai}</button>
    <div class="nav-prefs-wrap">
      <button type="button" class="btn btn-hud-icon" id="nav-btn-prefs" title="${es ? 'Apariencia, Idioma y Logs' : 'Appearance, Language &amp; Logs'}" aria-haspopup="true" aria-expanded="false">${ICONS.palette}</button>
      <div class="nav-prefs-popover" id="nav-prefs-popover" role="menu">
        <button type="button" class="nav-prefs-item btn-lang-toggle" id="nav-btn-lang" role="menuitem" title="${langButtonTitle}" aria-label="${langButtonTitle}"><span class="lang-flag-icon">${es ? ICONS.flagEs : ICONS.flagEn}</span><span id="nav-lbl-lang">${es ? 'Idioma: Español' : 'Language: English'}</span></button>
        <button type="button" class="nav-prefs-item btn-theme-mode-toggle" id="nav-btn-theme-mode" role="menuitem" title="${modeTitle}"><span class="theme-mode-icon">${themeMode === 'light' ? ICONS.moon : ICONS.sun}</span><span id="nav-lbl-theme-mode">${modeLabel}</span></button>
        <button type="button" class="nav-prefs-item btn-theme-toggle" id="nav-btn-theme" role="menuitem" title="${es ? 'Siguiente skin de sintetizador' : 'Next synthesizer skin'}"><span class="theme-icon">${ICONS.palette}</span><span id="nav-lbl-theme">${es ? 'Cambiar Skin' : 'Next Skin'}</span></button>
        <button type="button" class="nav-prefs-item" id="nav-btn-logs" role="menuitem" title="${es ? 'Registro de Validación (Ctrl+L)' : 'Validation Log Drawer (Ctrl+L)'}"><span>${ICONS.terminal}</span><span id="nav-lbl-logs">${es ? 'Registro / Logs (Ctrl+L)' : 'Validation Logs (Ctrl+L)'}</span></button>
      </div>
    </div>
    <button type="button" class="btn btn-hud-icon btn-settings-toggle" id="nav-btn-settings" title="${es ? 'Ajustes Generales y Configuración IA (Ctrl+,)' : 'General Settings &amp; AI Configuration (Ctrl+,)'}"><span class="settings-icon">${ICONS.settings}</span><span class="nav-health-dot is-hidden" id="nav-settings-dot"></span></button>`;
}

export function renderHudSessionState(
  statusEl: HTMLElement | null,
  coverageEl: HTMLElement | null,
  session: Session,
  coverageErrors: string[],
  locale: AppLocale
): void {
  const workingMode = session.processConfig.workingMode ?? 'classic';
  if (statusEl) {
    const slot = String(session.processConfig.modelNumber).padStart(3, '0');
    const isExt = workingMode === 'extended';
    const name = isExt ? (session.processConfig.expandedName || session.processConfig.modelName) : session.processConfig.modelName;
    const es = locale === 'es';
    const chars = isExt ? `${name.length} ${es ? 'car. (Extendido)' : 'chars (Extended)'}` : `${name.length}/11 ${es ? 'car.' : 'chars'}`;
    statusEl.textContent = `#${slot} \u2022 ${name}${session.dirty ? ' *' : ''} \u2022 ${chars}`;
  }
  if (coverageEl) {
    const isOk = coverageErrors.length === 0;
    const hasAny = session.zones.some((z) => Boolean(z.sampleLow || z.sampleHigh));
    coverageEl.className = `hud-pill hud-coverage-pill ${!hasAny && session.zones.length <= 1 ? 'is-neutral' : isOk ? 'is-valid' : 'is-error'}`;
    coverageEl.title = !hasAny && session.zones.length <= 1 ? tApp('navbar.hudMidiTooltipOk') : isOk ? tApp('navbar.hudMidiTooltipOk') : tApp('navbar.hudMidiTooltipErr');
    coverageEl.innerHTML = `<span class="hud-icon">${!hasAny && session.zones.length <= 1 ? ICONS.piano : isOk ? ICONS.check : ICONS.alert}</span><span class="hud-coverage-text">${!hasAny && session.zones.length <= 1 ? tApp('navbar.hudMidiReady') : isOk ? tApp('navbar.hudMidiOk') : `${coverageErrors.length} ${tApp('navbar.hudMidiGaps')}`}</span>`;
  }
}

export function renderHudHistoryButtons(
  undoBtn: HTMLButtonElement | null,
  redoBtn: HTMLButtonElement | null,
  history: HistoryState,
  locale: AppLocale
): void {
  const es = locale === 'es';
  if (undoBtn) {
    undoBtn.disabled = !history.canUndo;
    undoBtn.title = history.canUndo ? `${tApp('navbar.editUndo')}: ${history.undoLabel} (Ctrl+Z)` : es ? 'Nada que deshacer (Ctrl+Z)' : 'Nothing to Undo (Ctrl+Z)';
  }
  if (redoBtn) {
    redoBtn.disabled = !history.canRedo;
    redoBtn.title = history.canRedo ? `${tApp('navbar.editRedo')}: ${history.redoLabel} (Ctrl+Y)` : es ? 'Nada que rehacer (Ctrl+Y)' : 'Nothing to Redo (Ctrl+Y)';
  }
}

export function getLangButtonTitle(locale: AppLocale): string {
  return locale === 'es' ? 'Idioma: Español (clic para cambiar a English)' : 'Language: English (click to switch to Español)';
}

export function renderLangButtonDom(btn: HTMLButtonElement | null, locale: AppLocale): void {
  if (!btn) return;
  const es = locale === 'es';
  const title = getLangButtonTitle(locale);
  btn.title = title;
  btn.setAttribute('aria-label', title);
  const flagEl = btn.querySelector('.lang-flag-icon');
  if (flagEl) flagEl.innerHTML = es ? ICONS.flagEs : ICONS.flagEn;
  const lblEl = btn.querySelector('#nav-lbl-lang');
  if (lblEl) lblEl.textContent = es ? 'Idioma: Español' : 'Language: English';
}

export function renderThemeModeButtonDom(
  btn: HTMLButtonElement | null,
  mode: 'light' | 'dark',
  locale: AppLocale
): void {
  if (!btn) return;
  const isLight = mode === 'light';
  const es = locale === 'es';
  btn.title = isLight ? (es ? 'Cambiar a Modo Oscuro' : 'Switch to Dark Mode') : (es ? 'Cambiar a Modo Claro' : 'Switch to Light Mode');
  const iconEl = btn.querySelector('.theme-mode-icon');
  if (iconEl) iconEl.innerHTML = isLight ? ICONS.moon : ICONS.sun;
  const lblEl = btn.querySelector('#nav-lbl-theme-mode');
  if (lblEl) lblEl.textContent = isLight ? (es ? 'Modo Oscuro' : 'Dark Mode') : (es ? 'Modo Claro' : 'Light Mode');
}

export function renderConfigHealthBadgeDom(
  container: HTMLElement,
  hasMissingMandatory: boolean,
  hasMissingOptional: boolean
): void {
  const dot = container.querySelector<HTMLElement>('#nav-settings-dot');
  const btn = container.querySelector<HTMLElement>('#nav-btn-settings');
  if (!dot) return;
  dot.className = hasMissingMandatory ? 'nav-health-dot dot-err' : hasMissingOptional ? 'nav-health-dot dot-warn' : 'nav-health-dot is-hidden';
  dot.title = hasMissingMandatory ? 'Configuration Alert: Mandatory settings required' : hasMissingOptional ? 'Configuration Recommendation: Optional AI accelerators available' : '';
  btn?.setAttribute('title', hasMissingMandatory ? 'Configuration Alert: Mandatory settings required. Click to check.' : hasMissingOptional ? 'General Settings & AI Configuration (Optional features pending). Click to check.' : 'General Settings & AI Configuration (Ctrl+,)');
}

export const NAVBAR_ABOUT_DIALOG = {
  appName: 'NEURON MODELmaker',
  subtitle: 'Hartmann Spectral Reconstructor & Dual-Target Model Generator',
  version: '1.2.0',
  buildInfo: 'NASAnalysis.dll 1:1 WebAudio DSP + Dual-Target (.model/.sound + .nmmodel). Format research credits: ConvertWithMoss by Juergen Mossgraber (LGPL-3.0, mossgrabers.de) used as a format specification reference for Akai MPC, Kontakt/NCW, Ableton .adv, Logic .exs, TAL-Sampler, TX16Wx, Korg KMP/KSF, DLS, Bitwig .multisample, Decent Sampler, SF2 and SFZ; independent clean-room TypeScript implementation in @abdsynths/shared/formats/sampler.',
  author: 'ABDSynths',
  copyright: '© 2026 ABDSynths',
};

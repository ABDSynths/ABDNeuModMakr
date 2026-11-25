// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Theme Preferences & DOM Attribute Controller
// ─────────────────────────────────────────────────────────

import { safeStorageGet, safeStorageSet } from '../../core/storage/safeStorage';

export const THEME_FAMILIES = [
  'neuron',
  'virus-snow',
  'audiolab',
  'ms2000',
  'advanced',
  'cz101',
] as const;

export type ThemeFamily = (typeof THEME_FAMILIES)[number];
export type ThemeMode = 'light' | 'dark';

export const LEGACY_THEMES: readonly string[] = [
  'neuron-light',
  'neuron-dark',
  'virus-snow',
  'virus-snow-dark',
  'audiolab',
  'audiolab-light',
  'ms2000',
  'advanced',
  'cz101',
];

export interface ThemeAppliedState {
  theme: string;
  family: ThemeFamily;
  mode: ThemeMode;
}

export type ThemeAppliedListener = (state: ThemeAppliedState) => void;

export class ThemeController {
  public readonly themes = LEGACY_THEMES;
  public currentThemeIndex = 0;

  private currentFamilyIndex = 0;
  private currentThemeMode: ThemeMode = 'light';
  private onApplied: ThemeAppliedListener | undefined;

  public setOnApplied(listener: ThemeAppliedListener): void {
    this.onApplied = listener;
  }

  public loadPreferences(): void {
    const savedFamily = safeStorageGet('nmm_theme_family');
    if (savedFamily) {
      const idx = (THEME_FAMILIES as readonly string[]).indexOf(savedFamily);
      if (idx >= 0) this.currentFamilyIndex = idx;
    }
    const savedMode = safeStorageGet('nmm_theme_mode');
    if (savedMode === 'light' || savedMode === 'dark') {
      this.currentThemeMode = savedMode;
    }
  }

  public savePreferences(): void {
    safeStorageSet('nmm_theme_family', THEME_FAMILIES[this.currentFamilyIndex]);
    safeStorageSet('nmm_theme_mode', this.currentThemeMode);
  }

  public getCurrentFamily(): ThemeFamily {
    return THEME_FAMILIES[this.currentFamilyIndex];
  }

  public getCurrentMode(): ThemeMode {
    return this.currentThemeMode;
  }

  public resolveActiveTheme(): string {
    const family = THEME_FAMILIES[this.currentFamilyIndex];
    if (family === 'neuron') return this.currentThemeMode === 'light' ? 'neuron-light' : 'neuron-dark';
    if (family === 'virus-snow') return this.currentThemeMode === 'light' ? 'virus-snow' : 'virus-snow-dark';
    if (family === 'audiolab') return this.currentThemeMode === 'light' ? 'audiolab-light' : 'audiolab';
    if (family === 'ms2000') return this.currentThemeMode === 'light' ? 'ms2000-light' : 'ms2000';
    if (family === 'advanced') return this.currentThemeMode === 'light' ? 'advanced-light' : 'advanced';
    if (family === 'cz101') return this.currentThemeMode === 'light' ? 'cz101-light' : 'cz101';
    return 'neuron-light';
  }

  public setFamily(family: string): void {
    const idx = (THEME_FAMILIES as readonly string[]).indexOf(family);
    if (idx >= 0) {
      this.currentFamilyIndex = idx;
      this.apply();
    }
  }

  public setMode(mode: ThemeMode): void {
    this.currentThemeMode = mode;
    this.apply();
  }

  public toggleMode(): void {
    this.currentThemeMode = this.currentThemeMode === 'light' ? 'dark' : 'light';
    this.apply();
  }

  public cycleFamily(): void {
    this.currentFamilyIndex = (this.currentFamilyIndex + 1) % THEME_FAMILIES.length;
    this.apply();
  }

  public syncMetaThemeColor(): void {
    if (typeof document === 'undefined' || typeof getComputedStyle === 'undefined') return;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) return;
    const bgColor = getComputedStyle(document.documentElement)
      .getPropertyValue('--color-bg-base')
      .trim();
    if (bgColor) meta.content = bgColor;
  }

  public applyInitialDomTheme(): void {
    this.loadPreferences();
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', this.resolveActiveTheme());
    }
    this.syncMetaThemeColor();
  }

  public apply(listener?: ThemeAppliedListener): void {
    this.savePreferences();
    const state: ThemeAppliedState = {
      theme: this.resolveActiveTheme(),
      family: THEME_FAMILIES[this.currentFamilyIndex],
      mode: this.currentThemeMode,
    };
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', state.theme);
    }
    this.syncMetaThemeColor();
    const cb = listener ?? this.onApplied;
    cb?.(state);
  }
}

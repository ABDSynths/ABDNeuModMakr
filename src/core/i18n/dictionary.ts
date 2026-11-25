// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — i18n: diccionario de la aplicación (EN + ES)
//
// Cada dominio vive en `locales/` con sus dos idiomas juntos, así que añadir
// o revisar una cadena obliga a tocar EN y ES en el mismo fichero.
// ─────────────────────────────────────────────────────────

import { BANK_DRAWER_EN, BANK_DRAWER_ES } from './locales/bankDrawer.ts';
import { NAVBAR_EN, NAVBAR_ES } from './locales/navbar.ts';
import { PROCESS_PANEL_EN, PROCESS_PANEL_ES } from './locales/processPanel.ts';
import {
  KEYBOARD_STRIP_EN,
  KEYBOARD_STRIP_ES,
  ZONE_RIBBON_EN,
  ZONE_RIBBON_ES,
} from './locales/ribbonKeyboard.ts';
import { SPECTRAL_VIEW_EN, SPECTRAL_VIEW_ES } from './locales/spectralView.ts';
import { TELEMETRY_DRAWER_EN, TELEMETRY_DRAWER_ES } from './locales/telemetryDrawer.ts';
import {
  AI_STATUS_EN,
  AI_STATUS_ES,
  MUSICIAN_TERMS_EN,
  MUSICIAN_TERMS_ES,
  SETTINGS_EN,
  SETTINGS_ES,
} from './locales/terms.ts';
import { ZONE_INSPECTOR_EN, ZONE_INSPECTOR_ES } from './locales/zoneInspector.ts';
import type { AppLocale, LocaleDict } from './types.ts';

/** Secciones de la app en el orden histórico del diccionario monolítico. */
export const NEUMODMAKR_LOCALES: Record<AppLocale, LocaleDict> = {
  en: {
    musicianTerms: MUSICIAN_TERMS_EN,
    settings: SETTINGS_EN,
    aiStatus: AI_STATUS_EN,
    navbar: NAVBAR_EN,
    processPanel: PROCESS_PANEL_EN,
    zoneRibbon: ZONE_RIBBON_EN,
    keyboardStrip: KEYBOARD_STRIP_EN,
    zoneInspector: ZONE_INSPECTOR_EN,
    spectralView: SPECTRAL_VIEW_EN,
    bankDrawer: BANK_DRAWER_EN,
    telemetryDrawer: TELEMETRY_DRAWER_EN,
  },
  es: {
    musicianTerms: MUSICIAN_TERMS_ES,
    settings: SETTINGS_ES,
    aiStatus: AI_STATUS_ES,
    navbar: NAVBAR_ES,
    processPanel: PROCESS_PANEL_ES,
    zoneRibbon: ZONE_RIBBON_ES,
    keyboardStrip: KEYBOARD_STRIP_ES,
    zoneInspector: ZONE_INSPECTOR_ES,
    spectralView: SPECTRAL_VIEW_ES,
    bankDrawer: BANK_DRAWER_ES,
    telemetryDrawer: TELEMETRY_DRAWER_ES,
  },
};

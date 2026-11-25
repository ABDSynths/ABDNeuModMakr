// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Internationalization (i18n) Runtime Bridge (Fase 36)
//
// Barrel (Oleada 2G): tipos en `./i18n/types.ts`, claves de persistencia en
// `./i18n/storage.ts`, diccionario en `./i18n/dictionary.ts` + `./i18n/locales/`
// e instancia reactiva en `./i18n/runtime.ts`. Mismos exports públicos.
// ─────────────────────────────────────────────────────────

export type { AppLocale } from './i18n/types.ts';
export { LEGACY_STORAGE_KEYS_LOCALE, STORAGE_KEY_LOCALE } from './i18n/storage.ts';
export {
  appI18n,
  getAppLocale,
  isEs,
  onAppLocaleChange,
  setAppLocale,
  tApp,
} from './i18n/runtime.ts';

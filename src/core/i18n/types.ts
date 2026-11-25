// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — i18n: tipos base
// ─────────────────────────────────────────────────────────

/** Idiomas soportados por la interfaz (ES es el idioma por defecto). */
export type AppLocale = 'en' | 'es';

/**
 * Diccionario anidado: cada hoja es una cadena traducible que puede contener
 * placeholders `{name}` resueltos por `tApp(path, params)`.
 */
export interface LocaleDict {
  [key: string]: string | LocaleDict;
}

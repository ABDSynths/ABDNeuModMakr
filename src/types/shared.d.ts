// ─────────────────────────────────────────────────────────
// Ambient declarations for @abdsynths/shared CSS exports.
// Component and utility types now live directly inside
// @abdsynths/shared (Components/index.d.ts & Utils/index.d.ts).
// ─────────────────────────────────────────────────────────

declare module '@abdsynths/shared/styles' {
  const styles: unknown;
  export default styles;
}

// El vendor sirve Components/icons.js por subpath pero no publica su .d.ts
// (el barril tipa FLAG_ICONS desde Components/uiUtilities.d.ts).
declare module '@abdsynths/shared/components/icons.js' {
  export const FLAG_ICONS: typeof import('@abdsynths/shared/components').FLAG_ICONS;
}

// Mismo caso para el foco de overlays: el vendor sirve el módulo por subpath
// y los tipos viven en Components/uiUtilities.d.ts (detrás del barril).
declare module '@abdsynths/shared/components/overlayFocus.js' {
  export const createOverlayFocus: typeof import('@abdsynths/shared/components').createOverlayFocus;
  export const focusableWithin: typeof import('@abdsynths/shared/components').focusableWithin;
}

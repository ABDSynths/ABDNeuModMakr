// ─────────────────────────────────────────────────────────
// Recorder render — barrel (Oleada 2N)
//
// La implementación vive en `./render/`; este fichero conserva los exports que
// `AudioRecorderModal` importaba de `./recorder/renderOps.ts`.
// ─────────────────────────────────────────────────────────

export { render } from './render/shell.ts';
export { renderTransport, setBusy, syncTransportState } from './render/transport.ts';
export { renderFooterActions } from './render/footerActions.ts';
export { renderTakeInspector } from './render/inspector.ts';
export { renderTakes } from './render/takes.ts';

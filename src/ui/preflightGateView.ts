// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Common Preflight Gate & Musician Terms (Fase 35.3)
//
// Single visual component and pure view-model adapters unifying the three
// preflight gates (Import, Batch, Export) into one canonical layout:
//   - Status banner (`.preflight-status.is-{ok|warn|error}`)
//   - "Qué voy a cambiar" list (`.preflight-issues` > `.issue-card`)
//   - Unified footer action labels: `[Ajustar]` + `[Continuar]`
//
// Also exports the canonical musician-first terminology with the technical
// term as subtitle/parenthetical required by Fase 35.3.
//
// Fachada: las piezas viven en ./preflightGate/ (oleada 2V) y esta entrada
// fija la API pública, que sigue siendo la misma.
// ─────────────────────────────────────────────────────────

export * from './preflightGate/index.ts';

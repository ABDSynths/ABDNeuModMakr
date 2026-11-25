// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Domain types (barrel · Oleada 2F)
//
// Cada dominio vive en `src/core/types/<dominio>.ts`. Este fichero solo
// re-exporta, de modo que los `import type { ... } from '../core/types.ts'`
// existentes siguen funcionando sin cambios.
//
// Propiedad: los tipos nuevos nacen en el módulo de su dominio, no aquí.
// ─────────────────────────────────────────────────────────

export * from './types/primitives.ts';
export * from './types/shared.ts';
export * from './types/masterWave.ts';
export * from './types/aiAssistance.ts';
export * from './types/surface.ts';
export * from './types/processConfig.ts';
export * from './types/analysis.ts';
export * from './types/inspection.ts';
export * from './types/capsule.ts';
export * from './types/session.ts';
export * from './types/events.ts';

// ─────────────────────────────────────────────────────────
// Zone edit ops — Insert/Delete y onAddZone/onRemoveZone
//
// Las ramas `extended`/`classic` del teclado y de la navbar comparten
// `zoneEditOps` (mutar el core, adoptar la sesión, mover la selección,
// anunciar y refrescar). Esta suite fija el cableado y los textos de log
// exactos de cada ruta para que la deduplicación no se deshaga sin aviso.
// Los casos viven en `tests/suites/zoneEdit/` (entrada por debajo de 200 L).
// ─────────────────────────────────────────────────────────

import { runNavbarCases } from './suites/zoneEdit/navbar.ts';
import { runRealCoreCases } from './suites/zoneEdit/realCore.ts';
import { runShortcutCases } from './suites/zoneEdit/shortcuts.ts';

async function run(): Promise<void> {
  console.log('=== ZONE EDIT OPS: Insert/Delete + onAddZone/onRemoveZone ===');
  await runShortcutCases();
  await runNavbarCases();
  await runRealCoreCases();
  console.log('=== ALL ZONE EDIT OPS CHECKS PASSED ===');
}

run().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});

// ── Phase 3 suite / part03 — exportación y restauración de sesión ──

import type { WebAudioPipeline } from '../../../src/core/WebAudioPipeline.ts';
import { assert } from './kit.ts';

export async function runPart03(core: WebAudioPipeline): Promise<void> {
  // 4. Test Session JSON Export & Restore
  console.log('4. Testing `.nmsession.json` export & restore...');
  const exportedJson = core.exportSessionJson();
  assert(exportedJson.includes('NEURONMM_SESSION'), 'Session JSON must include NEURONMM_SESSION magic');

  await core.newSession('BlankSession');
  const restored = await core.loadSessionFromJson(exportedJson);
  assert(restored.name === 'ImportByNameTest', `Expected restored session name 'ImportByNameTest', got '${restored.name}'`);
  assert(restored.zones[0].rootKey === 64 && restored.zones[0].detune === -12, 'Restored zone metadata mismatch');
  console.log('   -> Session JSON round-trip verified.');
}

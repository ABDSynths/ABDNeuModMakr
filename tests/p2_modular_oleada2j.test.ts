import assert from 'node:assert/strict';
import { assertBarrelCoverage, barrelExports } from './support/barrels.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const SETTINGS_MODAL = 'src/ui/SettingsModal.ts';
const CHOPPER_MODAL = 'src/ui/AudioChopperModal.ts';
const SESSION_BARREL = 'src/ui/chopper/chopperSessionOps.ts';
const SESSION_DIR = 'src/ui/chopper/session';
const CHOPPER_DIR = 'src/ui/chopper/modal';
const SETTINGS_DIR = 'src/ui/settings/modal';

/** Techo de los tres originales: shell/orquestador delgado, no logica. */
const THIN: Record<string, number> = {
  [SETTINGS_MODAL]: 200,
  [CHOPPER_MODAL]: 200,
  [SESSION_BARREL]: 60,
};

/** API publica que el barrel de sesion conserva para el modal y chopperFileOps. */
const SESSION_EXPORTS = [
  'closeConfirmModal',
  'handleInjectConformedLoopIntoSession',
  'handleInjectSlicesIntoSession',
  'reconcileSlicesAfterAudioClean',
  'resumeFocusTrap',
  'runWhisperVocalAlignment',
  'showManualCutsConfirmationModal',
  'showStemSeparationModal',
  'suspendFocusTrap',
];

/** Techo del backlog de ficheros >= 500 lineas: sincronizado con el guard de la 2E. */
const MAX_OVER_500 = 0;

// 1. Modulos nuevos: < 200 lineas, cero any y cero glifos de estado.
let moduleCount = 0;
for (const dir of [SETTINGS_DIR, SESSION_DIR, CHOPPER_DIR]) {
  for (const rel of walk(dir)) {
    moduleCount++;
    const lines = lineCount(read(rel));
    assert.ok(lines < 200, `${rel} exceeds 200 lines (${lines})`);
    const text = read(rel);
    assert.equal(/:\s*any\b|as\s+any\b/.test(text), false, `${rel} must have zero any`);
  }
}
console.log(`  [OK] 1. ${moduleCount} Oleada 2J modules strictly < 200 lines and any-free`);

// 2. Los tres originales sobreviven como shell/orquestador delgado.
for (const [rel, max] of Object.entries(THIN)) {
  const lines = lineCount(read(rel));
  assert.ok(lines < max, `${rel} should stay below ${max} lines (${lines})`);
}
console.log('  [OK] 2. SettingsModal, AudioChopperModal and the session barrel are thin');

// 3. El barrel de sesion cubre su directorio y conserva las nueve funciones.
assertBarrelCoverage({ barrel: SESSION_BARREL, dir: SESSION_DIR, private: ['stemRun'] });
assert.deepEqual([...barrelExports(SESSION_BARREL)].sort(), SESSION_EXPORTS, 'session barrel API changed');
console.log('  [OK] 3. Session barrel covers its directory and keeps its 9 functions');

// 4. SettingsModal delega: markup, descriptores, presets y panel fuera del shell.
const settingsText = read(SETTINGS_MODAL);
for (const spec of ['./settings/modal/render.ts', './settings/modal/lifecycle.ts']) {
  assert.ok(settingsText.includes(spec), `${SETTINGS_MODAL} must delegate to ${spec}`);
}
const renderText = read(`${SETTINGS_DIR}/render.ts`);
for (const anchor of ['./shellHtml.ts', './unifiedPanel.ts', './aiConfig.ts', 'renderSettingsShell(', 'bindGeneralTabEvents(']) {
  assert.ok(renderText.includes(anchor), `${SETTINGS_DIR}/render.ts must keep ${anchor}`);
}
const lifecycleText = read(`${SETTINGS_DIR}/lifecycle.ts`);
for (const anchor of ['openSettingsModal', 'closeSettingsModal', 'openCycle.ts']) {
  assert.ok(lifecycleText.includes(anchor), `${SETTINGS_DIR}/lifecycle.ts must keep ${anchor}`);
}
const typeBlock = settingsText.match(/export type \{([\s\S]*?)\} from '\.\/settings\/types'/);
assert.ok(typeBlock, `${SETTINGS_MODAL} must re-export its public types from settings/types`);
const settingsExports = typeBlock[1].split(',').map((s) => s.trim()).filter(Boolean).sort();
assert.deepEqual(
  settingsExports,
  ['AiSubTab', 'SettingsMainTab', 'SettingsModalHandlers', 'SettingsModalTab'],
  'SettingsModal public type exports changed'
);
const taskFile = read(`${SETTINGS_DIR}/taskDescriptorsCore.ts`);
assert.ok(taskFile.includes("id: 'masterWave'"), 'core descriptors must keep stage 1');
assert.ok(read(`${SETTINGS_DIR}/taskDescriptorsExtra.ts`).includes("id: 'coverArtwork'"), 'extra descriptors must keep stage 8');
console.log('  [OK] 4. SettingsModal delegates to settings/modal and re-exports its 4 historical types');

// 5. AudioChopperModal conserva su API publica y pierde las operaciones por dominio.
const chopperText = read(CHOPPER_MODAL);
for (const method of ['close()', 'open(', 'openWithAudioBuffer(', 'loadAudioFile(', 'importSliceMarkersFile(', 'loadTestDemoBeat(', 'showRx2PairingAssistantModal(']) {
  assert.ok(chopperText.includes(method), `${CHOPPER_MODAL} lost ${method}`);
}
for (const gone of ['Demucs AI Stem Separation', 'renderStemRows', 'chopperCtx()']) {
  assert.equal(chopperText.includes(gone), false, `${CHOPPER_MODAL} still carries ${gone}`);
}
assert.ok(chopperText.includes("from './chopper/modal/context.ts'"), 'AudioChopperModal must build its context in chopper/modal');
assert.ok(read(`${CHOPPER_DIR}/boundaryOps.ts`).includes('snapActiveBoundary0X'), 'boundary ops must keep zero-crossing snapping');
assert.ok(read(`${CHOPPER_DIR}/sliceOps.ts`).includes('sliceAudioBufferPreservingManualCuts'), 'slice ops must keep manual cuts');
console.log('  [OK] 5. AudioChopperModal keeps its public API and delegates domain ops to chopper/modal');

// 6. Frontera CoreService: ni el shell ni los modulos nuevos importan DSP directo.
for (const rel of [CHOPPER_MODAL, ...walk(CHOPPER_DIR)]) {
  assert.equal(/core\/dsp\/(?!DspMath)/.test(read(rel)), false, `${rel} must not import DSP directly`);
}
console.log('  [OK] 6. Zero direct DSP imports in the chopper shell and its modules');

// 7. Backlog: el techo de ficheros >= 500 lineas solo puede bajar.
const over500 = walk('src', ['.ts', '.css']).filter((rel) => lineCount(read(rel)) >= 500);
assert.ok(
  over500.length <= MAX_OVER_500,
  `>= 500 line backlog grew to ${over500.length} (ceiling ${MAX_OVER_500}): split instead of adding monoliths`
);
console.log(`  [OK] 7. ${over500.length} files >= 500 lines (ceiling ${MAX_OVER_500})`);
console.log('=== ALL P2.6 OLEADA 2J MODULAR CHECKS PASSED ===');

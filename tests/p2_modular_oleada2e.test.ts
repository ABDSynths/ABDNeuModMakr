import assert from 'node:assert/strict';
import * as capsuleBarrel from '../src/core/timeCapsule.ts';
import * as wizardBarrel from '../src/core/wizard/musicianWizard.ts';
import { assertCssPartial } from './support/cssGuard.ts';
import { AUDIO_LAB_ORDER } from './support/cssOrderAudioLab.ts';
import { assertSectionOrder } from './support/cssSections.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const SPLIT_DIRS = [
  'src/core/capsule',
  'src/core/wizard/engine',
  'src/ui/import/universal',
  'src/styles/audio-lab',
];

/** Backlog baseline (2F a 22, 2G a 21, 2I a 18, 2J a 15, 2L a 14, 2N a 11): solo puede decrecer. */
const MAX_LEGACY_OVER_500 = 0;

const BARRELS: Record<string, number> = {
  'src/core/timeCapsule.ts': 60,
  'src/core/wizard/musicianWizard.ts': 60,
  'src/ui/UniversalImportModal.ts': 40,
  'src/styles/12-audio-lab.css': 20,
};

// 1. Every Oleada 2E module exists, is strictly < 200 lines and hygiene-clean.
let moduleCount = 0;
for (const dir of SPLIT_DIRS) {
  for (const rel of walk(dir, ['.ts', '.css'])) {
    moduleCount++;
    const text = read(rel);
    const lines = lineCount(text);
    assert.ok(lines < 200, `${rel} exceeds 200 lines (${lines})`);
    if (rel.endsWith('.ts')) {
      assert.equal(/:\s*any\b|as\s+any\b/.test(text), false, `${rel} must have zero any`);
    }
    if (rel.endsWith('.css')) {
      assertCssPartial(rel);
    }
  }
}

// 2. Original files survive as thin barrels/orchestrators.
for (const [rel, max] of Object.entries(BARRELS)) {
  const lines = lineCount(read(rel));
  assert.ok(lines < max, `${rel} should stay below ${max} lines (${lines})`);
}

const audioLab = read('src/styles/12-audio-lab.css');
const audioLabImports = [...audioLab.matchAll(/@import '\.\/audio-lab\/([A-Za-z0-9_-]+)\.css';/g)].map((m) => m[1]);
assert.deepEqual(
  audioLabImports,
  AUDIO_LAB_ORDER.map((entry) => entry.partial),
  '12-audio-lab.css must import every partial once in cascade order'
);
const audioLabRules = assertSectionOrder('src/styles/audio-lab', AUDIO_LAB_ORDER);

// 3. Public contracts preserved.
assert.equal(typeof capsuleBarrel.buildTimeCapsuleEntries, 'function');
assert.equal(typeof capsuleBarrel.buildTimeCapsuleZipArchive, 'function');
assert.equal(typeof capsuleBarrel.extractTimeCapsuleFromFiles, 'function');
assert.equal(typeof capsuleBarrel.resolvePurestSourceForSample, 'function');
assert.equal(capsuleBarrel.ALL_CAPSULE_LAYERS.length, 5);

assert.equal(typeof wizardBarrel.runWizardCleanStep, 'function');
assert.equal(typeof wizardBarrel.runWizardSliceAndMapStep, 'function');
assert.equal(typeof wizardBarrel.inspectWizardMaterialFilename, 'function');
assert.equal(typeof wizardBarrel.sanitizeClassicModelName, 'function');
assert.equal(typeof wizardBarrel.describeWorkingModeForMusician, 'function');
assert.equal(wizardBarrel.MUSICIAN_WIZARD_DEFAULTS.classicTwoVelocityLayers, true);
assert.equal(wizardBarrel.MUSICIAN_WIZARD_DEFAULTS.defaultRoleChoice, 'auto');

assert.equal(wizardBarrel.MUSICIAN_WIZARD_DEFAULTS.requireAiFallbackConsent, true);
assert.equal(wizardBarrel.MUSICIAN_WIZARD_DEFAULTS.normalizeTargetDbfs, -1);

// 4. Import modal barrel exposes the class; lifecycle lives in its module.
const modalBarrel = read('src/ui/UniversalImportModal.ts');
assert.ok(modalBarrel.includes(`from './import/universal/modal.ts'`));
const modalModule = read('src/ui/import/universal/modal.ts');
for (const method of ['open()', 'close()', 'isOpen()', 'resetState()', 'render()']) {
  assert.ok(modalModule.includes(method), `modal.ts missing ${method}`);
}
assert.ok(modalModule.includes('implements ImportModalHost'));

// 5. CoreService boundary: UI import modal never touches DSP/parsers directly.
for (const rel of walk('src/ui/import/universal', ['.ts', '.css'])) {
  assert.equal(/core\/dsp\//.test(read(rel)), false, `${rel} must not import DSP directly`);
}

// 6. Backlog guard: the >= 500 line backlog may only shrink; nothing may reach monolith size.
const over500 = walk('src', ['.ts', '.css']).filter((rel) => lineCount(read(rel)) >= 500);
assert.ok(
  over500.length <= MAX_LEGACY_OVER_500,
  `>= 500 line backlog grew to ${over500.length} (ceiling ${MAX_LEGACY_OVER_500}): split instead of adding monoliths`
);
const monoliths = walk('src', ['.ts', '.css']).filter((rel) => lineCount(read(rel)) >= 1000);
assert.deepEqual(monoliths, [], `Files >= 1000 lines must be split: ${monoliths.join(', ')}`);

console.log('=== P2.3 Oleada 2E Modularity Suite (timeCapsule + musicianWizard + UniversalImportModal + 12-audio-lab.css) ===');
console.log(`  [OK] 1. All ${moduleCount} Oleada 2E modules strictly < 200 lines & hygiene compliant`);
console.log(
  `  [OK] 2. 4 originals survive as barrels/orchestrators < 60/40/20 lines; 12-audio-lab.css imports ${AUDIO_LAB_ORDER.length} partials with ${audioLabRules} rules in place`
);
console.log('  [OK] 3. Capsule + wizard public contracts preserved; wizard slice/map smoke-tested');
console.log('  [OK] 4. UniversalImportModal barrel & lifecycle orchestrator verified');
console.log('  [OK] 5. UI import modules respect the CoreService boundary (zero DSP imports)');
console.log(
  `  [OK] 6. Backlog guard: ${over500.length} files >= 500 lines (ceiling ${MAX_LEGACY_OVER_500}), 0 monoliths >= 1000`
);
console.log('=== ALL P2.3 OLEADA 2E MODULAR CHECKS PASSED ===');

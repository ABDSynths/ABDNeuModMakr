import assert from 'node:assert/strict';
import { ALL_EXPORTABLE_SAMPLER_FORMATS } from '../src/ui/rawSamplerExport/formats.ts';
import { bindRawSamplerEvents } from '../src/ui/rawSamplerExport/bindEvents.ts';
import { createRawSamplerExportState } from '../src/ui/rawSamplerExport/state.ts';
import { assertBarrelCoverage } from './support/barrels.ts';
import { findLiteralColors } from './support/cssColors.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const SHELL = 'src/ui/RawSamplerExportModal.ts';
const DIR = 'src/ui/rawSamplerExport';
const SHELL_MAX_LINES = 160;
const BACKLOG_CEILING = 0;

/** Módulos extraídos de la Oleada 2L (el catálogo y el contrato son la API pública). */
const MODULES = [
  'bindEvents',
  'exportRun',
  'formats',
  'shellHtml',
  'shellSettings',
  'state',
  'types',
];

// 1. Los siete módulos existen, son estrictamente < 200 líneas y están limpios.
for (const name of MODULES) {
  const rel = `${DIR}/${name}.ts`;
  const text = read(rel);
  const lines = lineCount(text);
  assert.ok(lines < 200, `${rel} exceeds 200 lines (${lines})`);
  assert.equal(/:\s*any\b|\bas\s+any\b|<any>/.test(text), false, `${rel} must have zero any`);
  assert.deepEqual(findLiteralColors(text, { names: false }), [], `${rel} must use theme tokens`);
}

// 2. El original sobrevive como shell: ciclo de vida propio y delegación del resto.
const shell = read(SHELL);
const shellLines = lineCount(read(SHELL));
assert.ok(shellLines < SHELL_MAX_LINES, `${SHELL} should stay below ${SHELL_MAX_LINES} lines (${shellLines})`);
for (const member of ['public open(', 'public close(', 'private render(', 'private async handleExport(']) {
  assert.ok(shell.includes(member), `${SHELL} missing ${member}`);
}
for (const delegation of [
  "from './rawSamplerExport/shellHtml.ts'",
  "from './rawSamplerExport/bindEvents.ts'",
  "from './rawSamplerExport/exportRun.ts'",
  "from './rawSamplerExport/state.ts'",
]) {
  assert.ok(shell.includes(delegation), `${SHELL} must delegate via ${delegation}`);
}
assert.ok(shell.includes('renderRawSamplerShell('), 'shell must render through renderRawSamplerShell');
assert.ok(shell.includes('bindRawSamplerEvents('), 'shell must bind through bindRawSamplerEvents');
assert.ok(shell.includes('runRawSamplerExport('), 'shell must export through runRawSamplerExport');

// 3. API pública re-exportada sin cambios.
assert.ok(shell.includes('export type { RawSamplerExportModalContext }'), 'context type must stay exported');
assert.ok(shell.includes('export { ALL_EXPORTABLE_SAMPLER_FORMATS }'), 'format catalogue must stay exported');
assert.equal(ALL_EXPORTABLE_SAMPLER_FORMATS.length, 37, 'exportable sampler format count changed');
assert.equal(
  new Set(ALL_EXPORTABLE_SAMPLER_FORMATS.map((f) => f.id)).size,
  ALL_EXPORTABLE_SAMPLER_FORMATS.length,
  'duplicate sampler format ids'
);
assert.equal(ALL_EXPORTABLE_SAMPLER_FORMATS[0].id, 'sf2', 'default format must remain sf2');

// 4. Contrato de ids del markup y de cableado selector → handler.
const MARKUP_IDS: Array<[string, string]> = [
  ['shellHtml', 'btn-cancel-sampler-export'],
  ['shellHtml', 'btn-run-sampler-export'],
  ['shellSettings', 'btn-close-sampler-modal'],
  ['shellSettings', 'input-bank-name'],
  ['shellSettings', 'input-author'],
  ['shellSettings', 'input-license'],
  ['shellSettings', 'sel-audio-resolution'],
  ['shellSettings', 'sel-audio-samplerate'],
  ['shellSettings', 'sel-audio-norm'],
  ['shellSettings', 'sel-audio-layout'],
  ['shellSettings', 'btn-raw-select-all'],
  ['shellSettings', 'btn-raw-select-single'],
];
const renderedIds = ['shellHtml', 'shellSettings']
  .flatMap((m) => [...read(`${DIR}/${m}.ts`).matchAll(/id="([a-z0-9-]+)"/g)].map((x) => x[1]))
  .sort();
assert.deepEqual(renderedIds, MARKUP_IDS.map(([, id]) => id).sort(), 'markup id set changed');

// bindEvents: cada selector, su tipo de evento y la rama que dispara.
type Listener = (event?: { stopPropagation(): void; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean }) => void;
type FakeEl = { value: string; checked: boolean; handlers: Map<string, Listener[]>; addEventListener(t: string, fn: Listener): void };
const { backdrop, els } = (() => {
  const els = new Map<string, FakeEl>();
  const make = (): FakeEl => ({
    value: '', checked: false, handlers: new Map(),
    addEventListener(t: string, fn: Listener) { this.handlers.set(t, [...(this.handlers.get(t) ?? []), fn]); },
  });
  const el = { querySelector: (s: string) => els.get(s) ?? (els.set(s, make()), els.get(s)!), querySelectorAll: () => [] };
  return { backdrop: el, els };
})();
const state = createRawSamplerExportState();
const calls = { close: 0, rerender: 0, updateReport: 0, runExport: 0, onBack: 0 };
bindRawSamplerEvents({
  state, backdrop: backdrop as unknown as HTMLElement, close: () => calls.close++, rerender: () => calls.rerender++,
  updateReport: () => calls.updateReport++, runExport: () => calls.runExport++, onBack: () => calls.onBack++,
});
const fire = (id: string, type: string, value?: string) => {
  const el = els.get(`#${id}`)!;
  if (value !== undefined) el.value = value;
  for (const fn of el.handlers.get(type) ?? []) fn({ stopPropagation: () => undefined, ctrlKey: false, metaKey: false, shiftKey: false });
};
const WIRING: Array<[string, string]> = [
  ['btn-close-sampler-modal', 'click'], ['btn-cancel-sampler-export', 'click'], ['btn-run-sampler-export', 'click'],
  ['btn-raw-select-all', 'click'], ['btn-raw-select-single', 'click'], ['input-bank-name', 'input'],
  ['input-author', 'input'], ['input-license', 'input'], ['sel-audio-resolution', 'change'],
  ['sel-audio-samplerate', 'change'], ['sel-audio-norm', 'change'], ['sel-audio-layout', 'change'],
];
assert.deepEqual([...els.keys()].sort(), WIRING.map(([id]) => `#${id}`).sort(), 'bindEvents queried a different id set');
for (const [id, type] of WIRING) {
  // Una sola entrada por id: ni eventos de más ni listeners duplicados.
  assert.deepEqual([...els.get(`#${id}`)!.handlers.keys()], [type], `#${id} must listen to ${type} only`);
}
fire('btn-close-sampler-modal', 'click');
assert.deepEqual([calls.close, calls.onBack], [1, 0], 'close button must close without going back');
fire('btn-cancel-sampler-export', 'click');
assert.deepEqual([calls.close, calls.onBack], [2, 1], 'back button must close and return to the destination selector');
fire('btn-raw-select-all', 'click');
assert.equal(state.selectedFormats.size, ALL_EXPORTABLE_SAMPLER_FORMATS.length, 'Select All must check every format');
state.currentFormat = 'sfz';
fire('btn-raw-select-single', 'click');
assert.deepEqual([...state.selectedFormats], ['sfz'], 'Active only must keep the inspected format alone');
assert.equal(calls.rerender, 2, 'both select buttons must rerender');
const reportCalls = calls.updateReport;
fire('sel-audio-resolution', 'change', 'pcm16');
fire('sel-audio-samplerate', 'change', '44100');
fire('sel-audio-norm', 'change', 'peak');
fire('sel-audio-layout', 'change', 'monolithic');
assert.deepEqual(
  [state.resolution, state.sampleRate, state.normalization, state.layout],
  ['pcm16', 44100, 'peak', 'monolithic'],
  'audio option selects must write their state field'
);
fire('sel-audio-samplerate', 'change', 'original');
assert.equal(state.sampleRate, 'original', 'original sample rate must stay as the string token');
fire('input-bank-name', 'input', 'Bank X');
fire('input-author', 'input', 'ABD');
fire('input-license', 'input', 'CC0');
assert.deepEqual([state.bankName, state.author, state.license], ['Bank X', 'ABD', 'CC0'], 'text inputs must write their state field');
assert.equal(calls.updateReport - reportCalls, 5, 'every audio select change must refresh the report');
fire('btn-run-sampler-export', 'click');
assert.equal(calls.runExport, 1, 'export button must run the export branch');

// 5. Barrel: el directorio queda cubierto y la API se declara en el contrato global.
assertBarrelCoverage({
  barrel: SHELL,
  dir: DIR,
  private: ['bindEvents', 'exportRun', 'shellHtml', 'shellSettings', 'state'],
});

// 6. Guard del backlog: el shell sale de la franja `>= 500` y el techo baja a 13.
const over500 = walk('src', ['.ts', '.css']).filter((rel) => lineCount(read(rel)) >= 500);
assert.ok(
  over500.length <= BACKLOG_CEILING,
  `>= 500 line backlog is ${over500.length}, above the ${BACKLOG_CEILING} ceiling`
);
assert.ok(
  read('tests/p2_modular_oleada2e.test.ts').includes(`const MAX_LEGACY_OVER_500 = ${BACKLOG_CEILING};`),
  'the 2E guard ceiling must stay in sync with this oleada'
);

console.log('=== P2.12 Oleada 2L Modularity Suite (RawSamplerExportModal) ===');
console.log(`  [OK] 1. ${MODULES.length} rawSamplerExport modules strictly < 200 lines and hygiene-clean`);
console.log(`  [OK] 2. ${SHELL} stays a ${shellLines}-line shell delegating view, events and export`);
console.log(`  [OK] 3. Public API intact: context type + ${ALL_EXPORTABLE_SAMPLER_FORMATS.length} unique formats`);
console.log(`  [OK] 4. ${MARKUP_IDS.length} markup ids and ${WIRING.length} selector→handler bindings pinned`);
console.log('  [OK] 5. Barrel coverage declared for src/ui/rawSamplerExport');
console.log(`  [OK] 6. >= 500 line backlog down to ${over500.length} (ceiling ${BACKLOG_CEILING})`);
console.log('=== ALL P2.12 OLEADA 2L MODULAR CHECKS PASSED ===');

import assert from 'node:assert/strict';
import {
  ZoneRibbon,
  detuneToString,
  midiNoteToString,
  midiToNoteName,
  panToString,
  volumeToLongString,
  volumeToString,
} from '../src/ui/ZoneRibbon.ts';
import type { Zone } from '../src/core/types.ts';
import { buildOverlapVisuals } from '../src/ui/zoneRibbon/overlaps.ts';
import { renderRibbonShell } from '../src/ui/zoneRibbon/ribbonHtml.ts';
import { renderRulerMarkers } from '../src/ui/zoneRibbon/ruler.ts';
import { splitZoneAtMouse } from '../src/ui/zoneRibbon/split.ts';
import { renderZoneBlock } from '../src/ui/zoneRibbon/zoneBlock.ts';
import { assertBarrelCoverage } from './support/barrels.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const SHELL = 'src/ui/ZoneRibbon.ts';
const DIR = 'src/ui/zoneRibbon';
const SHELL_MAX_LINES = 200;
const BACKLOG_CEILING = 0;

const zone = (overrides: Partial<Zone> = {}): Zone => ({
  id: 'z1',
  lowKey: 0,
  rootKey: 60,
  highKey: 63,
  sampleLow: 'low.wav',
  sampleHigh: null,
  detune: 0,
  volume: 0,
  pan: 0,
  ...overrides,
});

// 1. Todos los modulos del directorio son < 200 lineas y sin `any`.
const modules = walk(DIR, ['.ts']);
for (const rel of modules) {
  const text = read(rel);
  assert.ok(lineCount(text) < 200, `${rel} exceeds 199 lines (${lineCount(text)})`);
  assert.equal(/:\s*any\b|\bas\s+any\b|<any>/.test(text), false, `${rel} must have zero any`);
  const dspImports = [...text.matchAll(/from\s+'([^']*core\/dsp\/[^']*)'/g)].map((m) => m[1]);
  for (const spec of dspImports) {
    assert.match(spec, /audioSlicer\/SlicerTypes(\.ts)?$/, `${rel} may only use the SlicerTypes note-name helper`);
  }
}
console.log(`  [OK] 1. ${modules.length} zoneRibbon modules strictly < 200 lines, any-free, note names via SlicerTypes`);

// 2. El shell queda como orquestador con la API publica intacta.
const shell = read(SHELL);
assert.ok(lineCount(shell) < SHELL_MAX_LINES, `${SHELL} should stay below ${SHELL_MAX_LINES} lines`);
for (const method of ['setZones', 'setActiveZone', 'setAuditionSpan']) {
  assert.equal(typeof (ZoneRibbon.prototype as unknown as Record<string, unknown>)[method], 'function', `${SHELL} lost ${method}`);
}
for (const delegation of [
  "from './zoneRibbon/types.ts'",
  'renderRibbonShell(',
  'buildOverlapVisuals(',
  'bindRibbonEvents(',
  'applyAuditionOverlay(',
]) {
  assert.ok(shell.includes(delegation), `${SHELL} must delegate via ${delegation}`);
}
console.log(`  [OK] 2. ${SHELL} is a ${lineCount(shell)}-line facade with 3 public methods intact`);

// 3. Re-exports publicos: formateadores y nombres de nota siguen saliendo del barrel.
assert.equal(detuneToString(12), '+12');
assert.equal(detuneToString(-3), '-3');
assert.equal(detuneToString(-0.4), '0');
assert.equal(volumeToString(-5), '-5');
assert.equal(volumeToLongString(-5), '-5dB');
assert.equal(volumeToLongString(0), '0dB');
assert.equal(panToString(40), '+40');
assert.equal(midiToNoteName(60), 'C3');
assert.equal(midiToNoteName(0), 'C-2');
assert.match(midiNoteToString(60), /^60\s+C3$/);
assert.match(midiNoteToString(0), /^0\s+C-2$/);
console.log('  [OK] 3. 4 formatters and both MIDI note-name helpers preserved');

// 4. Solapes y markup: dos zonas que comparten teclas producen un overlay y su pildora.
const zones = [zone({ id: 'a', lowKey: 0, highKey: 63 }), zone({ id: 'b', lowKey: 32, highKey: 127 })];
const visuals = buildOverlapVisuals(zones, [], 'classic');
assert.equal(visuals.extReport, null);
assert.equal(visuals.totalIntersections, 1);
assert.match(visuals.overlaysHtml, /ribbon-intersection-overlay/);
assert.match(visuals.headerPill, /ribbon-overlap-pill/);
const html = renderRibbonShell({
  zones,
  workingMode: 'classic',
  waveMode: 'original',
  anyHasProcessed: false,
  activeZoneId: 'a',
  handlers: {},
  extReport: null,
  classicOverlaps: visuals.classicOverlaps,
  overlaysHtml: visuals.overlaysHtml,
  headerPill: visuals.headerPill,
});
for (const anchor of ['data-ai-target="workspace-zone-ribbon"', 'id="ribbon-track"', 'class="ribbon-octave-ruler"']) {
  assert.ok(html.includes(anchor), `ribbon shell lost ${anchor}`);
}
assert.equal((html.match(/class="ribbon-zone-block/g) ?? []).length, 2, 'both zones must render a block');
assert.equal((html.match(/class="ruler-mark/g) ?? []).length, 12, 'ruler must keep 11 octaves + end marker');
assert.equal(/undefined|NaN/.test(html), false, 'rendered markup must not leak undefined/NaN');
assert.equal(renderRulerMarkers().includes('C-2 (0)'), true, 'ruler must keep the Hartmann note names');
console.log('  [OK] 4. Overlaps, shell anchors, 2 blocks, 12 ruler marks and clean interpolation');

// 5. Bloque de zona: dos capas de velocidad vs capa unica sin muestra.
const twoLayers = renderZoneBlock({
  zone: zone({ sampleHigh: 'high.wav', velSplit: 64 }),
  index: 0,
  zoneCount: 2,
  activeZoneId: null,
  waveMode: 'original',
  handlers: {},
  extReport: null,
});
assert.match(twoLayers, /has-two-vel-layers/);
assert.equal((twoLayers.match(/class="zone-vel-band/g) ?? []).length, 2);
assert.match(twoLayers, /V 64–127/);
assert.match(twoLayers, /class="zone-key-resizer"/, 'a non-last zone keeps its right resizer');
const single = renderZoneBlock({
  zone: zone({ sampleLow: null }),
  index: 1,
  zoneCount: 2,
  activeZoneId: 'z1',
  waveMode: 'original',
  handlers: {},
  extReport: null,
});
assert.match(single, /has-no-sample/);
assert.match(single, /\(No sample\)/);
assert.equal((single.match(/class="zone-vel-band/g) ?? []).length, 1);
assert.equal(single.includes('class="zone-key-resizer"'), false, 'the last zone has no right resizer');
console.log('  [OK] 5. Zone blocks keep velocity bands, resizer gating and missing-sample state');

// 6. Division en la tecla del puntero con clamp y guarda de zona de una sola tecla.
const el = { getBoundingClientRect: () => ({ left: 0, width: 100 }) } as unknown as HTMLElement;
const calls: Array<[string, number]> = [];
splitZoneAtMouse(el, 'a', { clientX: 25 } as MouseEvent, [zone({ id: 'a', lowKey: 0, highKey: 127 })], (id, key) => calls.push([id, key]));
assert.deepEqual(calls, [['a', 32]]);
splitZoneAtMouse(el, 'b', { clientX: 50 } as MouseEvent, [zone({ id: 'b', lowKey: 40, highKey: 40 })], (id, key) => calls.push([id, key]));
splitZoneAtMouse(el, 'missing', { clientX: 50 } as MouseEvent, [], (id, key) => calls.push([id, key]));
assert.equal(calls.length, 1, 'single-key and unknown zones must not split');
console.log('  [OK] 6. Split helper clamps to the pointer key and skips unsplittable zones');

// 7. Barrel cubierto, registrado y con el backlog >= 500 en 7.
assertBarrelCoverage({
  barrel: SHELL,
  dir: DIR,
  private: ['audition', 'events', 'overlaps', 'ribbonHtml', 'ruler', 'split', 'watermark', 'zoneBlock'],
  external: ['../core/dsp/audioSlicer/SlicerTypes.ts'],
});
assert.ok(
  read('tests/p2_barrels_contract.test.ts').includes("B('src/ui/ZoneRibbon.ts', 'src/ui/zoneRibbon'"),
  'the barrels contract must register the ZoneRibbon barrel'
);
const over500 = walk('src', ['.ts', '.css']).filter((rel) => lineCount(read(rel)) >= 500);
assert.equal(over500.includes(SHELL), false, `${SHELL} must leave the >= 500 line backlog`);
assert.equal(over500.length, BACKLOG_CEILING, `>= 500 line backlog is ${over500.length}, expected ${BACKLOG_CEILING}`);
for (const [file, name] of [
  ['tests/p2_modular_oleada2e.test.ts', 'MAX_LEGACY_OVER_500'],
  ['tests/p2_modular_oleada2j.test.ts', 'MAX_OVER_500'],
  ['tests/p2_modular_oleada2l.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2m.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2n.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2o.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2p.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2q.test.ts', 'BACKLOG_CEILING'],
] as const) {
  assert.ok(read(file).includes(`const ${name} = ${BACKLOG_CEILING};`), `${file} must keep ${name} at ${BACKLOG_CEILING}`);
}
console.log(`  [OK] 7. Barrel coverage, registry and >= 500 backlog down to ${over500.length} (ceiling ${BACKLOG_CEILING})`);
console.log('=== ALL P2.21 OLEADA 2R MODULAR CHECKS PASSED ===');

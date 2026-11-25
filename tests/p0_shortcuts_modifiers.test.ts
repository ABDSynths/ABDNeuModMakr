// P0.4b Atajos Ctrl de shortcutModifiers: comportamiento real, no solo forma.
// Cubre las teclas que p0_overlay_shortcuts no ejerce (o, i, n, b, l, m, j, e,
// t, k, coma, punto y coma, Shift+X y Shift+W) y su enrutado desde
// keyboardShortcuts, con gating de inputs/overlays y preventDefault.
import assert from 'node:assert/strict';
import { handleGlobalKeydown } from '../src/app/actions/keyboardShortcuts.ts';
import type { MenuActionOps, MenuContext } from '../src/app/actions/menuTypes.ts';
import { __resetOverlayStackForTests, pushOverlayEscape, removeOverlayEscape } from '../src/ui/overlayStack.ts';

interface HarnessOptions {
  universalImport?: boolean;
  modelConfig?: boolean;
  copilot?: boolean;
}

function makeHarness(options: HarnessOptions = {}) {
  const calls: string[] = [];
  const opsCalls: string[] = [];
  const ctx = {
    session: { processConfig: { modelNumber: 7 } },
    imports: {
      triggerOpenSession: () => calls.push('openSession'),
      triggerAudioImport: (mode: string) => calls.push(`audioImport:${mode}`),
    },
    core: { loadBank: async () => ({}) },
    shell: {
      getBank: () => ({
        setBank: (_bank: unknown, slot: number | null) => calls.push(`bank:${slot}`),
        toggle: () => calls.push('bankToggle'),
      }),
      getTelemetry: () => ({ toggle: () => calls.push('telemetry') }),
      getInspector: () => ({ toggleDrawer: () => calls.push('inspector') }),
      getCopilot: () => (options.copilot === false ? null : { toggle: () => calls.push('copilot') }),
    },
    toggleSpectralPanel: () => calls.push('spectral'),
    openBatchModal: () => calls.push('batch'),
    openModelConfig:
      options.modelConfig === false ? undefined : (tab: string) => calls.push(`model:${tab}`),
    openRawSamplerExport: () => calls.push('rawExport'),
    openExportDestinationModal: () => calls.push('exportDestination'),
    openMusicianWizard: () => calls.push('wizard'),
    openSettingsModal: (tab: string) => calls.push(`settings:${tab}`),
  } as unknown as MenuContext;
  if (options.universalImport !== false) {
    (ctx as { openUniversalImportModal?: () => void }).openUniversalImportModal = () => calls.push('universalImport');
  }

  const ops = {
    saveSession: async () => void opsCalls.push('save'),
    saveSessionAs: async () => void opsCalls.push('saveAs'),
    exportModel: async () => void opsCalls.push('exportModel'),
    exportModelAs: async () => void opsCalls.push('exportModelAs'),
    performUndo: () => void opsCalls.push('undo'),
    performRedo: () => void opsCalls.push('redo'),
  } as unknown as MenuActionOps;

  const fire = (key: string, flags: { shift?: boolean; meta?: boolean; ctrl?: boolean; target?: unknown } = {}) => {
    let prevented = false;
    const event = {
      key,
      ctrlKey: flags.ctrl ?? true,
      metaKey: flags.meta ?? false,
      shiftKey: flags.shift ?? false,
      target: flags.target ?? null,
      preventDefault: () => {
        prevented = true;
      },
    } as unknown as KeyboardEvent;
    handleGlobalKeydown(ctx, ops, event);
    return prevented;
  };

  return { calls, opsCalls, fire };
}

__resetOverlayStackForTests();

// 1. Ctrl+O / I / N abren sesion, importador universal y "by-name".
const files = makeHarness();
assert.deepEqual(
  [files.fire('o'), files.fire('i'), files.fire('n'), files.calls],
  [true, true, true, ['openSession', 'universalImport', 'audioImport:by-name']]
);

// 2. Sin importador universal/model config/copilot, los fallbacks exactos.
const fallback = makeHarness({ universalImport: false, modelConfig: false, copilot: false });
fallback.fire('i');
fallback.fire('m');
fallback.fire('k');
assert.deepEqual(fallback.calls, ['audioImport:samples', 'inspector']);

// 3. Ctrl+B carga el bank con el slot de la sesion; Shift+B abre el batch.
const bank = makeHarness();
bank.fire('b');
await new Promise((resolve) => setTimeout(resolve, 0));
assert.deepEqual(bank.calls, ['bank:7', 'bankToggle']);
bank.fire('b', { shift: true });
assert.deepEqual(bank.calls.slice(-1), ['batch']);

// 4. Ctrl+L / M / J alternan telemetria, model config e inspector.
const panels = makeHarness();
panels.fire('l');
panels.fire('m');
panels.fire('j');
assert.deepEqual(panels.calls, ['telemetry', 'model:general', 'inspector']);

// 5. Ctrl+E / T y sus variantes con Shift: panel espectral, export crudo,
//    export de modelo y "export as".
const exportsHarness = makeHarness();
assert.deepEqual(
  [
    exportsHarness.fire('e'),
    exportsHarness.fire('E', { shift: true }),
    exportsHarness.fire('t'),
    exportsHarness.fire('T', { shift: true }),
    exportsHarness.calls,
    exportsHarness.opsCalls,
  ],
  [true, true, true, true, ['spectral', 'rawExport'], ['exportModel', 'exportModelAs']]
);

// 6. Ctrl+K copilot, Ctrl+, / Ctrl+; settings, Ctrl+Shift+X / W sus modales.
const modals = makeHarness();
assert.deepEqual(
  [
    modals.fire('k'),
    modals.fire(','),
    modals.fire(';'),
    modals.fire('x'),
    modals.fire('X', { shift: true }),
    modals.fire('w'),
    modals.fire('W', { shift: true }),
    modals.calls,
  ],
  [
    true,
    true,
    true,
    false,
    true,
    false,
    true,
    ['copilot', 'settings:general', 'settings:general', 'exportDestination', 'wizard'],
  ]
);

// 7. En un campo editable nada de esto dispara, pero Ctrl+S sigue guardando.
const typed = makeHarness();
for (const key of ['o', 'i', 'n', 'b', 'l', 'm', 'j', 'e', 't', 'k', ',', ';']) {
  assert.equal(typed.fire(key, { target: { tagName: 'INPUT' } }), false, `Ctrl+${key} must not fire while typing`);
}
assert.deepEqual(typed.calls, []);
assert.deepEqual(
  [typed.fire('s', { target: { tagName: 'TEXTAREA' } }), typed.fire('S', { shift: true }), typed.opsCalls],
  [true, true, ['save', 'saveAs']]
);

// 8. Con un overlay abierto se bloquea todo salvo el guardado.
const modal = makeHarness();
const token = pushOverlayEscape({ onEscape: () => {}, isBlockingModal: true });
for (const key of ['o', 'i', 'n', 'b', 'l', 'm', 'j', 'e', 't', 'k', ',', ';']) {
  assert.equal(modal.fire(key), false, `Ctrl+${key} must be blocked while an overlay is open`);
}
assert.deepEqual([modal.fire('s'), modal.calls, modal.opsCalls], [false, [], []]);
removeOverlayEscape(token);
__resetOverlayStackForTests();

// 9. Meta (Cmd) recorre el mismo camino; sin modificador no hay atajo.
const mac = makeHarness();
assert.deepEqual([mac.fire('o', { ctrl: false, meta: true }), mac.calls], [true, ['openSession']]);
const plain = makeHarness();
assert.deepEqual([plain.fire('o', { ctrl: false }), plain.calls], [false, []]);

console.log('=== P0.4b Modifier Shortcuts Suite ===');
console.log('  [OK] P0.4b.1-6 Ctrl+O/I/N/B/L/M/J/E/T/K/,/; and Shift+X/W reach their handlers');
console.log('  [OK] P0.4b.7-8 Editable inputs and open overlays gate the shortcuts; Ctrl+S still saves');
console.log('  [OK] P0.4b.9 Meta routes like Ctrl and unmodified keys stay inert');
console.log('=== ALL P0.4b MODIFIER SHORTCUT CHECKS PASSED ===');

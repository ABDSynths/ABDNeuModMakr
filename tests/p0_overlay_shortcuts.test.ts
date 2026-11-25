// P0.4 Overlay Escape Stack & Global Shortcuts Suite
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MenuActions, type MenuContext } from '../src/app/menuActions.ts';
import { createInitialSession } from '../src/core/sessionFactory.ts';
import {
  __resetOverlayStackForTests,
  dispatchTopOverlayEscape,
  getOverlayStackDepth,
  hasOpenOverlay,
  pushOverlayEscape,
  removeOverlayEscape,
  type OverlayStackToken,
} from '../src/ui/overlayStack.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function walkTs(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walkTs(p));
    else if (e.isFile() && e.name.endsWith('.ts')) out.push(p);
  }
  return out;
}

function runCheck1LifoEscapeStack(): void {
  __resetOverlayStackForTests();
  const closed: string[] = [];
  let tokBank: OverlayStackToken | null = null;
  let tokModel: OverlayStackToken | null = null;
  let tokConfirm: OverlayStackToken | null = null;

  tokBank = pushOverlayEscape({ onEscape: () => { closed.push('bank'); removeOverlayEscape(tokBank); }, isBlockingModal: false });
  assert.equal(hasOpenOverlay(null), false);
  assert.equal(getOverlayStackDepth(), 1);

  tokModel = pushOverlayEscape({ onEscape: () => { closed.push('model'); removeOverlayEscape(tokModel); }, isBlockingModal: true });
  tokConfirm = pushOverlayEscape({ onEscape: () => { closed.push('confirm'); removeOverlayEscape(tokConfirm); }, isBlockingModal: true });
  assert.equal(hasOpenOverlay(null), true);
  assert.equal(getOverlayStackDepth(), 3);

  assert.equal(dispatchTopOverlayEscape(), true);
  assert.deepEqual(closed, ['confirm']);
  assert.equal(hasOpenOverlay(null), true);

  // Removal of middle entry leaves others intact
  let tokExtra: OverlayStackToken | null = null;
  tokExtra = pushOverlayEscape({ onEscape: () => { closed.push('extra'); removeOverlayEscape(tokExtra); }, isBlockingModal: true });
  removeOverlayEscape(tokModel);
  assert.equal(getOverlayStackDepth(), 2);
  dispatchTopOverlayEscape(); // closes extra
  dispatchTopOverlayEscape(); // closes bank (skipped removed model)
  assert.deepEqual(closed, ['confirm', 'extra', 'bank']);
  assert.equal(getOverlayStackDepth(), 0);
  __resetOverlayStackForTests();
  console.log('  [OK] P0.4.1 LIFO Escape overlay stack closes strictly top-down');
}

function runCheck2DomVisibility(): void {
  __resetOverlayStackForTests();
  const mkNode = (opts: { hiddenSelf?: boolean; hiddenAnc?: boolean; ariaHidden?: string } = {}) => ({
    getAttribute: (k: string) => (k === 'aria-hidden' ? (opts.ariaHidden ?? null) : null),
    classList: { contains: (c: string) => Boolean(opts.hiddenSelf && c === 'is-hidden') },
    closest: () => (opts.hiddenSelf || opts.hiddenAnc || opts.ariaHidden === 'true' ? {} : null),
  });
  const docOf = (nodes: unknown[]) => ({ querySelectorAll: () => nodes }) as unknown as Document;

  assert.equal(hasOpenOverlay(docOf([mkNode()])), true);
  assert.equal(hasOpenOverlay(docOf([mkNode({ hiddenSelf: true })])), false);
  assert.equal(hasOpenOverlay(docOf([mkNode({ hiddenAnc: true })])), false);
  assert.equal(hasOpenOverlay(docOf([mkNode({ ariaHidden: 'true' })])), false);
  console.log('  [OK] P0.4.2 hasOpenOverlay inspects visible modals and ignores hidden/inert ancestors');
}

function runCheck3ShortcutIsolation(): void {
  __resetOverlayStackForTests();
  const session = createInitialSession('S');
  session.zones.push({ ...session.zones[0], id: 'z-2', lowKey: 64, rootKey: 72, highKey: 127 });
  const counts = { undo: 0, redo: 0, save: 0, process: 0, play: 0, add: 0, del: 0, doc: 0 };

  const ctx = {
    session,
    selectedZoneId: session.zones[0].id,
    getActiveZone: () => session.zones[0],
    getActiveZoneIndex: () => 0,
    handleStartProcess: async () => { counts.process++; },
    log: () => {},
    refresh: () => {},
    imports: {},
    core: {
      getSession: () => session,
      getHistoryState: () => ({ canUndo: true, undoLabel: 'X', canRedo: true, redoLabel: 'Y' }),
      undo: () => { counts.undo++; return session; },
      redo: () => { counts.redo++; return session; },
      saveSession: async () => { counts.save++; },
      exportSessionJson: () => '{}',
      addZone: async () => { counts.add++; return session.zones[0]; },
      removeZone: async () => { counts.del++; },
      getRealtimeSpectrum: () => ({ isPlaying: false }),
      stopAudition: () => {},
      auditionZoneComparison: async () => { counts.play++; },
    },
    shell: {
      getTelemetry: () => ({ addLog: () => {} }),
      getInspector: () => ({}),
      getSpectralView: () => ({ getKeyboardMode: () => 'original', notifyPlaybackStarted: () => {} }),
      getNavbar: () => ({ showDocModal: () => { counts.doc++; } }),
    },
  } as unknown as MenuContext;

  const actions = new MenuActions(ctx);
  const fire = (key: string, opts: { ctrlKey?: boolean; shiftKey?: boolean; target?: unknown } = {}) => {
    let prevented = false;
    const ev = {
      key,
      ctrlKey: Boolean(opts.ctrlKey),
      metaKey: false,
      shiftKey: Boolean(opts.shiftKey),
      target: opts.target ?? null,
      preventDefault: () => { prevented = true; },
    } as unknown as KeyboardEvent;
    actions.handleGlobalKeydown(ev);
    return prevented;
  };

  for (const target of [{ tagName: 'INPUT' }, { tagName: 'TEXTAREA' }, { tagName: 'SELECT' }, { isContentEditable: true }]) {
    assert.equal(fire('z', { ctrlKey: true, target }), false);
    assert.equal(fire('y', { ctrlKey: true, target }), false);
  }
  assert.equal(counts.undo + counts.redo, 0);

  const modalTok = pushOverlayEscape({ onEscape: () => {}, isBlockingModal: true });
  for (const [k, ctrl] of [[' ', false], ['ArrowLeft', false], ['ArrowRight', false], ['Insert', false], ['Delete', false], ['Backspace', false], ['F1', false], ['p', true], ['Enter', true], ['z', true], ['y', true], ['s', true]] as const) {
    assert.equal(fire(k, { ctrlKey: ctrl }), false, `Shortcut "${k}" (ctrl=${ctrl}) must be blocked while modal is open`);
  }
  assert.deepEqual(counts, { undo: 0, redo: 0, save: 0, process: 0, play: 0, add: 0, del: 0, doc: 0 });
  removeOverlayEscape(modalTok);

  assert.equal(fire('z', { ctrlKey: true }), true);
  assert.equal(fire('y', { ctrlKey: true }), true);
  assert.equal(fire('s', { ctrlKey: true }), true);
  assert.equal(fire('p', { ctrlKey: true }), true);
  assert.equal(fire(' '), true);
  assert.equal(fire('ArrowRight'), true);
  assert.equal(counts.undo, 1);
  assert.equal(counts.redo, 1);
  assert.equal(counts.save, 1);
  assert.equal(counts.process, 1);
  assert.equal(counts.play, 1);
  assert.equal(ctx.selectedZoneId, 'z-2');
  __resetOverlayStackForTests();
  console.log('  [OK] P0.4.3 Global shortcuts respect editable inputs & open overlays');
}

function runCheck4StaticListeners(): void {
  for (const file of walkTs(path.join(REPO_ROOT, 'src/ui'))) {
    const src = readFileSync(file, 'utf8');
    assert.equal(/window\.addEventListener\s*\(\s*['"]keydown['"]/.test(src), false, `Found window keydown listener in ${path.relative(REPO_ROOT, file)}`);
  }
  const trapSrc = readFileSync(path.join(REPO_ROOT, 'src/ui/modalFocusTrap.ts'), 'utf8');
  assert.ok(trapSrc.includes('pushOverlayEscape(') && trapSrc.includes('removeOverlayEscape('));
  assert.match(trapSrc, /onEscape:\s*undefined/);
  console.log('  [OK] P0.4.4 Zero redundant window keydown listeners in src/ui/**');
}

console.log('=== P0.4 Overlay Stack & Shortcuts Suite ===');
runCheck1LifoEscapeStack();
runCheck2DomVisibility();
runCheck3ShortcutIsolation();
runCheck4StaticListeners();
console.log('=== ALL P0.4 OVERLAY & SHORTCUT CHECKS PASSED ===');

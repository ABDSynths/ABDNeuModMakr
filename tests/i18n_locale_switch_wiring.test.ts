// ─────────────────────────────────────────────────────────
// Tests — Cableado real del cambio de idioma
//
// El idioma lo cambia `setAppLocale()` desde los propios controles, no los
// hooks opcionales: `#nav-btn-lang` (navbar → toggleLocale → setLocale) y las
// píldoras `#btn-set-lang-es`/`#btn-set-lang-en` de la pestaña General.
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bindGeneralTabEvents } from '../src/ui/settings/tabGeneral.ts';
import { bindNavbarSlotEvents } from '../src/ui/navbar/mountBindings.ts';
import { getAppLocale, setAppLocale } from '../src/core/i18n/runtime.ts';
import type { AppLocale } from '../src/core/i18n/types.ts';
import type { SettingsModalContext } from '../src/ui/settings/types.ts';
import type { NavbarHandlers } from '../src/ui/navbar/types.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string): string => fs.readFileSync(path.join(ROOT, rel), 'utf8');
type Listener = (event?: unknown) => void;

/** Elemento mínimo que registra listeners y se puede disparar. */
class FakeElement {
  value = '';
  checked = false;
  textContent = '';
  readonly handlers = new Map<string, Listener[]>();
  readonly classList = { add: () => undefined, remove: () => undefined, toggle: () => undefined, contains: () => false };

  addEventListener(type: string, fn: Listener): void {
    this.handlers.set(type, [...(this.handlers.get(type) ?? []), fn]);
  }
  fire(type: string): void {
    for (const fn of this.handlers.get(type) ?? []) fn({ preventDefault: () => undefined, stopPropagation: () => undefined, target: null });
  }
  fireCount(type: string): number { return this.handlers.get(type)?.length ?? 0; }
  setAttribute(): void {}
  remove(): void {}
  querySelector(): null { return null; }
  querySelectorAll(): never[] { return []; }
}

/** Raíz con `querySelector` memoizado: mismo elemento por selector. */
function makeRoot(): FakeElement & { bySelector: Map<string, FakeElement> } {
  const bySelector = new Map<string, FakeElement>();
  const root = new FakeElement() as FakeElement & { bySelector: Map<string, FakeElement> };
  root.bySelector = bySelector;
  root.querySelector = ((selector: string) => {
    const el = bySelector.get(selector) ?? new FakeElement();
    bySelector.set(selector, el);
    return el;
  }) as unknown as () => null;
  root.querySelectorAll = (() => []) as unknown as () => never[];
  return root;
}

const originalLocale: AppLocale = getAppLocale();

// ── 1. `#nav-btn-lang`: click → onToggleLocale → toggleLocale → setAppLocale ─
{
  (globalThis as Record<string, unknown>).document = {
    documentElement: { lang: '' },
    addEventListener: () => undefined,
    createElement: () => new FakeElement(),
    querySelector: () => null,
    body: new FakeElement(),
  };
  try {
    const langBtn = new FakeElement();
    let toggles = 0;
    bindNavbarSlotEvents({
      handlers: {} as unknown as NavbarHandlers,
      centerSlot: makeRoot() as unknown as HTMLElement,
      rightSlot: makeRoot() as unknown as HTMLElement,
      coverageElement: null,
      aiPillElement: null,
      undoBtn: null,
      redoBtn: null,
      langBtn: langBtn as unknown as HTMLButtonElement,
      themeModeBtn: null,
      getCoverageState: () => ({ session: null, coverage: [] }),
      onToggleLocale: () => { toggles += 1; },
    });
    assert.equal(langBtn.fireCount('click'), 1, '#nav-btn-lang must have exactly one click binding');
    langBtn.fire('click');
    assert.equal(toggles, 1, 'clicking #nav-btn-lang must reach the locale toggle, not a menu handler');
  } finally {
    delete (globalThis as Record<string, unknown>)['document'];
  }
}

// ── 2. Píldoras de la pestaña General: click → setAppLocale (antes del hook) ─
{
  setAppLocale('en');
  const backdrop = makeRoot();
  const hookCalls: string[] = [];
  const handlers = new Proxy({}, {
    get: (_target, prop: string | symbol) => (...args: unknown[]) => {
      if (prop === 'onSetLocale') hookCalls.push(`${String(args[0])}@${getAppLocale()}`);
      return undefined;
    },
  }) as unknown as SettingsModalContext['handlers'];
  bindGeneralTabEvents({
    state: {
      backdropEl: backdrop,
      isScanning: false,
      isScanningAxionik: false,
      isScanningNeuronDb: false,
      scanResults: [],
      axionikScanResults: [],
      neuronDbScanResults: [],
    },
    handlers,
    rerender: () => undefined,
    currentTab: 'general',
  } as unknown as SettingsModalContext);

  const spanishPill = backdrop.bySelector.get('#btn-set-lang-es');
  const englishPill = backdrop.bySelector.get('#btn-set-lang-en');
  assert.equal(spanishPill?.fireCount('click'), 1, '#btn-set-lang-es must be wired');
  assert.equal(englishPill?.fireCount('click'), 1, '#btn-set-lang-en must be wired');
  spanishPill?.fire('click');
  assert.equal(getAppLocale(), 'es', 'clicking #btn-set-lang-es must switch the locale itself');
  englishPill?.fire('click');
  assert.equal(getAppLocale(), 'en', 'clicking #btn-set-lang-en must switch the locale itself');
  // El hook ve el idioma ya cambiado: `setAppLocale` corre antes que `onSetLocale`.
  assert.deepEqual(hookCalls, ['es@es', 'en@en'], 'onSetLocale must observe the locale already switched');
}

// ── 3. Fuentes: ids presentes y llamada directa antes del hook ──────────────
assert.ok(read('src/ui/navbar/hudRenderer.ts').includes('id="nav-btn-lang"'), '#nav-btn-lang markup disappeared');
const navbar = read('src/ui/Navbar.ts');
assert.ok(navbar.includes("this.langBtn = rightSlot.querySelector('#nav-btn-lang');"), 'navbar must bind #nav-btn-lang');
assert.ok(navbar.includes('onToggleLocale: () => this.toggleLocale(),'), 'navbar must pass toggleLocale as the lang binding');
assert.ok(navbar.includes('public toggleLocale(): void {\n    this.setLocale('), 'toggleLocale must delegate to setLocale');
const setLocaleBody = navbar.slice(navbar.indexOf('public setLocale('), navbar.indexOf('public toggleLocale('));
assert.ok(setLocaleBody.includes('setAppLocale(locale);'), 'setLocale must call setAppLocale directly');
assert.ok(
  setLocaleBody.includes('this.handlers.onSetLocale?.(locale);') &&
    setLocaleBody.indexOf('setAppLocale(locale);') < setLocaleBody.indexOf('this.handlers.onSetLocale?.(locale);'),
  'setAppLocale must run before the optional onSetLocale hook'
);

const tabGeneral = read('src/ui/settings/tabGeneral.ts');
for (const [id, locale] of [['#btn-set-lang-es', 'es'], ['#btn-set-lang-en', 'en']] as const) {
  assert.ok(tabGeneral.includes(`id="btn-set-lang-${locale}"`), `${id} markup disappeared`);
  const at = tabGeneral.indexOf(`querySelector('${id}')?.addEventListener('click'`);
  assert.ok(at > 0, `${id} click binding disappeared`);
  const block = tabGeneral.slice(at, at + 400);
  assert.ok(
    block.includes(`setAppLocale('${locale}');`) &&
      block.includes(`ctx.handlers.onSetLocale?.('${locale}');`) &&
      block.indexOf(`setAppLocale('${locale}');`) < block.indexOf(`ctx.handlers.onSetLocale?.('${locale}');`),
    `${id} must call setAppLocale('${locale}') before the optional hook`
  );
}

// ── 4. Los hooks son opcionales y no se implementan en ningún consumidor ────
assert.ok(read('src/ui/navbar/types.ts').includes('onSetLocale?: (locale: AppLocale) => void;'), 'navbar onSetLocale must stay optional');
assert.ok(read('src/ui/navbar/types.ts').includes('onToggleLocale?: () => void;'), 'navbar onToggleLocale must stay optional');
assert.ok(read('src/ui/settings/types.ts').includes('onSetLocale?: (locale: AppLocale) => void;'), 'settings onSetLocale must stay optional');

const HOOK_ALLOWLIST = [
  'src/ui/navbar/types.ts',
  'src/ui/navbar/mountBindings.ts',
  'src/ui/settings/types.ts',
  'src/ui/Navbar.ts',
  'src/ui/settings/tabGeneral.ts',
];
const hookUsers: string[] = [];
const walk = (dir: string): void => {
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) walk(rel);
    else if (entry.name.endsWith('.ts') && /onSetLocale|onToggleLocale/.test(read(rel))) hookUsers.push(rel);
  }
};
walk('src');
assert.deepEqual(hookUsers.sort(), HOOK_ALLOWLIST.slice().sort(), 'locale hooks spread outside the navbar/settings wiring');

setAppLocale(originalLocale);
console.log('=== i18n Locale Switch Wiring Suite ===');
console.log('  [OK] 1. #nav-btn-lang click reaches toggleLocale (single binding)');
console.log('  [OK] 2. General-tab pills switch the locale themselves, before the hook');
console.log('  [OK] 3. setAppLocale precedes the optional hook in both wirings');
console.log('  [OK] 4. onSetLocale/onToggleLocale stay optional and unassigned');
console.log('=== ALL I18N LOCALE SWITCH WIRING CHECKS PASSED ===');

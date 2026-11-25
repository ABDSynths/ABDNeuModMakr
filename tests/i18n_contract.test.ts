// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Contrato i18n: textos críticos detectados
//
// Fija por runtime (no por grep de fuentes, salvo los toasts inline)
// los textos que un refactor no puede cambiar en silencio:
//   1. `byokStatusMessage()` de los seis proveedores, en ambos estados.
//      Replicate diverge a proposito: "Replicate Token" cuando esta
//      configurado y "Replicate API Token" cuando falta.
//   2. Los dos toasts de presets de la pestana Web (8/8 y /Pitch).
//   3. El nombre del producto (`NAVBAR_ABOUT_DIALOG`, <title> y About).
//   4. Las etiquetas de navbar resueltas por `buildNavbarMenus()` y los
//      rotulos del HUD de cobertura MIDI.
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { byokStatusMessage } from '../src/ui/cover/providerKeyStatus.ts';
import { getAppLocale, setAppLocale, tApp } from '../src/core/i18n/runtime.ts';
import { buildNavbarMenus } from '../src/ui/navbar/menusBuilder.ts';
import { NAVBAR_ABOUT_DIALOG } from '../src/ui/navbar/hudRenderer.ts';
import type { AppLocale } from '../src/core/i18n/types.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string): string => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// ── 1. BYOK: seis proveedores × {listo, sin clave} ──────────────────────────
type Provider = Parameters<typeof byokStatusMessage>[0];
const PROVIDERS: readonly Provider[] = ['gemini', 'openai', 'openrouter', 'claude', 'huggingface', 'replicate'];

const BYOK_COPY: Record<Provider, { ready: string; missing: string }> = {
  gemini: { ready: 'Google Gemini API Key is configured in BYOK storage.', missing: 'Google Gemini API Key is not configured.' },
  openai: { ready: 'OpenAI API Key is configured in BYOK storage.', missing: 'OpenAI API Key is not configured.' },
  openrouter: { ready: 'OpenRouter API Key is configured in BYOK storage.', missing: 'OpenRouter API Key is not configured.' },
  claude: { ready: 'Anthropic Claude API Key is configured in BYOK storage.', missing: 'Anthropic Claude API Key is not configured.' },
  huggingface: { ready: 'Hugging Face Token is configured in BYOK storage.', missing: 'Hugging Face Token is not configured.' },
  replicate: { ready: 'Replicate Token is configured in BYOK storage.', missing: 'Replicate API Token is not configured.' },
};

for (const provider of PROVIDERS) {
  assert.equal(byokStatusMessage(provider, true), BYOK_COPY[provider].ready, `${provider} (ready) copy changed`);
  assert.equal(byokStatusMessage(provider, false), BYOK_COPY[provider].missing, `${provider} (missing) copy changed`);
}

// La divergencia de Replicate es intencional; "arreglarla" debe romper la suite.
assert.ok(BYOK_COPY.replicate.ready.includes('Replicate Token'), 'Replicate ready copy must stay "Replicate Token"');
assert.ok(!BYOK_COPY.replicate.ready.includes('API Token'), 'Replicate ready copy must not mention "API Token"');
assert.ok(BYOK_COPY.replicate.missing.includes('Replicate API Token'), 'Replicate missing copy must stay "Replicate API Token"');
for (const provider of PROVIDERS.filter((p) => p !== 'replicate')) {
  const noun = BYOK_COPY[provider].missing.replace(' is not configured.', '');
  assert.ok(BYOK_COPY[provider].ready.startsWith(noun), `${provider} ready/missing noun drifted apart`);
}

// ── 2. Toasts de presets (literales inline en la pestana Web) ──────────────
const tabWeb = read('src/ui/settings/tabWeb.ts');
const PRESET_TOASTS = [
  "toast('Preset applied: Optimal Hybrid (Sinc DSP + AI Outpainting/Denoise/Pitch)', 'success')",
  "toast('Preset applied: Maximum Quality AI-Assisted (8/8 stages)', 'success')",
];
for (const line of PRESET_TOASTS) {
  assert.equal(tabWeb.split(line).length - 1, 1, `preset toast must appear exactly once: ${line}`);
}
assert.ok(tabWeb.includes("'#btn-preset-hybrid'"), 'hybrid preset button binding disappeared');
assert.ok(tabWeb.includes("'#btn-preset-all-ai'"), 'all-AI preset button binding disappeared');

// ── 3. Nombre del producto ─────────────────────────────────────────────────
assert.equal(NAVBAR_ABOUT_DIALOG.appName, 'NEURON MODELmaker', 'About dialog product name changed');
assert.equal(NAVBAR_ABOUT_DIALOG.author, 'ABDSynths', 'About dialog author changed');
const htmlTitle = /<title>([^<]+)<\/title>/.exec(read('index.html'))?.[1];
assert.equal(htmlTitle, 'NEURON MODELmaker — ABDSynths', 'index.html <title> product name changed');

// ── 4. Etiquetas de navbar (menus resueltos + HUD) ─────────────────────────
interface MenuNode {
  id?: number;
  label?: string;
  items?: MenuNode[];
  children?: MenuNode[];
  submenu?: MenuNode[];
}

function labelsById(menus: MenuNode[]): Map<number, string> {
  const out = new Map<number, string>();
  const visit = (nodes: MenuNode[]): void => {
    for (const node of nodes) {
      if (typeof node.id === 'number' && typeof node.label === 'string') out.set(node.id, node.label);
      const kids = node.items ?? node.children ?? node.submenu;
      if (kids) visit(kids);
    }
  };
  visit(menus);
  return out;
}

const MENU_COPY: ReadonlyArray<readonly [number, string, string]> = [
  [301, 'Generate Neuron Model (Compile)', 'Generar Modelo Neuron (Compilar)'],
  [3011, 'Model Settings & Engine...', 'Ajustes del Modelo y Motor...'],
  [3015, 'Batch Multi-Model Creator...', 'Creador Multi-Modelo por Lotes...'],
  [3010, 'Guided Creation Wizard (4 Steps)...', 'Asistente Guiado en 4 Pasos...'],
  [3017, 'AutoLoop All Zones', 'AutoLoop en todas las zonas'],
  [904, 'About ABDNeuModMakr', 'Acerca de ABDNeuModMakr'],
];

const originalLocale: AppLocale = getAppLocale();
try {
  for (const [localeIndex, locale] of (['en', 'es'] as const).entries()) {
    setAppLocale(locale);
    const labels = labelsById(buildNavbarMenus(locale) as unknown as MenuNode[]);
    for (const [id, enLabel, esLabel] of MENU_COPY) {
      const expected = localeIndex === 0 ? enLabel : esLabel;
      assert.equal(labels.get(id), expected, `navbar menu ${id} (${locale}) label changed`);
    }
    assert.equal(labels.size >= 50, true, `navbar (${locale}) should expose the full menu tree`);
    assert.equal(tApp('navbar.helpAbout'), locale === 'en' ? 'About ABDNeuModMakr' : 'Acerca de ABDNeuModMakr');
  }

  const HUD_COPY: ReadonlyArray<readonly [string, string, string]> = [
    ['hudTargetModel', 'TARGET MODEL:', 'MODELO DESTINO:'],
    ['hudMidiReady', '128/128 MIDI KEYS READY', '128/128 TECLAS MIDI LISTAS'],
    ['hudMidiOk', '128/128 MIDI KEYS OK', '128/128 TECLAS MIDI OK'],
    ['hudMidiGaps', 'GAPS DETECTED', 'HUECOS DETECTADOS'],
  ];
  for (const [localeIndex, locale] of (['en', 'es'] as const).entries()) {
    setAppLocale(locale);
    for (const [key, enText, esText] of HUD_COPY) {
      assert.equal(tApp(`navbar.${key}`), localeIndex === 0 ? enText : esText, `HUD ${key} (${locale}) copy changed`);
    }
  }
} finally {
  setAppLocale(originalLocale);
}

console.log('=== i18n Critical Copy Contract Suite ===');
console.log(`  [OK] 1. ${PROVIDERS.length * 2} BYOK status messages (Replicate divergence preserved)`);
console.log(`  [OK] 2. ${PRESET_TOASTS.length} preset toasts pinned to their buttons`);
console.log('  [OK] 3. Product name consistent in About dialog and <title>');
console.log(`  [OK] 4. ${MENU_COPY.length} navbar menu labels + 4 HUD labels pinned in EN/ES`);
console.log('=== ALL I18N CONTRACT CHECKS PASSED ===');

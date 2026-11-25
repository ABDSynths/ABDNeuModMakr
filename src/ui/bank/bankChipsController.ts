// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — BankDrawer Category Filter Chips & Footer Status
// ─────────────────────────────────────────────────────────

import {
  bankChipsHtml,
  bindBankChips,
  type BankChipItem,
} from '@abdsynths/shared/components/bank/bankChips.js';
import { getAppLocale, tApp } from '../../core/i18n.ts';
import { PARAMETER_SETS } from '../../core/index.ts';
import { AXIONIK_CATEGORIES } from '../../core/modelSlug.ts';
import type {
  BankDrawerHandlers,
  BankDrawerHost,
  BankDrawerShell,
  BankDrawerState,
} from './types.ts';

function buildParamSetItems(
  allLabel: string,
  totalCount: number,
  counts: Record<number, number>
): BankChipItem[] {
  const items: BankChipItem[] = [{ id: 'all', label: allLabel, count: totalCount }];
  for (let i = 0; i <= 9; i++) {
    const count = counts[i] || 0;
    const ps = PARAMETER_SETS[i];
    const setName = ps ? ps.name : `Set ${i}`;
    items.push({
      id: String(i),
      label: ps ? ps.category : setName,
      count,
      catClass: `cat-${i}`,
      title: setName,
      prefixHtml: `<strong class="cat-${i}">${i}:</strong> `,
    });
  }
  return items;
}

export function buildBankChipItems(
  state: BankDrawerState,
  handlers: BankDrawerHandlers
): { items: BankChipItem[]; activeId: string } | null {
  const allLabel = tApp('bankDrawer.filterAll');
  if (state.activeTab === 'models' && state.currentBank) {
    const counts: Record<number, number> = {};
    for (const m of state.currentBank.models) {
      counts[m.parameterSet] = (counts[m.parameterSet] || 0) + 1;
    }
    const items = buildParamSetItems(allLabel, state.currentBank.models.length, counts);
    return {
      items,
      activeId:
        state.selectedModelCategory === 'all' ? 'all' : String(state.selectedModelCategory),
    };
  }
  if (state.activeTab === 'library') {
    const entries = handlers.onRequestLibrary?.() ?? [];
    const counts: Record<number, number> = {};
    let pending = 0;
    for (const e of entries) {
      if (e.parameterSet === null) pending++;
      else counts[e.parameterSet] = (counts[e.parameterSet] || 0) + 1;
    }
    const items = buildParamSetItems(allLabel, entries.length, counts);
    if (pending > 0 || entries.length === 0) {
      items.push({
        id: 'pending',
        label: getAppLocale() === 'es' ? 'Pendiente' : 'Pending',
        count: pending,
        catClass: 'cat-neutral',
        title: getAppLocale() === 'es' ? 'Aún no escaneado' : 'Not scanned yet',
      });
    }
    return { items, activeId: state.selectedLibraryCategory };
  }
  if (state.activeTab === 'axionik') {
    const entries = handlers.onRequestAxionik?.() ?? [];
    const counts: Record<string, number> = {};
    for (const e of entries) {
      counts[e.category] = (counts[e.category] || 0) + 1;
    }
    const items: BankChipItem[] = [{ id: 'all', label: allLabel, count: entries.length }];
    for (const cat of AXIONIK_CATEGORIES) {
      items.push({ id: cat.name, label: cat.name, count: counts[cat.name] || 0 });
    }
    return { items, activeId: state.selectedAxionikCategory };
  }
  return null;
}

export function renderBankChipsRow(host: BankDrawerHost): void {
  const shell = host.getShell();
  if (!shell) return;
  host.setChipsUnbind(null);
  const built = buildBankChipItems(host.state, host.handlers);
  if (!built) {
    shell.toolbarEl.innerHTML = '';
    return;
  }
  shell.toolbarEl.innerHTML =
    '<div class="ndb-chips-row bank-shell-chips-row" id="ndb-cat-chips-row"></div>';
  const row = shell.toolbarEl.querySelector('#ndb-cat-chips-row') as HTMLElement;
  row.innerHTML = bankChipsHtml(built.items, built.activeId);
  host.setChipsUnbind(
    bindBankChips(row, (id) => {
      if (host.state.activeTab === 'models') {
        host.state.selectedModelCategory = id === 'all' ? 'all' : parseInt(id || '0', 10);
      } else if (host.state.activeTab === 'library') {
        host.state.selectedLibraryCategory = id;
      } else if (host.state.activeTab === 'axionik') {
        host.state.selectedAxionikCategory = id;
      }
      host.renderChips();
      host.renderActiveTab();
    })
  );
}

export function updateBankFooterSelection(
  state: BankDrawerState,
  handlers: BankDrawerHandlers,
  shell: BankDrawerShell
): void {
  const mCount = state.currentBank?.models.length ?? 0;
  const pCount = state.currentBank?.presets.length ?? 0;
  const parts: string[] = [];
  if (state.visibleTabs.includes('models')) {
    parts.push(`${mCount} model${mCount === 1 ? '' : 's'}`);
  }
  if (state.visibleTabs.includes('presets')) {
    parts.push(`${pCount} preset${pCount === 1 ? '' : 's'}`);
  }
  if (state.visibleTabs.includes('library')) {
    const lCount = handlers.onRequestLibrary?.().length ?? 0;
    parts.push(`${lCount} in library`);
  }
  const base = parts.join(' | ');
  const sel =
    state.selectedSlot === null
      ? undefined
      : state.currentBank?.models.find((m) => m.slot === state.selectedSlot);
  shell.setFootSlot(
    state.selectedSlot === null ? 'BANK' : `#${String(state.selectedSlot).padStart(3, '0')}`
  );
  if (state.activeTab === 'library' && state.selectedLibrarySlot !== null) {
    const entry = handlers.onRequestLibrary?.().find((e) => e.slot === state.selectedLibrarySlot);
    shell.setFooterStatus(entry ? `${base} | Sel: ${entry.name || entry.folderName}` : base);
    return;
  }
  if (state.activeTab === 'axionik' && state.selectedAxionikSlug !== null) {
    const entry = handlers.onRequestAxionik?.().find((e) => e.slug === state.selectedAxionikSlug);
    shell.setFooterStatus(entry ? `${base} | Sel: ${entry.name} (${entry.slug})` : base);
    return;
  }
  if (state.activeTab === 'presets' && state.selectedPresetSlot !== null) {
    const preset = state.currentBank?.presets.find((p) => p.slot === state.selectedPresetSlot);
    shell.setFooterStatus(
      preset
        ? `${base} | Sel: ${preset.name} (→ Model #${String(preset.modelIndex).padStart(3, '0')})`
        : base
    );
    return;
  }
  shell.setFooterStatus(sel ? `${base} | Sel: ${sel.name}` : base);
}

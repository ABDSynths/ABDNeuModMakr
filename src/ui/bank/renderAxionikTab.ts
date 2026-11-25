// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — BankDrawer AxionikDB Tab Renderer
// ─────────────────────────────────────────────────────────

import { bankCardHtml } from '@abdsynths/shared/components/bank/bankCard.js';
import { escHtml } from '../escape.ts';
import { ICONS } from '../icons.ts';
import {
  bindAxionikToolbarEvents,
  buildAxionikToolbarHtml,
  handleAxionikCardAction,
} from './axionikActions.ts';
import type { BankDrawerHost } from './types.ts';

export function renderAxionikTab(host: BankDrawerHost): void {
  const shell = host.getShell();
  if (!shell) return;
  const container = shell.contentEl;
  const entries = host.handlers.onRequestAxionik?.() ?? [];

  const sublibSet = new Set<string>(['Default']);
  for (const e of entries) {
    if (e.sublibrary && e.sublibrary.trim().length > 0) {
      sublibSet.add(e.sublibrary.trim());
    }
  }
  const sublibList = Array.from(sublibSet).sort((a, b) =>
    a === 'Default' ? -1 : b === 'Default' ? 1 : a.localeCompare(b)
  );

  const selSub = host.state.selectedAxionikSublibrary;
  const inSublib =
    selSub === 'all'
      ? entries
      : entries.filter((e) => (e.sublibrary || 'Default').toLowerCase() === selSub.toLowerCase());

  const selCat = host.state.selectedAxionikCategory;
  const inCategory =
    selCat === 'all' ? inSublib : inSublib.filter((e) => e.category === selCat);

  const q = host.state.filterQuery.toLowerCase();
  const filtered = q
    ? inCategory.filter(
        (e) =>
          (e.name || '').toLowerCase().includes(q) ||
          (e.slug || '').toLowerCase().includes(q) ||
          (e.category || '').toLowerCase().includes(q) ||
          (e.sublibrary || '').toLowerCase().includes(q)
      )
    : inCategory;

  const sorted = [...filtered];
  if (host.state.axionikSortMode === 'ordinal') {
    sorted.sort((a, b) => (a.sublibraryOrdinal ?? 999) - (b.sublibraryOrdinal ?? 999));
  } else if (host.state.axionikSortMode === 'name') {
    sorted.sort((a, b) => a.name.localeCompare(b.name));
  } else if (host.state.axionikSortMode === 'date') {
    sorted.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }

  shell.setBadge(
    sorted.length === entries.length
      ? `${entries.length} IN AXIONIKDB`
      : `${sorted.length} / ${entries.length} IN AXIONIKDB`
  );

  if (entries.length === 0) {
    container.innerHTML = `
      <div class="neurondb-empty-state">
        <span class="empty-icon">${ICONS.database}</span>
        <span class="empty-msg">No models in AxionikDB library yet</span>
        <span class="ndb-dim">Save your extended models to AxionikDB or configure the library folder in Settings.</span>
        <button type="button" class="btn btn-xs btn-primary ndb-empty-action" id="btn-axionik-configure">
          <span class="btn-icon">${ICONS.folder}</span>
          <span>Configure AxionikDB Folder...</span>
        </button>
      </div>
    `;
    container.querySelector('#btn-axionik-configure')?.addEventListener('click', () => {
      host.handlers.onConfigureAxionikDbFolder?.();
    });
    return;
  }

  const toolbarHtml = buildAxionikToolbarHtml(
    entries,
    sublibList,
    selSub,
    host.state.axionikSortMode
  );

  if (sorted.length === 0) {
    const emptyMsg = host.state.filterQuery
      ? `No AxionikDB models matching "${escHtml(host.state.filterQuery)}"`
      : `No AxionikDB models in ${selSub === 'all' ? 'this category' : `sub-library "${escHtml(selSub)}"`}`;
    container.innerHTML = `
      ${toolbarHtml}
      <div class="neurondb-empty-state">
        <span class="empty-icon">${ICONS.database}</span>
        <span class="empty-msg">${emptyMsg}</span>
      </div>
    `;
    bindAxionikToolbarEvents(host);
    return;
  }

  container.innerHTML = `
    ${toolbarHtml}
    <div class="ndb-grid axionik-grid">
      ${sorted
        .map((e, idx) => {
          const catClass = `cat-${e.parameterSet ?? 0}`;
          const iconKey = `param${e.parameterSet ?? 0}` as keyof typeof ICONS;
          const subLabel = e.sublibrary || 'Default';
          const ordLabel = e.sublibraryOrdinal ? `#${e.sublibraryOrdinal}` : `#${idx + 1}`;
          const cardActions = [
            { id: 'load', label: 'Load', title: `Load Model "${e.name}" into the editor` },
            { id: 'duplicate', label: 'Duplicate', title: 'Duplicate / Save As...', iconHtml: ICONS.layers },
            { id: 'move', label: 'Move...', title: 'Move to another sub-library', iconHtml: ICONS.folder },
          ];
          if (host.state.axionikSortMode === 'ordinal') {
            cardActions.push({ id: 'up', label: '▲', title: 'Move Up in ordinal order' });
            cardActions.push({ id: 'down', label: '▼', title: 'Move Down in ordinal order' });
          }
          return bankCardHtml({
            slot: idx,
            catClass,
            catLabel: e.category,
            name: e.name,
            iconHtml: ICONS[iconKey] || ICONS.database,
            badges: [
              `${subLabel} (${ordLabel})`,
              `${e.zoneCount} Zones`,
              `Set ${e.parameterSet}`,
              e.hasCover ? 'Cover OK' : 'No Cover',
            ],
            actions: cardActions,
            selected: e.slug === host.state.selectedAxionikSlug,
          });
        })
        .join('')}
    </div>
  `;

  bindAxionikToolbarEvents(host);
  host.bindCards({
    onCardClick: (slot) => {
      const item = sorted[slot];
      if (item) {
        host.state.selectedAxionikSlug = item.slug;
        host.updateFooterSelection();
      }
    },
    onCardDblClick: (slot) => {
      const item = sorted[slot];
      if (item) {
        host.state.selectedAxionikSlug = item.slug;
        host.handlers.onPickAxionik?.(item.slug);
      }
    },
    onAction: ({ slot, action }) => handleAxionikCardAction(host, sorted, slot, action),
  });
}

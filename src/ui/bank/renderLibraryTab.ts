// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — BankDrawer Library Tab Renderer
// ─────────────────────────────────────────────────────────

import { bankCardHtml } from '@abdsynths/shared/components/bank/bankCard.js';
import { PARAMETER_SETS } from '../../core/index.ts';
import { escHtml } from '../escape.ts';
import { ICONS } from '../icons.ts';
import type { BankDrawerHost } from './types.ts';

export function renderLibraryTab(host: BankDrawerHost): void {
  const shell = host.getShell();
  if (!shell) return;
  const container = shell.contentEl;
  const entries = host.handlers.onRequestLibrary?.() ?? [];

  const cat = host.state.selectedLibraryCategory;
  const inCategory =
    cat === 'all'
      ? entries
      : cat === 'pending'
        ? entries.filter((e) => e.parameterSet === null)
        : entries.filter((e) => e.parameterSet === parseInt(cat, 10));
  const q = host.state.filterQuery;
  const filtered = q
    ? inCategory.filter(
        (e) =>
          (e.name || '').toLowerCase().includes(q) ||
          (e.folderName || '').toLowerCase().includes(q) ||
          String(e.slot).includes(q) ||
          `#${String(e.slot).padStart(3, '0')}`.includes(q)
      )
    : inCategory;

  shell.setBadge(
    filtered.length === entries.length
      ? `${entries.length} IN LIBRARY`
      : `${filtered.length} / ${entries.length} IN LIBRARY`
  );

  if (entries.length === 0) {
    container.innerHTML = `
      <div class="neurondb-empty-state">
        <span class="empty-icon">${ICONS.folder}</span>
        <span class="empty-msg">No library folder scanned yet</span>
        <span class="ndb-dim">Select a NeuronDB library folder to browse its models here.</span>
        <button type="button" class="btn btn-xs btn-primary ndb-empty-action" id="btn-library-configure">
          <span class="btn-icon">${ICONS.folder}</span>
          <span>Select Library Folder...</span>
        </button>
      </div>
    `;
    container.querySelector('#btn-library-configure')?.addEventListener('click', () => {
      host.handlers.onConfigureNeuronDbFolder?.();
    });
    return;
  }

  if (filtered.length === 0) {
    const emptyMsg = q
      ? `No library models found matching "${escHtml(q)}"`
      : 'No library models in this category yet';
    container.innerHTML = `
      <div class="neurondb-empty-state">
        <span class="empty-icon">${ICONS.folder}</span>
        <span class="empty-msg">${emptyMsg}</span>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="ndb-grid">
      ${filtered
        .map((e) => {
          const ps = e.parameterSet !== null ? PARAMETER_SETS[e.parameterSet] : null;
          const catClass = ps ? `cat-${ps.id}` : 'cat-neutral';
          const catName = ps ? `${ps.id}: ${ps.name}` : 'Pending';
          const iconKey = ps ? (`param${ps.id}` as keyof typeof ICONS) : 'database';
          const range =
            e.lowKey !== null && e.highKey !== null
              ? `MM ${e.lowKey}..${e.highKey}`
              : (e.folderName ?? '');
          return bankCardHtml({
            slot: e.slot,
            catClass,
            catLabel: catName,
            name: e.name || e.folderName,
            iconHtml: ICONS[iconKey] || ICONS.database,
            badges: [
              ...(e.zoneCount !== null ? [`${e.zoneCount} Zone${e.zoneCount === 1 ? '' : 's'}`] : []),
              ...(e.complexity !== null ? [`Lvl ${e.complexity}`] : []),
              range,
            ],
            actions: [
              {
                id: 'load',
                label: 'Load',
                title: `Load library Model #${String(e.slot).padStart(3, '0')} into the editor`,
              },
            ],
            selected: e.slot === host.state.selectedLibrarySlot,
          });
        })
        .join('')}
    </div>
  `;

  host.bindCards({
    onCardClick: (slot) => host.setSelectedLibrary(slot),
    onCardDblClick: (slot) => {
      host.setSelectedLibrary(slot);
      host.handlers.onPickLibrary?.(slot);
    },
    onAction: ({ slot, action }) => {
      if (action !== 'load') return;
      host.setSelectedLibrary(slot);
      host.handlers.onPickLibrary?.(slot);
    },
  });
}

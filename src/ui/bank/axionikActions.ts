// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — BankDrawer AxionikDB Toolbar & Card Actions
// ─────────────────────────────────────────────────────────

import type { AxionikDbModelEntry } from '../../core/bridge/BridgeClient.ts';
import { escAttr, escHtml } from '../escape.ts';
import { ICONS } from '../icons.ts';
import { confirmDialog, promptDialog, toast } from '../notify.ts';
import type { AxionikSortMode, BankDrawerHost } from './types.ts';

export function buildAxionikToolbarHtml(
  entries: AxionikDbModelEntry[],
  sublibList: string[],
  selectedSublib: string,
  sortMode: AxionikSortMode
): string {
  const currentSubModelsCount = entries.filter(
    (e) => (e.sublibrary || 'Default').toLowerCase() === selectedSublib.toLowerCase()
  ).length;
  const canDeleteSub =
    selectedSublib !== 'all' &&
    selectedSublib.toLowerCase() !== 'default' &&
    currentSubModelsCount === 0;

  const sublibOptionsHtml = sublibList
    .map((s) => {
      const count = entries.filter(
        (e) => (e.sublibrary || 'Default').toLowerCase() === s.toLowerCase()
      ).length;
      const sel = s.toLowerCase() === selectedSublib.toLowerCase() ? 'selected' : '';
      return `<option value="${escAttr(s)}" ${sel}>${escHtml(s)} (${count})</option>`;
    })
    .join('');

  return `
    <div class="axionik-sublib-toolbar">
      <div class="bank-inline-row">
        <span class="bank-toolbar-label">Sub-library:</span>
        <select id="sel-axionik-sublib" class="form-control bank-toolbar-select">
          <option value="all" ${selectedSublib === 'all' ? 'selected' : ''}>All Sub-libraries (${entries.length})</option>
          ${sublibOptionsHtml}
        </select>
        <button type="button" class="btn btn-xs btn-outline" id="btn-axionik-new-sublib" title="Create new sub-library">
          ${ICONS.plus} New
        </button>
        <button type="button" class="btn btn-xs btn-outline bank-del-btn" id="btn-axionik-del-sublib" title="Delete current sub-library (must be empty)" ${canDeleteSub ? '' : 'disabled'}>
          ${ICONS.trash} Delete
        </button>
      </div>
      <div class="bank-inline-row">
        <span class="bank-toolbar-label">Sort:</span>
        <select id="sel-axionik-sort" class="form-control bank-toolbar-select">
          <option value="ordinal" ${sortMode === 'ordinal' ? 'selected' : ''}>Ordinal # (Manual)</option>
          <option value="name" ${sortMode === 'name' ? 'selected' : ''}>Name (A-Z)</option>
          <option value="date" ${sortMode === 'date' ? 'selected' : ''}>Recent Date</option>
        </select>
      </div>
    </div>
  `;
}

export async function handleAxionikCardAction(
  host: BankDrawerHost,
  sorted: AxionikDbModelEntry[],
  slot: number,
  action: string
): Promise<void> {
  const item = sorted[slot];
  if (!item) return;
  host.state.selectedAxionikSlug = item.slug;

  if (action === 'load') {
    host.handlers.onPickAxionik?.(item.slug);
  } else if (action === 'duplicate') {
    host.handlers.onDuplicateAxionik?.(item.slug);
  } else if (action === 'move') {
    const currentSub = item.sublibrary || 'Default';
    const entered = await promptDialog(
      `Move "${item.name}" to sub-library (e.g. Default, Pads, Lead):`,
      currentSub,
      { title: 'Move Model', confirmLabel: 'Move' }
    );
    if (!entered || !entered.trim() || entered.trim() === currentSub) return;
    const targetSub = entered.trim();
    try {
      await host.handlers.onMoveAxionikModel?.(item.slug, targetSub);
      item.sublibrary = targetSub;
      host.renderActiveTab();
      toast(`Moved "${item.name}" to "${targetSub}"`, 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      toast(`Failed to move model: ${msg}`, 'error');
    }
  } else if (action === 'up' && slot > 0) {
    const prev = sorted[slot - 1];
    const curOrd = item.sublibraryOrdinal ?? slot + 1;
    item.sublibraryOrdinal = prev.sublibraryOrdinal ?? slot;
    prev.sublibraryOrdinal = curOrd;
    const orderedSlugs = sorted.map((m) => m.slug);
    orderedSlugs[slot] = prev.slug;
    orderedSlugs[slot - 1] = item.slug;
    await host.handlers.onReorderSublibrary?.(item.sublibrary || 'Default', orderedSlugs);
    host.renderActiveTab();
  } else if (action === 'down' && slot < sorted.length - 1) {
    const next = sorted[slot + 1];
    const curOrd = item.sublibraryOrdinal ?? slot + 1;
    item.sublibraryOrdinal = next.sublibraryOrdinal ?? slot + 2;
    next.sublibraryOrdinal = curOrd;
    const orderedSlugs = sorted.map((m) => m.slug);
    orderedSlugs[slot] = next.slug;
    orderedSlugs[slot + 1] = item.slug;
    await host.handlers.onReorderSublibrary?.(item.sublibrary || 'Default', orderedSlugs);
    host.renderActiveTab();
  }
}

export function bindAxionikToolbarEvents(host: BankDrawerHost): void {
  const shell = host.getShell();
  if (!shell) return;
  const container = shell.contentEl;

  const selSub = container.querySelector<HTMLSelectElement>('#sel-axionik-sublib');
  selSub?.addEventListener('change', () => {
    host.state.selectedAxionikSublibrary = selSub.value;
    host.renderActiveTab();
  });

  const selSort = container.querySelector<HTMLSelectElement>('#sel-axionik-sort');
  selSort?.addEventListener('change', () => {
    host.state.axionikSortMode = selSort.value as AxionikSortMode;
    host.renderActiveTab();
  });

  container.querySelector('#btn-axionik-new-sublib')?.addEventListener('click', async () => {
    const entered = await promptDialog('Enter new Sub-library name:', '', {
      title: 'New Sub-library',
      confirmLabel: 'Create',
    });
    if (!entered || !entered.trim()) return;
    const clean = entered.trim();
    try {
      await host.handlers.onCreateSublibrary?.(clean);
      host.state.selectedAxionikSublibrary = clean;
      host.renderActiveTab();
      toast(`Created sub-library "${clean}"`, 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      toast(`Failed to create sub-library: ${msg}`, 'error');
    }
  });

  container.querySelector('#btn-axionik-del-sublib')?.addEventListener('click', async () => {
    const subName = host.state.selectedAxionikSublibrary;
    if (subName === 'all' || subName.toLowerCase() === 'default') return;
    const confirmed = await confirmDialog(
      `Are you sure you want to delete the empty sub-library "${subName}"?`,
      { confirmLabel: 'Delete Sub-library', cancelLabel: 'Cancel' }
    );
    if (!confirmed) return;
    try {
      await host.handlers.onDeleteSublibrary?.(subName);
      host.state.selectedAxionikSublibrary = 'all';
      host.renderActiveTab();
      toast(`Deleted sub-library "${subName}"`, 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      toast(`Cannot delete sub-library: ${msg}`, 'error');
    }
  });
}

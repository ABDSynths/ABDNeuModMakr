// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — BankDrawer Presets Tab Renderer
// ─────────────────────────────────────────────────────────

import { bankCardHtml } from '@abdsynths/shared/components/bank/bankCard.js';
import { escHtml } from '../escape.ts';
import { ICONS } from '../icons.ts';
import { getPresetCategoryInfo, type BankDrawerHost } from './types.ts';

export function renderPresetsTab(host: BankDrawerHost): void {
  const shell = host.getShell();
  const currentBank = host.state.currentBank;
  if (!shell || !currentBank) return;
  const container = shell.contentEl;
  const totalPresets = currentBank.presets.length;

  if (totalPresets === 0) {
    shell.setBadge('0 PRESETS');
    container.innerHTML = `
      <div class="neurondb-empty-state">
        <span class="empty-icon">${ICONS.sliders}</span>
        <span class="empty-msg">No sound presets loaded</span>
        <span class="ndb-dim">Presets are loaded from NeuronDB/Sounds or your library folder.</span>
        <button type="button" class="btn btn-xs btn-primary ndb-empty-action" id="btn-configure-neurondb-lib">
          <span class="btn-icon">${ICONS.folder}</span>
          <span>Configure NeuronDB Library Folder...</span>
        </button>
      </div>
    `;
    container.querySelector('#btn-configure-neurondb-lib')?.addEventListener('click', () => {
      host.handlers.onConfigureNeuronDbFolder?.();
    });
    return;
  }

  const q = host.state.filterQuery;
  const filtered = q
    ? currentBank.presets.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          String(p.slot).includes(q) ||
          String(p.modelIndex).includes(q)
      )
    : currentBank.presets;

  shell.setBadge(
    filtered.length === totalPresets
      ? `${totalPresets} PRESETS`
      : `${filtered.length} / ${totalPresets} PRESETS`
  );

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="neurondb-empty-state">
        <span class="empty-icon">${ICONS.sliders}</span>
        <span class="empty-msg">No presets found matching "${escHtml(q)}"</span>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="ndb-grid">
      ${filtered
        .map((p) => {
          const catInfo = getPresetCategoryInfo(p.category);
          return bankCardHtml({
            slot: p.slot,
            catClass: catInfo.catClass,
            catLabel: p.category || 'Preset',
            name: p.name,
            iconHtml: catInfo.icon,
            badges: [
              `Uses Model #${String(p.modelIndex).padStart(3, '0')}`,
              `${p.parameterCount} params`,
            ],
            actions: [
              {
                id: 'load',
                label: 'Load Sound',
                title: `Load Sound Preset #${String(p.slot).padStart(3, '0')}`,
              },
            ],
            selected: p.slot === host.state.selectedPresetSlot,
          });
        })
        .join('')}
    </div>
  `;

  host.bindCards({
    onCardClick: (slot) => host.setSelectedPreset(slot),
    onCardDblClick: (slot) => {
      const card = filtered.find((p) => p.slot === slot);
      host.setSelectedPreset(slot);
      if (card) host.servePreset(slot, card.name, card.modelIndex);
    },
    onAction: ({ slot, action }) => {
      if (action !== 'load') return;
      const card = filtered.find((p) => p.slot === slot);
      host.setSelectedPreset(slot);
      if (card) host.servePreset(slot, card.name, card.modelIndex);
    },
  });
}

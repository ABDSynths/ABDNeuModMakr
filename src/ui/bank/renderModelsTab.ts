// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — BankDrawer Models Tab Renderer
// ─────────────────────────────────────────────────────────

import { bankCardHtml } from '@abdsynths/shared/components/bank/bankCard.js';
import { isSafeCoverDataUrl } from '../../core/bankService.ts';
import { getAppLocale, tApp } from '../../core/i18n.ts';
import { PARAMETER_SETS } from '../../core/index.ts';
import { escAttr, escHtml } from '../escape.ts';
import { ICONS } from '../icons.ts';
import { confirmDialog, toast } from '../notify.ts';
import type { BankDrawerHost } from './types.ts';

export function confirmClearBankModels(host: BankDrawerHost): void {
  const bank = host.state.currentBank;
  if (!bank || bank.models.length === 0) {
    toast('There are no generated models to clear in this bank.', 'warning');
    return;
  }
  void confirmDialog(
    `Clear all ${bank.models.length} generated model(s) from the bank? This cannot be undone.`,
    { confirmLabel: 'Clear all', danger: true }
  ).then((ok) => {
    if (ok) host.handlers.onClearModels?.();
  });
}

export function renderModelsTab(host: BankDrawerHost): void {
  const shell = host.getShell();
  const currentBank = host.state.currentBank;
  if (!shell || !currentBank) return;
  const container = shell.contentEl;
  const totalModels = currentBank.models.length;

  if (totalModels === 0) {
    shell.setBadge('0 MODELS');
    container.innerHTML = `
      <div class="neurondb-empty-state">
        <span class="empty-icon">${ICONS.database}</span>
        <span class="empty-msg">No models generated in this bank yet</span>
        <span class="ndb-dim">Create zones, assign samples, and click Process to generate models.</span>
      </div>
    `;
    return;
  }

  const inCategory =
    host.state.selectedModelCategory === 'all'
      ? currentBank.models
      : currentBank.models.filter((m) => m.parameterSet === host.state.selectedModelCategory);
  const q = host.state.filterQuery;
  const filtered = q
    ? inCategory.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          String(m.slot).includes(q) ||
          `#${String(m.slot).padStart(3, '0')}`.includes(q) ||
          (PARAMETER_SETS[m.parameterSet]?.name.toLowerCase().includes(q) ?? false)
      )
    : inCategory;

  shell.setBadge(
    filtered.length === totalModels
      ? `${totalModels} MODELS`
      : `${filtered.length} / ${totalModels} MODELS`
  );

  if (filtered.length === 0) {
    const emptyMsg = q
      ? `No models found matching "${escHtml(q)}"`
      : 'No models in this category yet';
    container.innerHTML = `
      <div class="neurondb-empty-state">
        <span class="empty-icon">${ICONS.database}</span>
        <span class="empty-msg">${emptyMsg}</span>
      </div>
    `;
    return;
  }

  const es = getAppLocale() === 'es';
  container.innerHTML = `
    <div class="ndb-grid">
      ${filtered
        .map((m) => {
          const ps = PARAMETER_SETS[m.parameterSet];
          const catClass = ps ? `cat-${ps.id}` : 'cat-neutral';
          const catName = ps ? `${ps.id}: ${ps.name}` : `Set ${m.parameterSet}`;
          const iconKey = ps ? (`param${ps.id}` as keyof typeof ICONS) : 'database';
          const dep = host.state.dbEvaluation?.modelDependencies.get(m.slot);
          const usedCount = dep ? dep.usedByPresetSlots.length : 0;
          const usageBadge =
            usedCount > 0
              ? `${usedCount} ${tApp('bankDrawer.badgeSounds')}`
              : es ? 'Sin uso' : 'Unused';
          const safeCover = isSafeCoverDataUrl(m.coverWebpDataUrl) ? m.coverWebpDataUrl : undefined;
          const cardIconHtml = safeCover
            ? `<img src="${escAttr(safeCover)}" alt="${escAttr(m.name)}" class="ndb-card-cover-img" />`
            : ICONS[iconKey] || ICONS.database;
          const zoneWord =
            m.zoneCount === 1
              ? tApp('bankDrawer.badgeZoneSingular')
              : tApp('bankDrawer.badgeZonePlural');
          const badges = [`${m.zoneCount} ${zoneWord}`, `Lvl ${m.complexity}`, usageBadge];
          if (safeCover) badges.push('WEBP');
          return bankCardHtml({
            slot: m.slot,
            catClass,
            catLabel: catName,
            name: m.name,
            iconHtml: cardIconHtml,
            badges,
            actions: [
              { id: 'load', label: tApp('bankDrawer.btnLoad'), title: tApp('bankDrawer.btnLoadTitle') },
              {
                id: 'export',
                label: tApp('bankDrawer.btnCapsule'),
                kind: 'export',
                title: tApp('bankDrawer.btnCapsuleCardTitle'),
                iconHtml: ICONS.folder,
              },
            ],
            selected: m.slot === host.state.selectedSlot,
          });
        })
        .join('')}
    </div>
  `;

  host.bindCards({
    onCardClick: (slot) => host.setSelectedSlot(slot),
    onCardDblClick: (slot) => {
      host.setSelectedSlot(slot);
      host.handlers.onSelectModel(slot);
    },
    onAction: ({ slot, action }) => {
      if (action === 'export') {
        host.handlers.onExportModel(slot);
        return;
      }
      host.setSelectedSlot(slot);
      host.handlers.onSelectModel(slot);
    },
  });
}

// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — BankDrawer Shell Init, Locale Sync, Refresh & Quota
// ─────────────────────────────────────────────────────────

import { createBankShell } from '@abdsynths/shared/components/bank/bankShell.js';
import { getAppLocale, tApp } from '../../core/i18n.ts';
import { ICONS } from '../icons.ts';
import {
  getBankTabLabel,
  type BankDrawerHost,
  type BankDrawerShell,
  type BankTab,
} from './types.ts';

export function initBankDrawerShell(
  host: BankDrawerHost,
  container: HTMLElement
): BankDrawerShell {
  const es = getAppLocale() === 'es';
  const shell = createBankShell({
    title: tApp('bankDrawer.headerTitle'),
    badge: '0 ITEMS',
    tabs: host.state.visibleTabs.map((id) => ({ id, label: getBankTabLabel(id) })),
    activeTab: host.state.activeTab,
    searchPlaceholder: tApp('bankDrawer.searchPlaceholder'),
    headerActions: [
      {
        id: 'refresh',
        label: es ? 'Refrescar' : 'Refresh',
        title: es ? 'Reescanear carpeta de librería' : 'Refresh library folder (rescan)',
        iconHtml: ICONS.refresh,
      },
      {
        id: 'folder',
        label: es ? 'Carpeta' : 'Folder',
        title: es ? 'Configurar carpeta de librería NeuronDB' : 'Configure NeuronDB library folder',
        iconHtml: ICONS.folder,
      },
      {
        id: 'clear',
        label: es ? 'Vaciar' : 'Clear',
        title: tApp('bankDrawer.btnClearTitle'),
        iconHtml: ICONS.trash,
      },
      {
        id: 'close',
        label: es ? 'Cerrar' : 'Close',
        title: tApp('bankDrawer.btnCloseTitle'),
        iconHtml: ICONS.close,
      },
    ],
    onTabChange: (tab) => {
      host.state.activeTab = tab as BankTab;
      host.renderChips();
      host.renderActiveTab();
    },
    onSearch: (query) => {
      host.state.filterQuery = query;
      host.renderActiveTab();
    },
    onHeaderAction: (id) => {
      if (id === 'refresh') host.refreshBank();
      else if (id === 'folder') host.handlers.onConfigureNeuronDbFolder?.();
      else if (id === 'clear') host.confirmClearModels();
    },
    onFooterAction: (id) => {
      if (id === 'refresh') host.refreshBank();
      else if (id === 'folder') host.handlers.onConfigureNeuronDbFolder?.();
      else if (id === 'close') host.close();
    },
    onClose: () => host.close(),
  });

  shell.element.classList.add('is-closed');
  const iconEl = shell.element.querySelector('[data-shell-icon]');
  if (iconEl) iconEl.innerHTML = ICONS.database;
  const searchIconEl = shell.element.querySelector('[data-shell-search-icon]');
  if (searchIconEl) searchIconEl.innerHTML = ICONS.search;
  shell.setFootSlot('BANK');
  shell.setFooterStatus('No bank loaded');
  container.appendChild(shell.element);
  return shell;
}

export function syncBankShellLocale(
  shell: BankDrawerShell,
  visibleTabs: BankTab[]
): void {
  const titleEl = shell.element.querySelector('.bank-shell-title span:last-child, [data-shell-title]');
  if (titleEl) titleEl.textContent = tApp('bankDrawer.headerTitle');
  const searchInput = shell.element.querySelector<HTMLInputElement>(
    'input[type="search"], input[type="text"], .bank-shell-search input'
  );
  if (searchInput) searchInput.placeholder = tApp('bankDrawer.searchPlaceholder');
  visibleTabs.forEach((id) => {
    const tabBtn = shell.element.querySelector(`[data-tab="${id}"]`);
    if (tabBtn) {
      const labelSpan = tabBtn.querySelector('.bank-tab-label') ?? tabBtn.firstChild;
      if (labelSpan && labelSpan.nodeType === Node.TEXT_NODE) {
        labelSpan.textContent = `${getBankTabLabel(id)} `;
      } else if (labelSpan instanceof HTMLElement) {
        labelSpan.textContent = getBankTabLabel(id);
      }
    }
  });
}

export function refreshBankLibrary(host: BankDrawerHost): void {
  const shell = host.getShell();
  if (!shell) return;
  shell.setFooterStatus('Refreshing library…');
  shell.flashStatus('Refreshing library…', 'working');
  shell.setBusy('refresh', true);
  void (async () => {
    try {
      const res = await host.handlers.onRefreshLibrary?.();
      if (!res) {
        const msg = 'No library folder configured yet — use Folder…';
        host.getShell()?.setFooterStatus(msg);
        host.getShell()?.flashStatus(msg, 'ok');
        return;
      }
      host.updateCounters();
      host.renderChips();
      host.renderActiveTab();
      const time = new Date().toLocaleTimeString();
      const msg = `Library refreshed · ${res.models} models, ${res.presets} presets · ${time}`;
      host.getShell()?.setFooterStatus(msg);
      host.getShell()?.flashStatus(`Library refreshed · ${res.models} models, ${res.presets} presets`, 'ok');
    } catch (err) {
      const message = `Refresh failed: ${err instanceof Error ? err.message : String(err)}`;
      host.getShell()?.setFooterStatus(message);
      host.getShell()?.flashStatus(message, 'error');
    } finally {
      host.getShell()?.setBusy('refresh', false);
    }
  })();
}

export function checkBrowserStorageQuota(shell: BankDrawerShell | null): void {
  if (
    typeof navigator !== 'undefined' &&
    navigator.storage &&
    typeof navigator.storage.estimate === 'function'
  ) {
    navigator.storage
      .estimate()
      .then((est) => {
        if (est.quota && est.usage) {
          const pct = Math.round((est.usage / est.quota) * 100);
          if (pct >= 80) {
            shell?.setFooterStatus(
              `Storage warning: browser storage is ${pct}% full (${Math.round(est.usage / (1024 * 1024))}MB used). Consider uninstalling unused models in Settings.`
            );
          }
        }
      })
      .catch(() => {
        // Ignore storage estimate failure
      });
  }
}

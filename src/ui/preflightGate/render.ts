// ─────────────────────────────────────────────────────────
// Preflight gate — markup unificado de la compuerta
// Texto movido tal cual desde preflightGateView.ts (oleada 2V).
// ─────────────────────────────────────────────────────────

import { getAppLocale } from '../../core/i18n.ts';
import { escHtml } from '../escape.ts';
import { ICONS } from '../icons.ts';
import type { CommonPreflightGateModel } from './types.ts';

export function renderCommonPreflightGate(model: CommonPreflightGateModel): string {
  const isEs = getAppLocale() === 'es';
  const statusIcon =
    model.statusSeverity === 'error'
      ? ICONS.alert
      : model.statusSeverity === 'warn'
        ? ICONS.alert
        : ICONS.check;

  const cardsHtml =
    model.changes.length === 0
      ? `<div class="triage-empty">${escHtml(model.emptyChangesText)}</div>`
      : model.changes
          .map((item) => {
            const sevClass = `is-${item.severity}`;
            return `
              <div class="issue-card ${sevClass}">
                <div class="issue-head">
                  <span class="issue-title">${escHtml(item.title)}</span>
                  <span class="issue-tags">
                    <span class="issue-tag">${escHtml(item.categoryTag)}</span>
                    <span class="issue-tag ${sevClass}">${escHtml(item.severityTag)}</span>
                  </span>
                </div>
                <p class="issue-desc">${escHtml(item.description)}</p>
                <div class="issue-adapt"><strong>${isEs ? 'Qué voy a cambiar:' : 'What will change:'}</strong><span>${escHtml(item.adaptation)}</span></div>
              </div>`;
          })
          .join('');

  return `
    <div class="raw-preflight" data-preflight-kind="${escHtml(model.kind)}">
      <div class="preflight-status is-${model.statusSeverity}">
        <div class="preflight-status-head">
          <span class="preflight-status-title">
            <span class="preflight-status-icon">${statusIcon}</span>
            ${escHtml(model.sectionTitle)} — ${escHtml(model.statusTitle)}
          </span>
          <span class="preflight-status-meta">${escHtml(model.statusMeta)}</span>
        </div>
        <p>${escHtml(model.statusSummary)}</p>
      </div>

      <div class="preflight-issues">
        <span class="preflight-issues-title">${escHtml(model.changesHeading)}</span>
        ${cardsHtml}
      </div>
    </div>`;
}


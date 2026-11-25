// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Navbar Coverage Mini-Map & Auto-Repair Popover (P3.2)
// ─────────────────────────────────────────────────────────

import { getAppLocale } from '../../core/i18n.ts';
import type { Session } from '../../core/types.ts';
import { escHtml } from '../escape.ts';
import { ICONS } from '../icons.ts';

export function buildCoveragePopoverHtml(session: Session | null, errors: string[]): string {
  const es = getAppLocale() === 'es';
  const coverage = new Uint8Array(128);
  if (session) {
    for (const z of session.zones) {
      const low = Math.max(0, Math.min(127, z.lowKey));
      const high = Math.max(0, Math.min(127, z.highKey));
      for (let k = low; k <= high; k++) coverage[k]++;
    }
  }

  let segments = '';
  let currentType: 'gap' | 'ok' | 'overlap' | null = null;
  let startKey = 0;
  const flush = (endKey: number) => {
    if (currentType === null) return;
    const count = endKey - startKey + 1;
    const pct = ((count / 128) * 100).toFixed(2);
    segments += `<div class="minimap-segment is-${currentType}" style="width: ${pct}%" title="${startKey}–${endKey}: ${currentType.toUpperCase()} (${count})"></div>`;
  };
  for (let k = 0; k < 128; k++) {
    const t: 'gap' | 'ok' | 'overlap' = coverage[k] === 0 ? 'gap' : coverage[k] === 1 ? 'ok' : 'overlap';
    if (t !== currentType) {
      if (currentType !== null) flush(k - 1);
      currentType = t;
      startKey = k;
    }
  }
  flush(127);

  const hasErrors = errors.length > 0;
  return `
    <div class="nav-coverage-head">
      <strong>${es ? 'Mapa de Cobertura MIDI (0..127)' : 'MIDI Coverage Map (0..127)'}</strong>
      <span class="badge ${hasErrors ? 'badge-warning' : 'badge-success'}">${hasErrors ? `${errors.length} ${es ? 'avisos' : 'issues'}` : 'OK'}</span>
    </div>
    <div class="telemetry-minimap">${segments}</div>
    <div class="telemetry-minimap-labels"><span>C-1 (0)</span><span>C2 (36)</span><span>C4 (60)</span><span>C6 (84)</span><span>G9 (127)</span></div>
    ${hasErrors ? `<div class="nav-coverage-err">${escHtml(errors[0])}</div>` : ''}
    <div class="nav-coverage-actions">
      ${hasErrors ? `<button type="button" class="btn btn-xs btn-primary" id="btn-coverage-auto-repair">${ICONS.repair} ${es ? 'Auto-Reparar 0..127' : 'Auto-Repair 0..127'}</button>` : ''}
      <button type="button" class="btn btn-xs btn-outline" id="btn-coverage-open-audit">${ICONS.terminal} ${es ? 'Ver Auditoría' : 'Open Audit'}</button>
    </div>
  `;
}

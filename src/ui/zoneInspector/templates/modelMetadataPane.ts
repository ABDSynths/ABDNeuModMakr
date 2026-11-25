// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Extended Model Metadata & Tags Pane HTML
// ─────────────────────────────────────────────────────────

import {
  STANDARD_SOUNDFONT_TAGS,
  findStandardTagDef,
} from '../../../core/soundfontMetadata.ts';
import type { ExtendedModelMetadata } from '../../../core/types.ts';
import { escAttr, escHtml } from '../../escape.ts';
import { ICONS } from '../../icons.ts';

function renderTagOptionsHtml(selectedKey: string): string {
  const isCustom = !findStandardTagDef(selectedKey);
  const categories: Array<
    | 'SoundFont 2 (RIFF INFO)'
    | 'Studio & Recording Chain'
    | 'Acoustic & Instrument Identity'
    | 'Sampler & Performance'
  > = [
    'SoundFont 2 (RIFF INFO)',
    'Studio & Recording Chain',
    'Acoustic & Instrument Identity',
    'Sampler & Performance',
  ];

  let html = `<option value="__custom__" ${isCustom ? 'selected' : ''}>Custom Tag...</option>`;

  for (const cat of categories) {
    const tagsInCat = STANDARD_SOUNDFONT_TAGS.filter((t) => t.category === cat);
    if (tagsInCat.length === 0) continue;
    html += `<optgroup label="${escAttr(cat)}">`;
    for (const t of tagsInCat) {
      const isSel = !isCustom && t.key.toLowerCase() === selectedKey.trim().toLowerCase();
      html += `<option value="${escAttr(t.key)}" ${isSel ? 'selected' : ''}>${escHtml(t.label)}</option>`;
    }
    html += `</optgroup>`;
  }

  return html;
}

export function renderModelMetadataPaneHtml(
  extendedMetadata: ExtendedModelMetadata | undefined
): string {
  const meta = extendedMetadata ?? {};
  const customAttrs = meta.customAttributes ?? [];

  return `
      <div class="inspector-section">
        <div class="section-header-row">
          <div class="section-title">EXTENDED MODEL METADATA &amp; PROVENANCE (ABDAXIONIKVS)</div>
          <span class="val-pill">Layer 05 / AxionikDB</span>
        </div>

        <div class="extended-meta-body" style="display: flex; flex-direction: column; gap: 10px;">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
            <div class="form-group" style="margin-bottom: 0;">
              <label for="drawer-meta-inp-author" style="font-size: 10px; text-transform: uppercase; color: var(--color-text-muted); font-weight: 700;">Author / Creator</label>
              <input type="text" id="drawer-meta-inp-author" class="form-control" value="${escAttr(meta.author ?? '')}" placeholder="Sound designer or creator name..." />
            </div>
            <div class="form-group" style="margin-bottom: 0;">
              <label for="drawer-meta-inp-version" style="font-size: 10px; text-transform: uppercase; color: var(--color-text-muted); font-weight: 700;">Version</label>
              <input type="text" id="drawer-meta-inp-version" class="form-control" value="${escAttr(meta.version ?? '1.0.0')}" placeholder="1.0.0" />
            </div>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
            <div class="form-group" style="margin-bottom: 0;">
              <label for="drawer-meta-inp-license" style="font-size: 10px; text-transform: uppercase; color: var(--color-text-muted); font-weight: 700;">License</label>
              <input type="text" id="drawer-meta-inp-license" class="form-control" value="${escAttr(meta.license ?? '')}" placeholder="e.g. CC-BY 4.0, CC0, Commercial" />
            </div>
            <div class="form-group" style="margin-bottom: 0;">
              <label for="drawer-meta-inp-source-url" style="font-size: 10px; text-transform: uppercase; color: var(--color-text-muted); font-weight: 700;">Source / Origin URL</label>
              <div style="display: flex; gap: 4px;">
                <input type="url" id="drawer-meta-inp-source-url" class="form-control" value="${escAttr(meta.sourceUrl ?? '')}" placeholder="https://..." style="flex: 1;" />
                ${meta.sourceUrl && /^https?:\/\//i.test(meta.sourceUrl) ? `<a href="${escAttr(meta.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-xs btn-outline" title="Open URL in browser">${ICONS.externalLink}</a>` : ''}
              </div>
            </div>
          </div>

          <div class="form-group" style="margin-bottom: 0;">
            <label for="drawer-meta-inp-description" style="font-size: 10px; text-transform: uppercase; color: var(--color-text-muted); font-weight: 700;">Description &amp; Performance Notes</label>
            <textarea id="drawer-meta-inp-description" class="form-control" rows="3" placeholder="Acoustic characteristics, microphone placement, performance suggestions...">${escHtml(meta.description ?? '')}</textarea>
          </div>

          <!-- Free-form & Standard SoundFont Tag/Value Attributes -->
          <div class="custom-attributes-wrap" style="border-top: 1px dashed var(--color-panel-border); padding-top: 10px; margin-top: 4px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <span style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--color-text-muted);">
                SoundFont &amp; Sampler Metadata Tags (${customAttrs.length})
              </span>
              <button type="button" class="btn btn-xs btn-outline" id="btn-drawer-add-meta-tag" title="Add metadata tag (Standard SoundFont RIFF INFO or Custom tag)">
                ${ICONS.plus} Add Metadata Tag
              </button>
            </div>

            <div id="drawer-custom-meta-tags-list" style="display: flex; flex-direction: column; gap: 8px;">
              ${
                customAttrs.length === 0
                  ? `<div class="text-muted" style="font-size: 11px; font-style: italic; padding: 4px 0;">No tags defined. Click "+ Add Metadata Tag" to attach SoundFont RIFF INFO or studio attributes.</div>`
                  : customAttrs
                      .map((attr, idx) => {
                        const tagDef = findStandardTagDef(attr.tag);
                        const isCustom = !tagDef;
                        const valPlaceholder = tagDef?.placeholder ?? 'Enter custom tag value...';

                        return `
                          <div class="custom-attr-card" data-index="${idx}" style="display: flex; flex-direction: column; gap: 6px; padding: 8px; background: var(--color-panel-surface-elevated); border: 1px solid var(--color-panel-border-dim); border-radius: var(--radius-sm);">
                            <div style="display: flex; gap: 6px; align-items: center;">
                              <select class="form-control sel-drawer-meta-tag" data-index="${idx}" style="flex: ${isCustom ? '1' : '2'}; font-size: 11px; font-weight: 600;">
                                ${renderTagOptionsHtml(attr.tag)}
                              </select>
                              ${
                                isCustom
                                  ? `<input type="text" class="form-control inp-drawer-meta-tag" data-index="${idx}" value="${escAttr(attr.tag)}" placeholder="Tag name (e.g. Mic)" style="flex: 1; font-size: 11px;" />`
                                  : ''
                              }
                              <button type="button" class="btn btn-xs btn-ghost btn-danger-hover btn-drawer-remove-meta-tag" data-index="${idx}" title="Remove metadata tag">
                                ${ICONS.trash}
                              </button>
                            </div>
                            <input type="text" class="form-control inp-drawer-meta-val" data-index="${idx}" value="${escAttr(attr.value)}" placeholder="${escAttr(valPlaceholder)}" style="font-size: 11px;" />
                            ${tagDef ? `<div style="font-size: 10px; color: var(--color-text-dim); padding-left: 2px;">${escHtml(tagDef.description)}</div>` : ''}
                          </div>
                        `;
                      })
                      .join('')
              }
            </div>
          </div>
        </div>
      </div>
    `;
}

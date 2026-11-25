import { renderExpandedHeader } from './expandedHeader';
import { renderHudIdentityEngine } from './hudIdentityEngine';
import { renderHudMetaArtwork } from './hudMetaArtwork';
import type { ProcessPanelState, SufficientDataStatus } from './types';
import type { ProcessViewData } from './viewData';

/** HUD expandido completo: cabecera + CTA fija + tres bloques densos. */
export function renderExpanded(
  state: ProcessPanelState,
  view: ProcessViewData,
  status: SufficientDataStatus,
): string {
  return `
      <div class="process-panel-card">${renderExpandedHeader(status)}

        <!-- Informative Summary HUD (3 dense blocks for 1280x720 ergonomics) -->
        <div class="process-summary-hud">${renderHudIdentityEngine(state, view)}

${renderHudMetaArtwork(state, view)}
        </div>
      </div>
    `;
}

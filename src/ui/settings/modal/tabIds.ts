// ─────────────────────────────────────────────────────────
// SettingsModal — traduccion de subpestanas al panel compartido
// ─────────────────────────────────────────────────────────

import type { UnifiedAiTabId } from '@abdsynths/shared/components/copilot';
import type { AiSubTab } from '../types';

export function toUnifiedTab(sub: AiSubTab): UnifiedAiTabId {
  switch (sub) {
    case 'cloud':
      return 'cloud-byok';
    case 'bridge':
      return 'local-models';
    case 'copilot':
      return 'local-llm';
    case 'web':
    default:
      return 'tasks';
  }
}

export function fromUnifiedTab(tab: UnifiedAiTabId): AiSubTab {
  switch (tab) {
    case 'cloud-byok':
      return 'cloud';
    case 'local-models':
      return 'bridge';
    case 'local-llm':
      return 'copilot';
    case 'tasks':
    default:
      return 'web';
  }
}

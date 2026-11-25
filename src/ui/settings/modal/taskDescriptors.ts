// ─────────────────────────────────────────────────────────
// SettingsModal — las ocho etapas IA en orden de contrato
// ─────────────────────────────────────────────────────────

import type { UnifiedAiTaskDescriptor } from '@abdsynths/shared/components/copilot';
import { buildCoreTaskDescriptors } from './taskDescriptorsCore.ts';
import { buildExtraTaskDescriptors } from './taskDescriptorsExtra.ts';

export function buildTaskDescriptors(es: boolean): UnifiedAiTaskDescriptor[] {
  return [...buildCoreTaskDescriptors(es), ...buildExtraTaskDescriptors(es)];
}

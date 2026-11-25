// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Active Modal Resolver for Copilot Context
// Inspects document root directly (modals mount onto document.body).
// ─────────────────────────────────────────────────────────

export type ActiveCopilotModalName =
  | 'none'
  | 'loop-editor'
  | 'audio-chopper'
  | 'audio-recorder'
  | 'batch-processor'
  | 'musician-wizard'
  | 'model-config'
  | 'settings';

export interface QueryableRoot {
  querySelector(selectors: string): unknown;
}

const MODAL_SELECTOR_TABLE: ReadonlyArray<readonly [ActiveCopilotModalName, string]> = [
  ['loop-editor', '.nmm-loop-backdrop:not(.is-hidden), .loop-editor-modal-backdrop:not(.is-hidden)'],
  ['audio-chopper', '.nmm-chopper-backdrop:not(.is-hidden), .audio-chopper-backdrop:not(.is-hidden)'],
  ['audio-recorder', '.nmm-recorder-backdrop:not(.is-hidden), .audio-recorder-backdrop:not(.is-hidden)'],
  [
    'musician-wizard',
    '.nmm-wizard-backdrop:not(.is-hidden), .wizard-modal-backdrop:not(.is-hidden), .nmm-modal-backdrop:not(.is-hidden) [aria-labelledby="musician-wizard-title"]',
  ],
  ['batch-processor', '.nmm-batch-backdrop:not(.is-hidden):not(.nmm-wizard-backdrop), .batch-modal-backdrop:not(.is-hidden)'],
  ['model-config', '.model-config-backdrop:not(.is-hidden), .model-config-modal-backdrop:not(.is-hidden)'],
  ['settings', '.settings-modal-backdrop:not(.is-hidden), .nmm-modal-backdrop:not(.is-hidden) .settings-modal-card'],
];

export function resolveActiveModalFromDocument(
  root: QueryableRoot | null | undefined
): ActiveCopilotModalName {
  if (!root || typeof root.querySelector !== 'function') return 'none';
  for (const [modalName, selector] of MODAL_SELECTOR_TABLE) {
    if (root.querySelector(selector)) return modalName;
  }
  return 'none';
}

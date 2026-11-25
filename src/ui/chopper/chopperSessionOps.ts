// ─────────────────────────────────────────────────────────
// AudioChopperModal — chopperSessionOps (barrel)
//
// Las operaciones de sesion viven en ./session/. Este barrel conserva las
// nueve funciones publicas que ya consumian el modal y chopperFileOps.
// ─────────────────────────────────────────────────────────

export { reconcileSlicesAfterAudioClean } from './session/reconcile.ts';
export {
  closeConfirmModal,
  resumeFocusTrap,
  showManualCutsConfirmationModal,
  suspendFocusTrap,
} from './session/confirmModal.ts';
export { handleInjectConformedLoopIntoSession } from './session/injectLoop.ts';
export { handleInjectSlicesIntoSession } from './session/injectSlices.ts';
export { runWhisperVocalAlignment } from './session/whisperAlign.ts';
export { showStemSeparationModal } from './session/stemModal.ts';

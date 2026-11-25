// ─────────────────────────────────────────────────────────
// Takes — barrel (Oleada 2H)
//
// La implementación vive en `./takes/`; este fichero conserva los exports que
// `AudioRecorderModal` importaba de `./recorder/takeOps.ts`.
// ─────────────────────────────────────────────────────────

export { pushUndoSnapshot, rebuildTakeFromChannels } from './takes/takeCore.ts';
export { finishTake } from './takes/takeFinish.ts';
export { captureNoisePrintFromSelection } from './takes/takeNoise.ts';
export { applyTrimSilenceToTake } from './takes/takeTrim.ts';
export { applyAlgorithmicDenoiseToTake } from './takes/takeDenoise.ts';
export { applyDspDenoiseToTake } from './takes/takeDspDenoise.ts';
export { applyNormalizeAndDcBlockToTake, undoTakeEdit } from './takes/takeNormalize.ts';
export { getAiDenoiseActionContext } from './takes/takeAiContext.ts';
export { applyAiEnhanceToTake } from './takes/takeAiDenoise.ts';
export {
  auditionSelectedRegion,
  auditionTake,
  deleteTake,
  downloadTake,
  injectTakeIntoSession,
  selectTake,
  sendTakeToChopper,
} from './takes/takeActions.ts';

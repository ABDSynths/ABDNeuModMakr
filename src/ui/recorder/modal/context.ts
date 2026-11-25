import type { RecorderContext, RecorderState } from '../types.ts';
import * as canvasOps from '../canvasOps.ts';
import * as captureOps from '../captureOps.ts';
import * as deckOps from '../deckOps.ts';
import * as renderOps from '../renderOps.ts';
import * as sweepOps from '../sweepOps.ts';
import * as takeOps from '../takeOps.ts';
import { closeRecorder } from './lifecycle.ts';

/**
 * Objeto único que consumen los módulos de `recorder/`. Las flechas referencian
 * `ctx` de forma diferida, así que la autorreferencia no se evalúa al construir.
 */
export function createRecorderContext(state: RecorderState): RecorderContext {
  const ctx: RecorderContext = {
    state,
    applyAiEnhanceToTake: (takeId) => takeOps.applyAiEnhanceToTake(ctx, takeId),
    applyAlgorithmicDenoiseToTake: (takeId) => takeOps.applyAlgorithmicDenoiseToTake(ctx, takeId),
    applyDspDenoiseToTake: (takeId) => takeOps.applyDspDenoiseToTake(ctx, takeId),
    applyNormalizeAndDcBlockToTake: (mode, takeId) => takeOps.applyNormalizeAndDcBlockToTake(ctx, mode, takeId),
    auditionSelectedRegion: () => takeOps.auditionSelectedRegion(ctx),
    auditionTake: (id) => takeOps.auditionTake(ctx, id),
    bindWaveCanvasEvents: (st, mono, silences) => canvasOps.bindWaveCanvasEvents(ctx, st, mono, silences),
    cancelAndDiscard: () => captureOps.cancelAndDiscard(ctx),
    captureNoisePrintFromSelection: (takeId) => takeOps.captureNoisePrintFromSelection(ctx, takeId),
    close: () => closeRecorder(ctx),
    deleteTake: (id) => takeOps.deleteTake(ctx, id),
    downloadTake: (id) => takeOps.downloadTake(ctx, id),
    drawTakeWaveform: (st, mono, silences) => canvasOps.drawTakeWaveform(ctx, st, mono, silences),
    enableMic: () => captureOps.enableMic(ctx),
    finishTake: (rawTake, customName, explicitManifest) =>
      takeOps.finishTake(ctx, rawTake, customName, explicitManifest),
    getAiDenoiseActionContext: () => takeOps.getAiDenoiseActionContext(ctx),
    getSelectedTake: () =>
      state.selectedTakeId
        ? (state.takes.find((t) => t.id === state.selectedTakeId) ?? state.takes[0] ?? null)
        : (state.takes[0] ?? null),
    injectTakeIntoSession: (id) => takeOps.injectTakeIntoSession(ctx, id),
    pushUndoSnapshot: (st) => takeOps.pushUndoSnapshot(st),
    rebuildTakeFromChannels: (st, channels, sampleRate, noiseProfile) =>
      takeOps.rebuildTakeFromChannels(ctx, st, channels, sampleRate, noiseProfile),
    refreshDevices: () => captureOps.refreshDevices(ctx),
    refreshMidiPorts: () => captureOps.refreshMidiPorts(ctx),
    render: () => renderOps.render(ctx),
    renderAutoSamplerDeck: () => deckOps.renderAutoSamplerDeck(ctx),
    renderAutoSamplerGrid: () => deckOps.renderAutoSamplerGrid(ctx),
    renderTakeInspector: () => renderOps.renderTakeInspector(ctx),
    renderTakes: () => renderOps.renderTakes(ctx),
    renderTransport: () => renderOps.renderTransport(ctx),
    runAutoSamplerPostProcessOnTake: (st) => sweepOps.runAutoSamplerPostProcessOnTake(ctx, st),
    runAutoSamplerSweep: (options) => sweepOps.runAutoSamplerSweep(ctx, options),
    runPilotCalibration: () => sweepOps.runPilotCalibration(ctx),
    selectTake: (id) => takeOps.selectTake(ctx, id),
    sendTakeToChopper: (id) => takeOps.sendTakeToChopper(ctx, id),
    setBusy: (busy) => renderOps.setBusy(ctx, busy),
    startMeterLoop: () => canvasOps.startMeterLoop(ctx),
    stopAndKeep: () => captureOps.stopAndKeep(ctx),
    syncTransportState: () => renderOps.syncTransportState(ctx),
    toggleLiveMidiCapture: () => sweepOps.toggleLiveMidiCapture(ctx),
    toggleRecord: () => captureOps.toggleRecord(ctx),
    undoTakeEdit: (takeId) => takeOps.undoTakeEdit(ctx, takeId),
  };
  return ctx;
}

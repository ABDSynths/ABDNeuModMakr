import type { RecorderContext } from '../types.ts';
import type { AutoSamplerCaptureMode } from '@abdsynths/shared/contracts/recordingSession';
import { buildScheduleFromConfig } from '../../../core/autoSampler/MidiAutoSampleSession.ts';
import { FACTORY_DRUM_MAP_PRESETS } from '../../../core/autoSampler/drumMapParser.ts';
import { isEs } from '../../../core/i18n.ts';
import { renderRecorderShell } from './shellHtml.ts';
import { renderTransport } from './transport.ts';
import { renderTakes } from './takes.ts';
import { renderTakeInspector } from './inspector.ts';

/** Render completo: pinta el shell y cablea cabecera, entrada de audio y selector de modo. */
export function render(ctx: RecorderContext): void {
  if (!ctx.state.backdropEl) return;
  const isAutoSampler = ctx.state.operatingMode === 'midi_autosampler';
  const es = isEs();

  ctx.state.backdropEl.innerHTML = renderRecorderShell(ctx, isAutoSampler, es);

  ctx.state.backdropEl.querySelector('#btn-recorder-close')?.addEventListener('click', () => void ctx.close());
  ctx.state.backdropEl.querySelector('#btn-recorder-footer-close')?.addEventListener('click', () => void ctx.close());
  ctx.state.backdropEl
    .querySelector('#btn-rec-refresh-devices')
    ?.addEventListener('click', () => void ctx.refreshDevices());
  ctx.state.backdropEl
    .querySelector('#btn-rec-enable-mic')
    ?.addEventListener('click', () => void ctx.enableMic());
  ctx.state.backdropEl
    .querySelector('#rec-device')
    ?.addEventListener('change', () => void ctx.enableMic());

  // Cambio de modo operativo
  ctx.state.backdropEl.querySelector('#btn-mode-free-audio')?.addEventListener('click', () => {
    ctx.state.operatingMode = 'free_audio';
    render(ctx);
    void ctx.refreshDevices();
  });
  const setAsSubMode = (subMode: AutoSamplerCaptureMode) => {
    ctx.state.operatingMode = 'midi_autosampler';
    ctx.state.autoSamplerConfig.mode = subMode;
    if (subMode === 'drum_map' && !ctx.state.autoSamplerConfig.drumMap) {
      ctx.state.autoSamplerConfig.drumMap = FACTORY_DRUM_MAP_PRESETS.tr808_909;
    }
    ctx.state.activeSchedule = buildScheduleFromConfig(ctx.state.autoSamplerConfig);
    render(ctx);
    void ctx.refreshDevices();
    void ctx.refreshMidiPorts();
  };
  ctx.state.backdropEl
    .querySelector('#btn-mode-as-sweep')
    ?.addEventListener('click', () => setAsSubMode('auto_sweep'));
  ctx.state.backdropEl
    .querySelector('#btn-mode-as-live')
    ?.addEventListener('click', () => setAsSubMode('live_midi_capture'));
  ctx.state.backdropEl
    .querySelector('#btn-mode-as-drum')
    ?.addEventListener('click', () => setAsSubMode('drum_map'));

  renderTransport(ctx);
  ctx.renderAutoSamplerDeck();
  renderTakes(ctx);
  renderTakeInspector(ctx);
}

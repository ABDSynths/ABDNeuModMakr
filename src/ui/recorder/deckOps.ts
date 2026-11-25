import {
  buildScheduleFromConfig,
  getMaxOctavesForStartOctave,
} from '../../core/autoSampler/MidiAutoSampleSession.ts';
import { isEs } from '../../core/i18n.ts';
import { bindDeckCoreEvents } from './deck/bindDeckCoreEvents.ts';
import { bindDeckDrumAndPostEvents } from './deck/bindDeckDrumAndPostEvents.ts';
import {
  renderDeckHeaderHtml,
  renderMidiAndEnvelopeFieldsHtml,
} from './deck/deckTemplateMidiAndRangeHtml.ts';
import { renderDeckPanelsAndToolbarHtml } from './deck/deckTemplatePanelsAndFooterHtml.ts';
import { renderVelocityFieldsHtml } from './deck/deckTemplateVelocityHtml.ts';
import { bindAutoSamplerGridEvents } from './deck/gridEvents.ts';
import { buildAutoSamplerGridTableHtml } from './deck/gridModelAndHtml.ts';
import { takeDsp } from './takeBoundary.ts';
import type { RecorderContext } from './types.ts';

export function renderAutoSamplerDeck(ctx: RecorderContext): void {
  const slot = ctx.state.backdropEl?.querySelector<HTMLElement>('#rec-autosampler-deck-slot');
  if (!slot) return;
  if (ctx.state.operatingMode !== 'midi_autosampler') {
    slot.innerHTML = '';
    return;
  }

  const cfg = ctx.state.autoSamplerConfig;
  const isLive = cfg.mode === 'live_midi_capture';
  const isDrum = cfg.mode === 'drum_map';
  const pendingCount = ctx.state.activeSchedule.filter(
    (e) => e.status === 'pending' || e.status === 'failed'
  ).length;
  const recordedCount = ctx.state.activeSchedule.filter((e) => e.status === 'recorded').length;
  const canResume = !isLive && recordedCount > 0 && pendingCount > 0 && !ctx.state.isSweepRunning;
  const maxOctaves = getMaxOctavesForStartOctave(cfg.startOctave);
  const es = isEs();

  slot.innerHTML = `
    <div class="nmm-audio-controls-card" id="as-config-card">
      ${renderDeckHeaderHtml(ctx, isLive, isDrum, es)}
      <div class="nmm-recorder-params-grid">
        ${renderMidiAndEnvelopeFieldsHtml(cfg, isLive, isDrum, maxOctaves, es)}
        ${!isLive ? renderVelocityFieldsHtml(cfg, es, takeDsp(ctx)) : ''}
      </div>
      ${renderDeckPanelsAndToolbarHtml(ctx, {
        isLive,
        isDrum,
        recordedCount,
        pendingCount,
        canResume,
        es,
      })}
    </div>
  `;

  void ctx.refreshMidiPorts();
  renderAutoSamplerGrid(ctx);
  bindAutoSamplerDeckEvents(ctx);
}

export function renderAutoSamplerGrid(ctx: RecorderContext): void {
  const grid = ctx.state.backdropEl?.querySelector<HTMLElement>('#as-cells-grid');
  if (!grid) return;

  const st = ctx.getSelectedTake();
  const events = st?.manifest ? st.manifest.events : ctx.state.activeSchedule;
  if (events.length === 0) {
    grid.innerHTML =
      '<div style="padding: var(--space-2);"><span class="nmm-recorder-takes-hint">Play notes on your MIDI keyboard or configure sweep parameters above.</span></div>';
    return;
  }

  const isDrum =
    ctx.state.autoSamplerConfig.mode === 'drum_map' || st?.manifest?.mode === 'drum_map';
  const { html, velColCount } = buildAutoSamplerGridTableHtml(events, isDrum, isEs(), takeDsp(ctx));
  grid.innerHTML = html;
  bindAutoSamplerGridEvents(ctx, grid, velColCount);
}

export function bindAutoSamplerDeckEvents(ctx: RecorderContext): void {
  const card = ctx.state.backdropEl?.querySelector<HTMLElement>('#as-config-card');
  if (!card) return;

  const rerenderDeck = () => renderAutoSamplerDeck(ctx);
  const rerenderGrid = () => renderAutoSamplerGrid(ctx);
  const rebuildSchedule = () => {
    ctx.state.activeSchedule = buildScheduleFromConfig(ctx.state.autoSamplerConfig);
    rerenderDeck();
  };

  bindDeckCoreEvents(ctx, card, { rebuildSchedule, rerenderDeck });
  bindDeckDrumAndPostEvents(ctx, card, { rebuildSchedule, rerenderDeck, rerenderGrid });
}

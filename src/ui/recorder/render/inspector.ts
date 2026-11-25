import type { LiveWaveWindowSec, RecorderContext } from '../types.ts';
import type { NoiseProfile, SilenceRange } from '@abdsynths/shared/dsp/take/takeDsp.ts';
import { resolveAiActionDeclaration } from '../../../core/ai/aiHonesty.ts';
import { isEs } from '../../../core/i18n.ts';
import { mixToMono, normalizeNoiseProfile } from '../recorderUtils.ts';
import { takeDsp } from '../takeBoundary.ts';
import { renderFooterActions } from './footerActions.ts';
import { renderInspectorHtml } from './inspectorHtml.ts';
import { bindInspectorEvents } from './inspectorEvents.ts';

function liveWindowControls(ctx: RecorderContext, es: boolean): string {
  return `
      <div class="nmm-audio-zoom-group" title="${es ? 'Ventana de zoom horizontal constante durante la grabación en vivo (nunca aplasta la onda)' : 'Constant horizontal zoom window during live recording (never squashes the wave)'}">
        <span class="toolbar-label">${es ? 'VENTANA EN VIVO:' : 'LIVE WINDOW:'}</span>
        ${([2, 5, 10, 30] as LiveWaveWindowSec[])
          .map(
            (sec) =>
              `<button type="button" class="btn btn-xs ${ctx.state.liveWindowSec === sec ? 'btn-accent' : 'btn-outline'}" data-live-win="${sec}">${sec}s</button>`
          )
          .join('')}
      </div>
    `;
}

function bindLiveWindowButtons(container: HTMLElement, ctx: RecorderContext): void {
  container.querySelectorAll<HTMLButtonElement>('[data-live-win]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sec = Number(btn.getAttribute('data-live-win')) as LiveWaveWindowSec;
      if (sec === 2 || sec === 5 || sec === 10 || sec === 30) {
        ctx.state.liveWindowSec = sec;
        ctx.renderTakeInspector();
      }
    });
  });
}

export function renderTakeInspector(ctx: RecorderContext): void {
  const container = ctx.state.backdropEl?.querySelector<HTMLElement>('#rec-take-inspector');
  renderFooterActions(ctx);
  if (!container) return;
  const es = isEs();

  const st = ctx.getSelectedTake();
  const recBweDecl = resolveAiActionDeclaration('recorder-ai-denoise', ctx.getAiDenoiseActionContext());
  const mono = st ? mixToMono(st.take) : new Float32Array(0);
  const silences: SilenceRange[] = st
    ? takeDsp(ctx).detectSilenceRanges(mono, st.take.sampleRate, {
        thresholdDb: ctx.state.silenceThresholdDb,
        minSilenceMs: ctx.state.minSilenceMs,
      })
    : [];
  const np: NoiseProfile | undefined = st ? normalizeNoiseProfile(st.take.noiseProfile) : undefined;
  const hasSelection =
    st !== null &&
    st.selectionStartFrame !== null &&
    st.selectionEndFrame !== null &&
    st.selectionEndFrame > st.selectionStartFrame;
  const selText = !st
    ? es
      ? `Ventana en Vivo: ${ctx.state.liveWindowSec}s (Zoom Constante)`
      : `Live Window: ${ctx.state.liveWindowSec}s (Constant Zoom)`
    : hasSelection
      ? es
        ? `Zona Ruido Seleccionada: ${((st.selectionStartFrame! / st.take.sampleRate) * 1000).toFixed(0)}..${((st.selectionEndFrame! / st.take.sampleRate) * 1000).toFixed(0)} ms`
        : `Selected Noise Zone: ${((st.selectionStartFrame! / st.take.sampleRate) * 1000).toFixed(0)}..${((st.selectionEndFrame! / st.take.sampleRate) * 1000).toFixed(0)} ms`
      : st.manifest
        ? es
          ? `${st.manifest.events.length} Cortes MIDI (${st.processedAutoSample?.extendedRegions.filter((r) => r.loopMode !== 'no_loop').length ?? 0} con AutoLoop)`
          : `${st.manifest.events.length} MIDI Note Slices (${st.processedAutoSample?.extendedRegions.filter((r) => r.loopMode !== 'no_loop').length ?? 0} AutoLooped)`
        : es
          ? 'Arrastra sobre la onda para seleccionar una región de Huella de Ruido'
          : 'Drag on waveform to select a Noise Print region';

  const npSummary = np
    ? `Floor: ${np.levelDbfs.toFixed(1)} dBFS · 50Hz: ${np.hum50HzDb.toFixed(1)} dB · 60Hz: ${np.hum60HzDb.toFixed(1)} dB ${st?.noiseRegionLabel ? `[${st.noiseRegionLabel}]` : ''}`
    : st
      ? es
        ? 'Sin huella capturada aún (pulsa Detectar Ruido o arrastra en la onda)'
        : 'No noise print captured yet (click Detect Noise or drag on waveform)'
      : es
        ? 'Se detectará automáticamente al finalizar la grabación (o con Detectar Ruido)'
        : 'Automatically detected when recording finishes (or via Detect Noise)';

  container.innerHTML = renderInspectorHtml(ctx, {
    st,
    es,
    np,
    hasSelection,
    liveWindowControlsHtml: liveWindowControls(ctx, es),
    selText,
    npSummary,
    recBweTooltip: recBweDecl.buttonTooltip,
  });

  if (st) {
    ctx.drawTakeWaveform(st, mono, silences);
    ctx.bindWaveCanvasEvents(st, mono, silences);
  }
  bindLiveWindowButtons(container, ctx);
  bindInspectorEvents(ctx, container, st);
}

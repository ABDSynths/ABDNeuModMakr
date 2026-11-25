import type { RecorderContext } from '../types.ts';
import { isEs } from '../../../core/i18n.ts';
import { ICONS } from '../../icons.ts';

export function renderFooterActions(ctx: RecorderContext): void {
  const footerRight = ctx.state.backdropEl?.querySelector<HTMLElement>('#rec-footer-actions');
  if (!footerRight) return;
  const st = ctx.getSelectedTake();
  if (!st) {
    footerRight.innerHTML = '';
    return;
  }
  const es = isEs();
  const isAutoSampled = Boolean(st.manifest);
  const sliceCount =
    st.processedAutoSample?.slicerResult.slices.length ?? st.manifest?.events.length ?? 0;

  footerRight.innerHTML = `
      <button type="button" class="btn btn-outline" id="btn-rec-footer-download" title="${es ? 'Descargar toma seleccionada como WAV de 16 bits' : 'Download selected take as 16-bit WAV'}">
        ${ICONS.download} ${es ? 'Descargar WAV' : 'Download WAV'}
      </button>
      <button type="button" class="btn btn-accent" id="btn-rec-footer-chopper" title="${es ? 'Abrir toma seleccionada en Audio Chopper y Auto-Slicer con puntos de corte MIDI' : 'Open selected take in Audio Chopper & Auto-Slicer with MIDI cut points'}">
        ${ICONS.scissors} ${isAutoSampled ? (es ? `Abrir en AutoSlicer (${sliceCount} cortes)` : `Open in AutoSlicer (${sliceCount} cuts)`) : (es ? 'Enviar a Audio Chopper' : 'Send to Audio Chopper')}
      </button>
      ${
        isAutoSampled && ctx.state.context.onInjectAutoSampledInstrument
          ? `<button type="button" class="btn btn-primary" id="btn-rec-footer-inject" title="${es ? 'Inyectar todas las zonas/regiones AutoSampled + AutoLoops en la Sesión' : 'Inject all AutoSampled zones/regions + AutoLoops into Session'}">
              ${ICONS.check} ${es ? `Inyectar ${sliceCount} Zonas Mapeadas en Sesión` : `Inject ${sliceCount} Mapped Zones into Session`}
            </button>`
          : ctx.state.context.onInjectTakeIntoSession
            ? `<button type="button" class="btn btn-primary" id="btn-rec-footer-inject" title="${es ? 'Inyectar toma seleccionada en la Zona Activa' : 'Inject selected take into Active Zone'}">
                ${ICONS.check} ${es ? 'Inyectar en Zona Activa' : 'Inject into Active Zone'}
              </button>`
            : ''
      }
    `;
  footerRight
    .querySelector('#btn-rec-footer-download')
    ?.addEventListener('click', () => ctx.downloadTake(st.id));
  footerRight
    .querySelector('#btn-rec-footer-chopper')
    ?.addEventListener('click', () => ctx.sendTakeToChopper(st.id));
  footerRight
    .querySelector('#btn-rec-footer-inject')
    ?.addEventListener('click', () => ctx.injectTakeIntoSession(st.id));
}

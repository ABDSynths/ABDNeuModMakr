import { clamp } from '../../core/dsp/DspMath.ts';
import type { AutoLoopAlgorithm, LoopMode } from '../../core/types.ts';
import { ICONS } from '../icons.ts';
import { toast } from '../notify.ts';
import { bindLoopCanvasEvents } from './bindCanvasEvents.ts';
import type { LoopEditorHost } from './types.ts';

export function bindLoopControlEvents(host: LoopEditorHost): void {
  const root = host.backdropEl;
  if (!root) return;

  root.querySelector('#btn-loop-modal-close')?.addEventListener('click', () => host.close());
  root.querySelector('#btn-loop-modal-discard')?.addEventListener('click', () => host.close());

  const filePicker = root.querySelector<HTMLInputElement>('#inp-loop-file-picker');
  filePicker?.addEventListener('change', () => {
    const file = filePicker.files?.[0];
    if (file) void host.loadAudioFile(file);
  });

  const triggerFilePicker = () => filePicker?.click();
  root.querySelector('#btn-loop-browse-file')?.addEventListener('click', triggerFilePicker);
  root.querySelector('#btn-loop-change-file')?.addEventListener('click', triggerFilePicker);
  root.querySelector('#btn-loop-demo-audio')?.addEventListener('click', () => host.loadDemoSustainedLoop());

  const dropzone = root.querySelector<HTMLElement>('#loop-empty-dropzone');
  if (dropzone) {
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('is-dragover');
    });
    dropzone.addEventListener('dragleave', () => {
      dropzone.classList.remove('is-dragover');
    });
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('is-dragover');
      const file = e.dataTransfer?.files?.[0];
      if (file) void host.loadAudioFile(file);
    });
  }

  const d = host.loopData;
  if (!d) return;

  const updateZoomLabel = () => {
    const lbl = host.backdropEl?.querySelector('#lbl-loop-zoom');
    if (lbl) lbl.textContent = `${host.zoomFactor.toFixed(1)}x`;
  };
  root.querySelector('#btn-loop-zoom-in')?.addEventListener('click', () => {
    host.zoomFactor = Math.min(32, host.zoomFactor * 2);
    host.drawCanvas();
    updateZoomLabel();
  });
  root.querySelector('#btn-loop-zoom-out')?.addEventListener('click', () => {
    host.zoomFactor = Math.max(1, host.zoomFactor / 2);
    host.drawCanvas();
    updateZoomLabel();
  });
  root.querySelector('#btn-loop-zoom-fit')?.addEventListener('click', () => {
    host.zoomFactor = 1.0;
    host.viewCenterNorm = 0.5;
    host.drawCanvas();
    updateZoomLabel();
  });

  const selMode = root.querySelector<HTMLSelectElement>('#sel-loop-modal-mode');
  selMode?.addEventListener('change', () => {
    d.loopMode = selMode.value as LoopMode;
    host.notifyLiveUpdate();
    host.render();
  });

  const inpStart = root.querySelector<HTMLInputElement>('#inp-loop-modal-start');
  const inpEnd = root.querySelector<HTMLInputElement>('#inp-loop-modal-end');
  const lblStartSec = root.querySelector<HTMLElement>('#lbl-loop-start-sec');
  const lblEndSec = root.querySelector<HTMLElement>('#lbl-loop-end-sec');

  inpStart?.addEventListener('input', () => {
    const v = clamp(parseInt(inpStart.value, 10) || 0, 0, Math.max(0, d.loopEnd - 16));
    d.loopStart = v;
    if (lblStartSec) lblStartSec.textContent = `${(v / d.sampleRate).toFixed(3)}s`;
    host.notifyLiveUpdate();
    host.drawCanvas();
  });
  inpEnd?.addEventListener('input', () => {
    const v = clamp(parseInt(inpEnd.value, 10) || 1, d.loopStart + 16, d.totalFrames);
    d.loopEnd = v;
    if (lblEndSec) lblEndSec.textContent = `${(v / d.sampleRate).toFixed(3)}s`;
    host.notifyLiveUpdate();
    host.drawCanvas();
  });

  const inpXfade = root.querySelector<HTMLInputElement>('#inp-loop-modal-xfade');
  inpXfade?.setAttribute('data-ai-target', 'loop-xfade-slider');
  const lblXfade = root.querySelector<HTMLElement>('#lbl-loop-xfade-val');
  inpXfade?.addEventListener('input', () => {
    const v = clamp(parseInt(inpXfade.value, 10) || 0, 0, 500);
    d.loopCrossfadeMs = v;
    if (lblXfade) lblXfade.textContent = `${v} ms`;
    host.drawCanvas();
  });

  const btnSnap = root.querySelector<HTMLButtonElement>('#btn-loop-toggle-snap');
  btnSnap?.addEventListener('click', () => {
    host.snapZeroCrossing = !host.snapZeroCrossing;
    btnSnap.textContent = `0-X Snap: ${host.snapZeroCrossing ? 'ON' : 'OFF'}`;
    btnSnap.className = `btn btn-sm ${host.snapZeroCrossing ? 'btn-accent' : 'btn-outline'}`;
  });

  const selAlgo = root.querySelector<HTMLSelectElement>('#sel-loop-algo-picker');
  selAlgo?.addEventListener('change', () => {
    host.selectedAlgo = selAlgo.value as AutoLoopAlgorithm;
  });

  root.querySelector('#btn-loop-run-autofind')?.addEventListener('click', () => {
    const candStart = d.loopStart > 0 ? d.loopStart : Math.floor(d.totalFrames * 0.2);
    const candEnd = d.loopEnd > candStart + 64 ? d.loopEnd : Math.floor(d.totalFrames * 0.85);
    const knownF0 = d.rootKey ? 440 * Math.pow(2, (d.rootKey - 69) / 12) : undefined;
    const res = host.context.loopTools.findSmartAutoLoop(d.monoPcm, d.sampleRate, {
      algorithm: host.selectedAlgo,
      candidateStartFrame: candStart,
      candidateEndFrame: candEnd,
      knownF0Hz: knownF0,
      targetCrossfadeMs: d.loopCrossfadeMs > 0 ? d.loopCrossfadeMs : 20,
    });
    d.loopStart = res.loopStart;
    d.loopEnd = res.loopEnd;
    d.loopCrossfadeMs = res.loopCrossfadeMs;
    if (d.loopMode === 'no_loop') d.loopMode = 'loop_continuous';
    host.render();
    toast(`Auto-Loop identified optimal loop bounds via ${host.selectedAlgo}`, 'success');
    host.notifyLiveUpdate();
  });

  const btnPlay = root.querySelector<HTMLButtonElement>('#btn-loop-audition-play');
  btnPlay?.addEventListener('click', () => {
    const isPlaying = Boolean(host.context.isAuditionPlaying?.());
    if (isPlaying) {
      host.context.onStopAudition?.();
      btnPlay.innerHTML = `${ICONS.play} Play Loop`;
    } else {
      if (d.loopMode === 'no_loop') d.loopMode = 'loop_continuous';
      host.context.onAuditionLoop?.({
        zoneId: host.currentZoneId,
        regionId: host.currentRegionId,
        loopStartFrame: d.loopStart,
        loopEndFrame: d.loopEnd,
        loopEnabled: true,
      });
      btnPlay.innerHTML = '■ Stop Audition';
    }
  });

  root.querySelector('#btn-loop-modal-apply')?.addEventListener('click', async () => {
    await host.context.onUpdateLoopParams({
      zoneId: host.currentZoneId,
      regionId: host.currentRegionId,
      loopMode: d.loopMode,
      loopStart: d.loopStart,
      loopEnd: d.loopEnd,
      loopCrossfadeMs: d.loopCrossfadeMs,
    });
    toast(`Applied loop points (${d.loopStart} .. ${d.loopEnd}) to zone.`, 'success');
    host.close();
  });

  host.canvas = root.querySelector<HTMLCanvasElement>('#loop-editor-canvas');
  if (host.canvas) {
    bindLoopCanvasEvents(host, host.canvas);
  }
}

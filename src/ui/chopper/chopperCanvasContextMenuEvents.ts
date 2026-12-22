import { MUSICIAN_TERMS } from '../preflightGateView.ts';
import { ICONS } from '../icons.ts';
import { toast } from '../notify.ts';
import { clamp } from '../../core/dsp/DspMath.ts';
import type { ChopperContext } from './types.ts';
import { drawMagnifierCanvas } from './canvasOps.ts';
import { updateMagnifierHeader } from './renderOps.ts';
import { showContextMenu } from './eventsOps.ts';
export function bindCanvasContextMenuEvents(ui: ChopperContext): void {
  if (!ui.state.backdropEl) return;
  const canvas = ui.state.backdropEl.querySelector('#chopper-waveform-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;

  const getFrameFromMouseX = (clientX: number): number => {
    const rect = canvas.getBoundingClientRect();
    const clickXNorm = clamp((clientX - rect.left) / rect.width, 0, 1);
    const totalFrames = ui.state.pcm.length;
    const zoom = clamp(ui.state.zoomFactor, 1, 16);
    const windowFrames = Math.max(64, Math.round(totalFrames / zoom));
    const centerFrame = clamp(Math.round(ui.state.viewCenterNorm * totalFrames), 0, totalFrames);
    const viewStart = clamp(centerFrame - Math.floor(windowFrames * 0.5), 0, Math.max(0, totalFrames - windowFrames));
    return Math.round(viewStart + clickXNorm * windowFrames);
  };


  // Hover & Drag detection for overview boundary lines
  canvas.addEventListener('contextmenu', (e: MouseEvent) => {
    e.preventDefault();
    if (!ui.state.currentResult || ui.state.pcm.length === 0) return;

    const clickedFrame = getFrameFromMouseX(e.clientX);
    const boundaries = ui.state.context.slicer.extractBoundaryFrames(ui.state.currentResult, ui.state.pcm.length);

    // Check if right-clicked directly on a boundary line
    const hoveredBIdx = ui.state.hoveredBoundaryIndex;
    if (hoveredBIdx > 0 && hoveredBIdx < boundaries.length - 1) {
      const bFrame = boundaries[hoveredBIdx];
      const sliceLeft = ui.state.currentResult.slices[hoveredBIdx - 1];
      const sliceRight = ui.state.currentResult.slices[hoveredBIdx];

      showContextMenu(ui, e.clientX, e.clientY, [
        { label: `Cut Boundary #${hoveredBIdx} (${bFrame.toLocaleString()} smp)`, isHeader: true },
        {
          label: 'Delete Cut Boundary',
          icon: ICONS.trash,
          isDanger: true,
          onClick: () => {
            if (sliceRight) {
              ui.removeManualBoundary(sliceRight.startFrame);
              ui.state.currentResult = ui.state.context.slicer.deleteSlice(ui.state.currentResult!, ui.state.pcm, ui.state.sampleRate, sliceRight.id, ui.state.options);
              ui.state.activeBoundaryIndex = Math.max(1, hoveredBIdx - 1);
              ui.render();
              toast(`Removed cut boundary #${hoveredBIdx}.`, 'info');
            }
          },
        },
        {
          label: 'Snap to 0-Crossing',
          icon: ICONS.wave,
          onClick: () => {
            ui.state.activeBoundaryIndex = hoveredBIdx;
            ui.snapActiveBoundary0X();
          },
        },
        {
          label: 'Inspect in Magnifier',
          icon: ICONS.scissors,
          onClick: () => {
            ui.state.activeBoundaryIndex = hoveredBIdx;
            drawMagnifierCanvas(ui);
            updateMagnifierHeader(ui);
          },
        },
        { label: '', isDivider: true },
        ...(sliceLeft
          ? [
              {
                label: `Play Left: Slice #${sliceLeft.index}`,
                icon: ICONS.play,
                onClick: () => ui.auditionSlice(sliceLeft),
              },
              {
                label: sliceLeft.isSilence ? `Unmute Left Slice #${sliceLeft.index}` : `Mute Left Slice #${sliceLeft.index}`,
                icon: ICONS.eyeOff,
                onClick: () => {
                  ui.handleToggleSliceSilence(sliceLeft.id);
                },
              },
            ]
          : []),
        ...(sliceRight
          ? [
              {
                label: `Play Right: Slice #${sliceRight.index}`,
                icon: ICONS.play,
                onClick: () => ui.auditionSlice(sliceRight),
              },
              {
                label: sliceRight.isSilence ? `Unmute Right Slice #${sliceRight.index}` : `Mute Right Slice #${sliceRight.index}`,
                icon: ICONS.eyeOff,
                onClick: () => {
                  ui.handleToggleSliceSilence(sliceRight.id);
                },
              },
            ]
          : []),
      ]);
      return;
    }

    // Otherwise, right-clicked on empty area within a slice:
    const hitSlice = ui.state.currentResult.slices.find(
      (s) => clickedFrame >= s.startFrame && clickedFrame <= s.endFrame
    );

    showContextMenu(ui, e.clientX, e.clientY, [
      { label: hitSlice ? `Slice #${hitSlice.index} (${((clickedFrame / ui.state.sampleRate) * 1000).toFixed(1)} ms)` : 'Audio Waveform', isHeader: true },
      {
        label: `+ Add Cut Marker Here (${clickedFrame.toLocaleString()} smp)`,
        icon: ICONS.plus,
        onClick: () => {
          ui.registerManualBoundary(clickedFrame);
          ui.state.currentResult = ui.state.context.slicer.splitSliceAtFrame(
            ui.state.currentResult!,
            ui.state.pcm,
            ui.state.sampleRate,
            clickedFrame,
            ui.state.options.snapZeroCrossing,
            ui.state.options
          );
          const updatedBoundaries = ui.state.context.slicer.extractBoundaryFrames(ui.state.currentResult!, ui.state.pcm.length);
          const newIdx = updatedBoundaries.findIndex((b) => Math.abs(b - clickedFrame) < 64);
          if (newIdx > 0 && newIdx < updatedBoundaries.length - 1) {
            ui.state.activeBoundaryIndex = newIdx;
          }
          ui.render();
          toast(`Added slice cut at ${clickedFrame.toLocaleString()} smp.`, 'success');
        },
      },
      ...(hitSlice
        ? [
            {
              label: `Audition Slice #${hitSlice.index}`,
              icon: ICONS.play,
              onClick: () => ui.auditionSlice(hitSlice),
            },
            {
              label: hitSlice.isSilence ? `Unmute Slice (Mark Active)` : `Mark as Silence (Mute)`,
              icon: ICONS.eyeOff,
              onClick: () => {
                ui.handleToggleSliceSilence(hitSlice.id);
              },
            },
            {
              label: `${MUSICIAN_TERMS.noisePrint} — Slice #${hitSlice.index}`,
              icon: ICONS.wave,
              onClick: () => {
                ui.state.capturedNoiseProfile = ui.state.context.takes.captureNoisePrintFromRegion(ui.state.pcm, ui.state.sampleRate, {
                  startFrame: hitSlice.startFrame,
                  endFrame: hitSlice.endFrame,
                  label: `Slice #${hitSlice.index}`,
                });
                toast(
                  `Captured noise print from Slice #${hitSlice.index} (${ui.state.capturedNoiseProfile.levelDbfs.toFixed(1)} dBFS). Ready for DSP cleaning or AI Enhance!`,
                  'success'
                );
                ui.render();
              },
            },
            { label: '', isDivider: true },
            {
              label: `Delete Slice #${hitSlice.index}`,
              icon: ICONS.trash,
              isDanger: true,
              onClick: () => {
                ui.removeManualBoundary(hitSlice.startFrame);
                ui.state.currentResult = ui.state.context.slicer.deleteSlice(ui.state.currentResult!, ui.state.pcm, ui.state.sampleRate, hitSlice.id, ui.state.options);
                ui.render();
                toast(`Deleted slice #${hitSlice.index}.`, 'info');
              },
            },
          ]
        : []),
    ]);
  });


}

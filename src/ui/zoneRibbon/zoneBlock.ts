// ─────────────────────────────────────────────────────────
// Zone ribbon — bloque de zona con bandas de velocidad y watermarks
// ─────────────────────────────────────────────────────────

import type { Zone } from '../../core/types';
import { midiToNoteName } from '../../core/dsp/audioSlicer/SlicerTypes';
import { ICONS } from '../icons';
import type { ClassicOverlapPeer, ExtendedReport } from './overlaps.ts';
import type { WaveMode, ZoneRibbonHandlers } from './types.ts';
import { buildWatermarkSvg } from './watermark.ts';

export interface ZoneBlockInput {
  zone: Zone;
  index: number;
  zoneCount: number;
  activeZoneId: string | null;
  waveMode: WaveMode;
  handlers: Pick<ZoneRibbonHandlers, 'getWaveforms'>;
  extReport: ExtendedReport | null;
  classicOverlaps?: ClassicOverlapPeer[];
}

export function renderZoneBlock(input: ZoneBlockInput): string {
  const { zone, index, zoneCount, activeZoneId, waveMode, handlers, extReport } = input;
  const classicOverlaps = input.classicOverlaps ?? [];
  const span = Math.max(1, zone.highKey - zone.lowKey + 1);
  const widthPct = (span / 128) * 100;
  const isSelected = zone.id === activeZoneId;
  const lowLabel = zone.sampleLow ? zone.sampleLow.split(/[/\\]/).pop() : '(No sample)';
  const highLabel = zone.sampleHigh ? zone.sampleHigh.split(/[/\\]/).pop() : null;
  const lowStr = midiToNoteName(zone.lowKey);
  const highStr = midiToNoteName(zone.highKey);
  const rootStr = midiToNoteName(zone.rootKey);
  const hasHighVel = Boolean(highLabel);
  const rootRelPct =
    span > 1
      ? ((zone.rootKey - zone.lowKey + 0.5) / span) * 100
      : 50;
  const canResizeRight = index < zoneCount - 1;
  const wf = handlers.getWaveforms?.(zone.id);
  const useProcessed = waveMode === 'resynthesis' && wf?.processed && wf.processed.length > 0;
  const lowPeaks = useProcessed ? wf!.processed! : (wf?.lowOriginal ?? []);
  const highPeaks = useProcessed ? wf!.processed! : (wf?.highOriginal ?? lowPeaks);
  const lowSvg = buildWatermarkSvg(lowPeaks, Boolean(useProcessed));
  const highSvg = buildWatermarkSvg(highPeaks, Boolean(useProcessed));

  const extSpanIntersections = extReport
    ? extReport.intersectingKeySpans.filter(
        (sp) => sp.lowKey <= zone.highKey && sp.highKey >= zone.lowKey
      )
    : [];
  const isIntersecting = extSpanIntersections.length > 0 || classicOverlaps.length > 0;
  const intersectPeerText = extSpanIntersections.length > 0
    ? `Regions ${Array.from(new Set(extSpanIntersections.flatMap((s) => s.regionIndices))).map((n) => `#${n}`).join(', ')}`
    : classicOverlaps.length > 0
      ? `Zones ${classicOverlaps.map((o) => `#${o.index}`).join(', ')}`
      : '';

  const split = Math.max(2, Math.min(127, zone.velSplit ?? 64));
  const highPct = ((128 - split) / 127) * 100;
  const lowPct = ((split - 1) / 127) * 100;
  const highVelText = `${split}–127`;
  const lowVelText = `1–${split - 1}`;
  const highVelTitle = `High Vel (${split}..127): ${highLabel}`;
  const lowVelTitle = `Low Vel (1..${split - 1}): ${lowLabel}`;

  const velocityBandsHtml = hasHighVel
    ? `
      <div class="zone-vel-band zone-vel-high" style="height: ${highPct.toFixed(1)}%;" title="${highVelTitle}">
        ${highSvg}
        <span class="vel-band-badge">V ${highVelText}</span>
        <span class="zone-sample-tag">${highLabel}</span>
      </div>
      <div class="zone-vel-divider" title="Split Point @ ${split} · Low: 1–${split - 1} | High: ${split}–127">
        <span class="vel-divider-handle">${split}</span>
      </div>
      <div class="zone-vel-band zone-vel-low ${!zone.sampleLow ? 'is-missing-vel' : ''}" style="height: ${lowPct.toFixed(1)}%;" title="${lowVelTitle}">
        ${lowSvg}
        <span class="vel-band-badge">V ${lowVelText}</span>
        <span class="zone-sample-tag">${lowLabel}</span>
      </div>
    `
    : `
      <div class="zone-vel-band zone-vel-full" style="height: 100%;" title="Full Velocity (1..127): ${lowLabel}">
        ${lowSvg}
        <span class="vel-band-badge">V 1–127</span>
        <span class="zone-sample-tag">${lowLabel}</span>
      </div>
    `;

  const zoneTitle = `Zone #${index + 1}: Keys ${lowStr} (${zone.lowKey}) .. ${highStr} (${zone.highKey}) | Root: ${rootStr} (${zone.rootKey}) | ${hasHighVel ? `Low Vel 1..${split - 1} + High Vel ${split}..127` : 'Vel 1..127'}${isIntersecting ? ` | INTERSECTION (${intersectPeerText})` : ''} · [←/→: seleccionar zona · Shift+←/→: ajustar frontera ±1 semitono · Doble clic / Alt+Clic: dividir]`;

  return `
    <div
      class="ribbon-zone-block ${isSelected ? 'is-selected' : ''} ${!zone.sampleLow ? 'has-no-sample' : ''} ${hasHighVel ? 'has-two-vel-layers' : ''} ${isIntersecting ? 'is-intersecting' : ''}"
      data-zone-id="${zone.id}"
      tabindex="0"
      role="button"
      aria-selected="${isSelected ? 'true' : 'false'}"
      aria-label="Zone #${index + 1}: Keys ${lowStr} to ${highStr}"
      style="width: ${widthPct.toFixed(3)}%;"
      title="${zoneTitle}"
    >
      <div class="zone-block-header">
        <span class="zone-num">${isIntersecting ? `${ICONS.alert} ` : ''}#${index + 1}</span>
        <span class="zone-range">${lowStr}–${highStr}</span>
        <span class="zone-root-marker">R:${rootStr}</span>
      </div>
      <div class="zone-block-body">
        ${velocityBandsHtml}
        <div class="zone-root-pin-line" style="left: ${rootRelPct.toFixed(1)}%;" title="Root Key: ${rootStr} (${zone.rootKey})"></div>
      </div>
      ${canResizeRight ? `<div class="zone-key-resizer" data-zone-id="${zone.id}" title="Drag to move boundary between Zone #${index + 1} and Zone #${index + 2}"></div>` : ''}
    </div>
  `;
}

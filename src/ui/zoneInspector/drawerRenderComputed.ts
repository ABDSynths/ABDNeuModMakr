// ── drawerRenderTemplate / computed helpers ──

import type { InspectorContext } from './types.ts';
import { escHtml, escAttr } from '../escape.ts';
import { basenameOf } from './zoneTemplates.ts';
import { formatBytes } from '../../core/pathUtils.ts';
import { analyzeDrumCollisions } from '../../core/gmDrumMap.ts';
import { ICONS } from '../icons';
import { midiNoteToString } from '../ZoneRibbon.ts';

export interface DrawerComputed {
  drumCollisionDrawerAlertHtml: string;
  currentPrimarySample: string | null | undefined;
  lowOptionsHtml: string;
  highOptionsHtml: string;
  effLowKey: number;
  effRootKey: number;
  effHighKey: number;
  effDetune: number;
  effVolume: number;
  effPan: number;
  effFmtInfo: { numChannels: number; bitsPerSample: number; sampleRate: number; byteSize?: number; totalFrames?: number; durationSec: number; loopStart: number; loopEnd: number } | null;
  formatByteSize: (bytes?: number) => string;
  renderTechSpecsBox: (info: { numChannels: number; bitsPerSample: number; sampleRate: number; byteSize?: number; totalFrames?: number; durationSec: number; loopStart: number; loopEnd: number }) => string;
  regSampleLabel: string;
  drawerTitleText: string;
  overlapAlertHtml: string;
}

export function computeDrawerComputed(
  ui: InspectorContext,
  isExtended: boolean,
  extRegions: Array<{ id: string; lowKey: number; highKey: number; rootKey: number; lowVel: number; highVel: number; sampleName?: string; detune: number; volume: number; pan: number }>,
  activeReg: { id: string; lowKey: number; highKey: number; rootKey: number; lowVel: number; highVel: number; sampleName?: string; detune: number; volume: number; pan: number } | null,
  activeRegIdx: number,
  zonesList: Array<{ id: string; lowKey: number; highKey: number; rootKey: number; detune: number; volume: number; pan: number; sampleLow: string | null; sampleHigh?: string | null }>,
  z: { id: string; lowKey: number; highKey: number; rootKey: number; detune: number; volume: number; pan: number; sampleLow: string | null; sampleHigh?: string | null },
  isEs: boolean,
  loadedSamples: string[],
  regOverlapInfo: { fullIntersections: Array<{ index: number }> } | null | undefined,
  zoneOverlapPeers: Array<{ index: number }>
): DrawerComputed {
  let drumCollisionDrawerAlertHtml = '';
  if (ui.state.keyMappingMode === 'drum') {
    const itemsForColl = isExtended
      ? extRegions.map((r) => ({
          id: r.id,
          lowKey: r.lowKey,
          highKey: r.highKey,
          rootKey: r.rootKey,
          lowVel: r.lowVel,
          highVel: r.highVel,
        }))
      : zonesList.map((zn) => ({
          id: zn.id,
          lowKey: zn.lowKey,
          highKey: zn.highKey,
          rootKey: zn.rootKey,
          lowVel: 1,
          highVel: 127,
        }));
    const collReport = analyzeDrumCollisions(itemsForColl);
    const activeItemId = isExtended && activeReg ? activeReg.id : z.id;
    const cInfo = collReport.collisionMap[activeItemId];
    if (cInfo) {
      const peerNames = cInfo.peerIndices.map((i: number) => `${isExtended ? (isEs ? 'Región' : 'Region') : (isEs ? 'Zona' : 'Zone')} #${i}`).join(', ');
      drumCollisionDrawerAlertHtml = `
        <div class="drum-collision-alert">
          <span class="alert-icon">${ICONS.alert}</span>
          <div class="alert-content">
            <strong>${isEs ? '¡Colisión de Percusión GM Detectada!' : 'GM Drum Collision Detected!'}</strong>
            <div>${isEs ? `La pieza de batería <strong>${escHtml(cInfo.drumLabel)}</strong> también está mapeada en ${peerNames} con velocidad solapada. Cambia la pieza o ajusta las capas de velocidad para evitar conflictos de reproducción.` : `Drum piece <strong>${escHtml(cInfo.drumLabel)}</strong> is also mapped to ${peerNames} with overlapping velocity. Change drum piece or adjust velocity layers to avoid playback conflict.`}</div>
          </div>
        </div>
      `;
    }
  }

  const currentPrimarySample =
    isExtended && activeReg ? activeReg.sampleName : z.sampleLow;
  const lowOptionsHtml = [
    `<option value="">${isEs ? '-- Seleccionar Muestra Cargada --' : '-- Select Loaded Sample --'}</option>`,
    ...loadedSamples.map(
      (s) => `<option value="${escAttr(s)}" ${currentPrimarySample === s ? 'selected' : ''}>${escHtml(basenameOf(s))}</option>`
    ),
  ].join('');
  const highOptionsHtml = [
    `<option value="">${isEs ? '-- Ninguna (Low Vel cubre 1..127) --' : '-- None (Low Vel covers 1..127) --'}</option>`,
    ...loadedSamples.map(
      (s) => `<option value="${escAttr(s)}" ${z.sampleHigh === s ? 'selected' : ''}>${escHtml(basenameOf(s))}</option>`
    ),
  ].join('');

  const effLowKey = isExtended && activeReg ? activeReg.lowKey : z.lowKey;
  const effRootKey = isExtended && activeReg ? activeReg.rootKey : z.rootKey;
  const effHighKey = isExtended && activeReg ? activeReg.highKey : z.highKey;
  const effDetune = isExtended && activeReg ? activeReg.detune : z.detune;
  const effVolume = isExtended && activeReg ? activeReg.volume : z.volume;
  const effPan = isExtended && activeReg ? activeReg.pan : z.pan;

  const effFmtInfo = (ui.state.handlers.getZoneSampleFormatInfo?.(z.id, activeReg?.id) ?? null) as { numChannels: number; bitsPerSample: number; sampleRate: number; byteSize?: number; totalFrames?: number; durationSec: number; loopStart: number; loopEnd: number } | null;

  const formatByteSize = (bytes?: number): string => {
    if (!bytes || bytes <= 0) return '—';
    return formatBytes(bytes);
  };

  const renderTechSpecsBox = (info: { numChannels: number; bitsPerSample: number; sampleRate: number; byteSize?: number; totalFrames?: number; durationSec: number; loopStart: number; loopEnd: number }) => {
    if (!info) return '';
    const chLabel =
      info.numChannels === 4
        ? '4.0 Quad'
        : info.numChannels === 2
          ? (isEs ? '2.0 Estéreo' : '2.0 Stereo')
          : info.numChannels === 1
            ? '1.0 Mono'
            : `${info.numChannels} ch`;
    const resLabel = `${info.bitsPerSample}-bit PCM`;
    const rateLabel = `${(info.sampleRate / 1000).toFixed(1)} kHz`;
    const sizeLabel = formatByteSize(info.byteSize);
    const framesCount = info.totalFrames ?? Math.round(info.durationSec * info.sampleRate);
    const durLabel = `${info.durationSec.toFixed(3)}s (${framesCount.toLocaleString()} f)`;
    const hasLoop = info.loopEnd > info.loopStart;
    const loopLabel = hasLoop
      ? `${info.loopStart.toLocaleString()}..${info.loopEnd.toLocaleString()}`
      : (isEs ? 'Sin Bucle' : 'No Loop');

    return `
      <div class="sample-tech-spec-box" title="${isEs ? 'Especificaciones Técnicas de la Muestra' : 'Sample Technical Specifications'}">
        <div class="spec-cell">
          <span class="spec-label">${isEs ? 'TAMAÑO' : 'FILE SIZE'}</span>
          <span class="spec-value is-highlight">${sizeLabel}</span>
        </div>
        <div class="spec-cell">
          <span class="spec-label">${isEs ? 'CANALES' : 'CHANNELS'}</span>
          <span class="spec-value">${chLabel}</span>
        </div>
        <div class="spec-cell">
          <span class="spec-label">${isEs ? 'RESOLUCIÓN' : 'RESOLUTION'}</span>
          <span class="spec-value">${resLabel}</span>
        </div>
        <div class="spec-cell">
          <span class="spec-label">${isEs ? 'FREC. MUESTREO' : 'SAMPLE RATE'}</span>
          <span class="spec-value">${rateLabel}</span>
        </div>
        <div class="spec-cell">
          <span class="spec-label">${isEs ? 'DURACIÓN' : 'DURATION'}</span>
          <span class="spec-value">${durLabel}</span>
        </div>
        <div class="spec-cell">
          <span class="spec-label">${isEs ? 'RANGO DE BUCLE' : 'LOOP RANGE'}</span>
          <span class="spec-value ${hasLoop ? 'is-loop' : 'is-muted'}">${loopLabel}</span>
        </div>
      </div>
    `;
  };

  const regSampleLabel =
    isExtended && activeReg
      ? activeReg.sampleName
        ? basenameOf(activeReg.sampleName)
        : (isEs ? 'Muestra Vacía' : 'Empty Sample')
      : '';

  const drawerTitleText =
    isExtended && activeReg
      ? `${isEs ? 'REGIÓN' : 'REGION'} #${activeRegIdx + 1}: ${regSampleLabel} (${midiNoteToString(activeReg.lowKey)}..${midiNoteToString(activeReg.highKey)} • VEL ${activeReg.lowVel}..${activeReg.highVel})`
      : `${isEs ? 'METADATOS DE ZONA' : 'ZONE'} #${ui.state.zoneIndex + 1}${isEs ? '' : ' METADATA'} (${midiNoteToString(z.lowKey)} .. ${midiNoteToString(z.highKey)})`;

  let overlapAlertHtml = '';
  if (isExtended && regOverlapInfo && regOverlapInfo.fullIntersections.length > 0) {
    const peerText = regOverlapInfo.fullIntersections
      .map((p: { index: number }) => `${isEs ? 'Región' : 'Region'} #${p.index}`)
      .join(', ');
    overlapAlertHtml = `
      <div class="overlap-alert-banner is-warning">
        <span class="overlap-alert-icon">${ICONS.alert}</span>
        <div class="overlap-alert-body">
          <strong>${isEs ? 'Intersección 2D de Tecla y Velocidad Detectada' : '2D Key &amp; Velocity Intersection Detected'}</strong>
          <span>${isEs ? `Esta región se solapa tanto en rango de teclas como en velocidad con <strong>${peerText}</strong>. Ambas muestras sonarán simultáneamente en el rango de intersección a menos que uses fundido cruzado o las ajustes.` : `This region overlaps in both key range and velocity with <strong>${peerText}</strong>. Both samples will trigger simultaneously in the intersecting range unless crossfaded or adjusted.`}</span>
        </div>
      </div>
    `;
  } else if (!isExtended && zoneOverlapPeers.length > 0) {
    const peerText = zoneOverlapPeers.map((p: { index: number }) => `${isEs ? 'Zona' : 'Zone'} #${p.index}`).join(', ');
    overlapAlertHtml = `
      <div class="overlap-alert-banner is-warning">
        <span class="overlap-alert-icon">${ICONS.alert}</span>
        <div class="overlap-alert-body">
          <strong>${isEs ? 'Solape de Rango de Teclas Detectado' : 'Key Range Overlap Detected'}</strong>
          <span>${isEs ? `Esta zona se solapa con <strong>${peerText}</strong>.` : `This zone overlaps with <strong>${peerText}</strong>.`}</span>
        </div>
      </div>
    `;
  }

  return {
    drumCollisionDrawerAlertHtml,
    currentPrimarySample,
    lowOptionsHtml,
    highOptionsHtml,
    effLowKey,
    effRootKey,
    effHighKey,
    effDetune,
    effVolume,
    effPan,
    effFmtInfo,
    formatByteSize,
    renderTechSpecsBox,
    regSampleLabel,
    drawerTitleText,
    overlapAlertHtml,
  };
}
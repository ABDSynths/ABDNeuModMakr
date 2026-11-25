// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Application Actions (AI Toggle, Chopper, Loop Editor, Cover)
// ─────────────────────────────────────────────────────────

import { DEFAULT_AI_ASSISTANCE_CONFIG } from '../../core';
import { yieldToUI } from '../../core/asyncUtils.ts';
import { bridgeClient } from '../../core/bridge/BridgeClient';
import { computeBatchAutoLoopForZones, type BatchAutoLoopItemInput } from '../../core/dsp/LoopEditorTools';
import { decodeWav } from '../../core/dsp/WavDecoder';
import { formatKb } from '../../core/pathUtils.ts';
import { toast } from '../../ui/notify';
import type { AppContext } from './appContext';

export function handleToggleAiAssistance(ctx: AppContext): void {
  if (!ctx.session) return;
  const current = ctx.session.processConfig.aiConfig ?? DEFAULT_AI_ASSISTANCE_CONFIG;
  const nextEnabled = !current.enabled;
  ctx.session = ctx.core.updateProcessConfig({
    aiConfig: { ...current, enabled: nextEnabled },
  });
  if (nextEnabled) {
    const isBridge = bridgeClient.isConnected();
    if (!isBridge) {
      toast('AI Assistance enabled (using local DSP fallback if Companion Bridge is offline)', 'info');
    } else {
      toast('AI Assistance enabled (Companion Bridge ready)', 'success');
    }
  } else {
    toast('100% Algorithmic DSP Mode activated', 'info');
  }
  ctx.refreshUI();
}

export async function openAudioChopper(ctx: AppContext): Promise<void> {
  const activeZone = ctx.getActiveZone();
  const isExtended = (ctx.session?.processConfig.workingMode ?? 'classic') === 'extended';
  let sampleName = '';
  if (isExtended) {
    const extRegId = ctx.inspector.getSelectedRegionId();
    const extReg = ctx.session?.extendedRegions?.find((r) => r.id === extRegId);
    sampleName = extReg?.sampleName || activeZone?.sampleLow || activeZone?.sampleHigh || '';
  } else {
    sampleName = activeZone?.sampleLow || activeZone?.sampleHigh || '';
  }

  let pcm = new Float32Array(0);
  let sampleRate = 44100;
  const filename = sampleName || 'Sample.wav';

  if (sampleName) {
    try {
      const buf = ctx.core.getSampleBuffer(sampleName);
      if (buf) {
        const decoded = decodeWav(buf);
        const srcPcm = decoded.mono.length > 0 ? decoded.mono : decoded.channels[0];
        pcm = srcPcm ? new Float32Array(srcPcm) : new Float32Array(0);
        sampleRate = decoded.sampleRate;
      }
    } catch (err) {
      toast(`Could not decode sample for chopper: ${err instanceof Error ? err.message : String(err)}`, 'warning');
    }
  }

  ctx.audioChopperModal.open(pcm, sampleRate, filename);
}

export function openLoopEditor(ctx: AppContext): void {
  const activeZone = ctx.getActiveZone();
  const activeRegId = ctx.inspector?.getSelectedRegionId() ?? undefined;
  ctx.loopEditorModal.open({
    zoneId: activeZone?.id,
    regionId: activeRegId,
  });
}

export async function handleAutoLoopAllZones(ctx: AppContext): Promise<number> {
  if (!ctx.session) return 0;
  const regions = ctx.core.getExtendedRegions();
  if (regions.length === 0) {
    toast('No hay zonas o regiones para aplicar AutoLoop.', 'warning');
    return 0;
  }

  const inputs: BatchAutoLoopItemInput[] = [];
  for (const reg of regions) {
    const loopData = ctx.core.getZoneLoopEditorData(undefined, reg.id);
    if (!loopData || loopData.monoPcm.length < 64) continue;
    inputs.push({
      id: reg.id,
      sampleName: loopData.sampleName,
      monoPcm: loopData.monoPcm,
      sampleRate: loopData.sampleRate,
      existingLoopStart: reg.loopEnd > reg.loopStart ? reg.loopStart : undefined,
      existingLoopEnd: reg.loopEnd > reg.loopStart ? reg.loopEnd : undefined,
    });
  }

  const computed = computeBatchAutoLoopForZones(inputs);
  if (computed.length === 0) {
    toast('Ninguna zona tenía audio suficiente para calcular puntos de bucle.', 'warning');
    return 0;
  }

  ctx.core.updateExtendedRegionsBatch(
    computed.map((item) => ({
      regionId: item.id,
      changes: {
        loopMode: item.loopMode,
        loopStart: item.loopStart,
        loopEnd: item.loopEnd,
        hasPlaybackOverride: true,
      },
    })),
    `AutoLoop All Zones (${computed.length})`
  );

  ctx.session = ctx.core.getSession()!;
  const avgQuality = Math.round(
    computed.reduce((acc, r) => acc + r.seamQualityPercent, 0) / computed.length
  );
  ctx.telemetryDrawer.addLog(
    `AutoLoop en lote (zc-snap): Aplicados puntos de bucle en ${computed.length} zona(s)/región(es) (calidad media de empalme: ${avgQuality}%).`
  );
  toast(
    `AutoLoop aplicado en ${computed.length} zona(s) (zc-snap • empalme medio ${avgQuality}%).`,
    'success'
  );
  ctx.refreshUI();
  return computed.length;
}

export async function handleCoverImageUpload(ctx: AppContext, file: File): Promise<void> {
  try {
    if (ctx.session && ctx.session.processConfig.workingMode !== 'extended') {
      ctx.session = ctx.core.updateProcessConfig({ workingMode: 'extended' });
    }
    ctx.processPanel?.setCoverConverting(true, file.name);
    await yieldToUI(60);

    const art = await ctx.core.convertAndSetModelCoverArtwork(file, file.name);
    ctx.session = ctx.core.getSession()!;
    ctx.processPanel?.setCoverConverting(false);
    const kb = formatKb(art.byteLength);
    ctx.telemetryDrawer.addLog(
      `Cover Artwork converted to WebP: ${art.width}×${art.height} (${kb} KB) from "${file.name}" -> 05_extended_model/cover.webp`
    );
    toast(`Cover converted to .webp (${art.width}×${art.height}, ${kb} KB)`, 'success');
    ctx.refreshUI();
  } catch (err) {
    ctx.processPanel?.setCoverConverting(false);
    toast(
      `Failed to convert cover image: ${err instanceof Error ? err.message : String(err)}`,
      'error'
    );
  }
}

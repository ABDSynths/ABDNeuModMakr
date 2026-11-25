// ─────────────────────────────────────────────────────────
// Import handlers — carga de muestras decodificadas (oleada 2X)
// ─────────────────────────────────────────────────────────

import type { Zone } from '../../../core';
import type { CoreService } from '../../../core';
import { transcodeAnyAudioToWavBuffer } from '../../../core/dsp/WavDecoder.ts';
import { withLoading } from '../../../ui/LoadingModal';
import { toast } from '../../../ui/notify';
import type { ImportContext } from './types.ts';

type DecodedSample = ReturnType<CoreService['registerSampleBuffer']>;

async function decodeAndRegister(ctx: ImportContext, file: File): Promise<DecodedSample> {
  const rawBuf = await file.arrayBuffer();
  const buffer = await transcodeAnyAudioToWavBuffer(rawBuf, file.name);
  return ctx.core.registerSampleBuffer(file.name, buffer);
}

function describeDecoded(decoded: DecodedSample): string {
  return `${decoded.formatTag.toUpperCase()}, ${decoded.sampleRate} Hz, ${decoded.bitsPerSample}-bit, ${decoded.numChannels}ch, ${decoded.durationSec.toFixed(2)}s`;
}

function logDecodeError(ctx: ImportContext, file: File, err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err);
  ctx.log(`Error loading ${file.name}: ${msg}`);
  toast(`Failed to decode audio file "${file.name}": ${msg}`, 'error');
}

export async function loadSampleFileIntoZone(
  ctx: ImportContext,
  zoneId: string,
  slot: 'low' | 'high',
  file: File
): Promise<void> {
  try {
    await withLoading('LOADING AUDIO SAMPLE...', `Decoding "${file.name}"...`, async () => {
      const decoded = await decodeAndRegister(ctx, file);
      const targetZone = ctx.session?.zones.find((z) => z.id === zoneId);
      const effectiveSlot = slot === 'high' && targetZone && !targetZone.sampleLow ? 'low' : slot;
      const changes: Partial<Zone> = effectiveSlot === 'low' ? { sampleLow: file.name } : { sampleHigh: file.name };
      if (
        effectiveSlot === 'high' &&
        decoded.instrument &&
        decoded.instrument.lowVelocity >= 2 &&
        decoded.instrument.lowVelocity <= 127
      ) {
        const isExtended = ctx.session?.processConfig.workingMode === 'extended';
        changes.velSplit = isExtended ? decoded.instrument.lowVelocity : 64;
      }
      await ctx.core.updateZone(zoneId, changes);
      ctx.session = ctx.core.getSession()!;
      ctx.log(
        `Loaded ${file.name} into ${effectiveSlot === 'low' ? 'Low Vel' : 'High Vel'} (${describeDecoded(decoded)})`
      );
      ctx.refresh();
    });
  } catch (err) {
    logDecodeError(ctx, file, err);
  }
}

export async function loadSampleFileIntoRegion(
  ctx: ImportContext,
  regionId: string,
  file: File
): Promise<void> {
  try {
    await withLoading('LOADING AUDIO SAMPLE...', `Decoding "${file.name}"...`, async () => {
      const decoded = await decodeAndRegister(ctx, file);
      const changes: Parameters<CoreService['updateExtendedRegion']>[1] = { sampleName: file.name };
      await ctx.core.updateExtendedRegion(regionId, changes);
      ctx.session = ctx.core.getSession()!;
      ctx.log(`Loaded ${file.name} into Region [${regionId}] (${describeDecoded(decoded)})`);
      ctx.refresh();
    });
  } catch (err) {
    logDecodeError(ctx, file, err);
  }
}

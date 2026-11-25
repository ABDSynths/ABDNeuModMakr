// ─────────────────────────────────────────────────────────
// AudioChopperModal — session/injectSlices (Fase 42.5)
// Mapea los slices validos a zonas Classic o regiones Extended.
// ─────────────────────────────────────────────────────────

import type { Zone, ExtendedRegion } from '../../../core/types.ts';
import type { ChopperContext } from '../types.ts';
import { toast } from '../../notify.ts';

export function handleInjectSlicesIntoSession(ctx: ChopperContext): void {
    const res = ctx.state.currentResult;
    if (!res) return;

    const validSlices = res.slices.filter((s) => !s.isSilence);
    if (validSlices.length === 0) {
      toast('No valid slices to inject into session.', 'warning');
      return;
    }

    // If in REX / Groove Loop workflow, also store Tempo-Sync metadata in ProcessConfig
    if ((ctx.state.options.workflowMode ?? 'rex_groove_loop') === 'rex_groove_loop') {
      const sourceBpm = res.detectedBpm || ctx.state.options.bpm || 120;
      const targetBpm = ctx.state.options.targetBpm ?? res.targetBpm ?? sourceBpm;
      const barCount = res.detectedBars ?? ctx.state.options.barCount ?? 2;
      ctx.state.context.onUpdateTempoSync?.({
        enabled: true,
        sourceBpm,
        targetBpm,
        barCount,
        timeSignature: [4, 4],
        grooveMode: ctx.state.options.mode === 'chromatic' ? 'melodic_phrase' : 'sliced_kit',
        sliceCount: validSlices.length,
      });
    }

    const isExtended = ctx.state.context.getCurrentWorkingMode() === 'extended';
    const baseName = (ctx.state.sourceFilename || 'sample').replace(/\.[^/.]+$/, '');
    const audioSamples: Array<{ name: string; buffer: ArrayBuffer }> = [];

    validSlices.forEach((sl, idx) => {
      const sliceWavName = `${baseName}_slice${String(idx + 1).padStart(2, '0')}.wav`;
      const wavBuffer = ctx.state.context.media.encodePcm16Wav(sl.pcm, ctx.state.sampleRate, {
        rootKey: sl.rootKey,
        lowKey: sl.lowKey,
        highKey: sl.highKey,
      });
      audioSamples.push({ name: sliceWavName, buffer: wavBuffer });
    });

    if (isExtended) {
      const isDrum = ctx.state.options.mode === 'drums';
      const regions: ExtendedRegion[] = validSlices.map((sl, idx) => ({
        id: `reg_chopped_${idx + 1}_${Date.now()}`,
        sampleName: audioSamples[idx].name,
        rootKey: sl.rootKey,
        lowKey: sl.lowKey,
        highKey: sl.highKey,
        lowVel: sl.lowVel,
        highVel: sl.highVel,
        detune: 0,
        volume: 0,
        pan: 0,
        pitchKeytrack: isDrum ? 0 : 100,
        trigger: 'attack',
        keyFadeIn: 0,
        keyFadeOut: 0,
        velFadeIn: 0,
        velFadeOut: 0,
        fadeCurve: 'equal-power',
        loopMode: 'no_loop',
        loopStart: 0,
        loopEnd: sl.pcm.length,
        loopCrossfadeMs: 0,
        sampleRate: ctx.state.sampleRate,
        numChannels: 1,
      }));

      ctx.state.context.onInjectExtendedRegions?.(regions, audioSamples);
      toast(`Successfully mapped ${regions.length} audio slices to 2D Sampler Regions!`, 'success');
    } else {
      const zones: Zone[] = validSlices.map((sl, idx) => ({
        id: `zone_chopped_${idx + 1}_${Date.now()}`,
        rootKey: sl.rootKey,
        lowKey: sl.lowKey,
        highKey: sl.highKey,
        sampleLow: audioSamples[idx].name,
        sampleHigh: null,
        velSplit: 64,
        detune: 0,
        volume: 0,
        pan: 0,
      }));

      ctx.state.context.onInjectClassicZones?.(zones, audioSamples);
      toast(`Successfully mapped ${zones.length} audio slices to Classic Keyboard Zones!`, 'success');
    }

    ctx.close();
  }

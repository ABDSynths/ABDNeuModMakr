// ─────────────────────────────────────────────────────────
// AudioChopperModal — session/injectLoop (Fase 42.5)
// Conforma el loop al BPM objetivo y lo inyecta en la sesion.
// ─────────────────────────────────────────────────────────

import type { Zone, ExtendedRegion } from '../../../core/types.ts';
import type { ChopperContext } from '../types.ts';
import { toast } from '../../notify.ts';

export function handleInjectConformedLoopIntoSession(ctx: ChopperContext): void {
    const res = ctx.state.currentResult;
    if (!res || ctx.state.pcm.length === 0) return;

    const validSlices = res.slices.filter((s) => !s.isSilence);
    if (validSlices.length === 0) {
      toast('No valid slices to conform into a loop.', 'warning');
      return;
    }

    const sourceBpm = res.detectedBpm || ctx.state.options.bpm || 120;
    const targetBpm = ctx.state.options.targetBpm ?? res.targetBpm ?? sourceBpm;
    const barCount = res.detectedBars ?? ctx.state.options.barCount ?? 2;

    const conformed = ctx.state.context.slicer.conformLoopToTargetBpm(
      ctx.state.pcm,
      ctx.state.sampleRate,
      res.slices,
      sourceBpm,
      targetBpm,
      { barCount }
    );

    const isExtended = ctx.state.context.getCurrentWorkingMode() === 'extended';
    const baseName = (ctx.state.sourceFilename || 'loop').replace(/\.[^/.]+$/, '');
    const loopWavName = `${baseName}_loop_${Math.round(targetBpm)}bpm.wav`;
    const rootKey = ctx.state.options.mode === 'chromatic' ? (validSlices[0]?.rootKey ?? 60) : 60;
    const wavBuffer = ctx.state.context.media.encodePcm16Wav(conformed.pcm, ctx.state.sampleRate, {
      rootKey,
      lowKey: 0,
      highKey: 127,
      loopStart: 0,
      loopEnd: Math.max(0, conformed.pcm.length - 1),
    });

    const audioSamples = [{ name: loopWavName, buffer: wavBuffer }];

    // Persist Tempo-Sync contract metadata for the ABDAxionikVS Resinator v2
    ctx.state.context.onUpdateTempoSync?.({
      enabled: true,
      sourceBpm: targetBpm,
      targetBpm,
      barCount,
      timeSignature: [4, 4],
      grooveMode: ctx.state.options.mode === 'chromatic' ? 'melodic_phrase' : 'rex_loop',
      sliceCount: validSlices.length,
    });

    if (isExtended) {
      const region: ExtendedRegion = {
        id: `reg_loop_${Date.now()}`,
        sampleName: loopWavName,
        rootKey,
        lowKey: 0,
        highKey: 127,
        lowVel: 1,
        highVel: 127,
        detune: 0,
        volume: 0,
        pan: 0,
        pitchKeytrack: ctx.state.options.mode === 'drums' ? 0 : 100,
        trigger: 'attack',
        keyFadeIn: 0,
        keyFadeOut: 0,
        velFadeIn: 0,
        velFadeOut: 0,
        fadeCurve: 'equal-power',
        loopMode: 'loop_continuous',
        loopStart: 0,
        loopEnd: conformed.pcm.length,
        loopCrossfadeMs: 5,
        sampleRate: ctx.state.sampleRate,
        numChannels: 1,
      };
      ctx.state.context.onInjectExtendedRegions?.([region], audioSamples);
      toast(
        `Inyectado Loop Continuo conformado a ${targetBpm} BPM (${barCount} compases) + Tempo-Sync activo para Resinator v2.`,
        'success'
      );
    } else {
      const zone: Zone = {
        id: `zone_loop_${Date.now()}`,
        rootKey,
        lowKey: 0,
        highKey: 127,
        sampleLow: loopWavName,
        sampleHigh: null,
        velSplit: 64,
        detune: 0,
        volume: 0,
        pan: 0,
      };
      ctx.state.context.onInjectClassicZones?.([zone], audioSamples);
      toast(`Inyectado Loop Continuo conformado a ${targetBpm} BPM en sesión Classic.`, 'success');
    }

    ctx.close();
  }

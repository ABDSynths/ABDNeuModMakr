import type {
  AutoSamplerReleaseMode,
  AutoSamplerVelocityCurve,
} from '@abdsynths/shared/contracts/recordingSession';
import type { NotesPerOctaveOption } from '@abdsynths/shared/dsp/take/takeDsp.ts';
import {
  applyPilotRecommendationToConfig,
  buildScheduleFromConfig,
  enforceAutoSamplerConfigCoherence,
  resizeManualVelocityList,
  validateManualVelocities,
} from '../../../core/autoSampler/MidiAutoSampleSession.ts';
import { toast } from '../../notify.ts';
import type { RecorderContext } from '../types.ts';

export function bindDeckCoreEvents(
  ctx: RecorderContext,
  card: HTMLElement,
  hooks: { rebuildSchedule: () => void; rerenderDeck: () => void }
): void {
  const applyCoherence = (
    update: Parameters<typeof enforceAutoSamplerConfigCoherence>[1]
  ): void => {
    const coh = enforceAutoSamplerConfigCoherence(ctx.state.autoSamplerConfig, update);
    ctx.state.autoSamplerConfig = coh.config;
    if (coh.adjustmentNote) toast(coh.adjustmentNote, 'info');
    hooks.rebuildSchedule();
  };

  card.querySelector('#btn-as-rescan-midi')?.addEventListener('click', () => {
    void ctx.refreshMidiPorts();
  });
  card.querySelector('#btn-as-pilot-test')?.addEventListener('click', () => {
    void ctx.runPilotCalibration();
  });
  card.querySelector('#btn-as-apply-pilot-rtl')?.addEventListener('click', () => {
    const rec = ctx.state.lastPilotRecommendation;
    if (!rec) return;
    ctx.state.autoSamplerConfig = applyPilotRecommendationToConfig(
      ctx.state.autoSamplerConfig,
      rec,
      { applyEnvelopeAndVelocity: true }
    );
    ctx.state.activeSchedule = buildScheduleFromConfig(ctx.state.autoSamplerConfig);
    const selectedTake = ctx.getSelectedTake();
    if (selectedTake?.manifest) {
      selectedTake.manifest.latencySamples = rec.latencySamples;
      ctx.runAutoSamplerPostProcessOnTake(selectedTake);
      ctx.renderTakes();
      ctx.renderTakeInspector();
    }
    toast(
      `Applied RTL ${rec.latencyMs.toFixed(1)} ms (${rec.latencySamples} smp) and pilot recommendations.`,
      'success'
    );
    hooks.rerenderDeck();
  });

  card.querySelector('#as-midi-out')?.addEventListener('change', (e) => {
    ctx.state.midi.setSelectedOutputId((e.target as HTMLSelectElement).value);
  });
  card.querySelector('#as-midi-in')?.addEventListener('change', (e) => {
    ctx.state.midi.setSelectedInputId((e.target as HTMLSelectElement).value);
  });
  card.querySelector('#as-midi-ch')?.addEventListener('change', (e) => {
    const ch = parseInt((e.target as HTMLInputElement).value, 10);
    if (Number.isFinite(ch)) {
      ctx.state.autoSamplerConfig.midiChannel = Math.max(1, Math.min(16, ch));
      ctx.state.midi.setChannel(ctx.state.autoSamplerConfig.midiChannel);
    }
  });

  card.querySelector('#as-start-octave')?.addEventListener('change', (e) => {
    const startOct = parseInt((e.target as HTMLSelectElement).value, 10) || 2;
    applyCoherence({ changedField: 'startOctave', newStartOctave: startOct });
  });
  card.querySelector('#as-octave-count')?.addEventListener('change', (e) => {
    const v = parseInt((e.target as HTMLInputElement).value, 10);
    if (Number.isFinite(v)) {
      applyCoherence({ changedField: 'octaveCount', newOctaveCount: v });
    }
  });
  card.querySelector('#as-notes-per-oct')?.addEventListener('change', (e) => {
    const v = parseInt((e.target as HTMLSelectElement).value, 10) as NotesPerOctaveOption;
    if ([1, 2, 3, 4, 6, 12].includes(v)) {
      ctx.state.autoSamplerConfig.notesPerOctave = v;
      hooks.rebuildSchedule();
    }
  });

  card.querySelector('#as-gate-ms')?.addEventListener('change', (e) => {
    const v = parseInt((e.target as HTMLInputElement).value, 10);
    if (Number.isFinite(v)) {
      ctx.state.autoSamplerConfig.gateDurationMs = Math.max(80, Math.min(15000, v));
      hooks.rerenderDeck();
    }
  });
  card.querySelector('#as-release-mode')?.addEventListener('change', (e) => {
    ctx.state.autoSamplerConfig.releaseMode = (e.target as HTMLSelectElement)
      .value as AutoSamplerReleaseMode;
    hooks.rerenderDeck();
  });
  card.querySelector('#as-release-ms')?.addEventListener('change', (e) => {
    const v = parseInt((e.target as HTMLInputElement).value, 10);
    if (Number.isFinite(v)) {
      ctx.state.autoSamplerConfig.maxReleaseMs = Math.max(100, Math.min(20000, v));
      hooks.rerenderDeck();
    }
  });

  card.querySelector('#as-vel-layers')?.addEventListener('change', (e) => {
    const v = parseInt((e.target as HTMLInputElement).value, 10);
    if (Number.isFinite(v)) {
      applyCoherence({ changedField: 'velocityLayers', newVelocityLayers: v });
    }
  });
  card.querySelector('#as-vel-curve')?.addEventListener('change', (e) => {
    const newCurve = (e.target as HTMLSelectElement).value as AutoSamplerVelocityCurve;
    applyCoherence({ changedField: 'velocityCurve', newVelocityCurve: newCurve });
  });

  card.querySelectorAll<HTMLInputElement>('[data-manual-vel-idx]').forEach((inp) => {
    inp.addEventListener('change', () => {
      const idx = Number(inp.getAttribute('data-manual-vel-idx'));
      const val = parseInt(inp.value, 10);
      const list = ctx.state.autoSamplerConfig.manualVelocities;
      if (Number.isInteger(idx) && idx >= 0 && idx < list.length) {
        list[idx] = Number.isFinite(val) ? val : 0;
        if (validateManualVelocities(list).valid) {
          ctx.state.autoSamplerConfig.velocityLayers = list.length;
          hooks.rebuildSchedule();
        } else {
          hooks.rerenderDeck();
        }
      }
    });
  });

  card.querySelectorAll<HTMLButtonElement>('[data-remove-vel-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-remove-vel-idx'));
      const list = ctx.state.autoSamplerConfig.manualVelocities;
      if (list.length > 1 && idx >= 0 && idx < list.length) {
        list.splice(idx, 1);
        ctx.state.autoSamplerConfig.velocityLayers = list.length;
        hooks.rebuildSchedule();
      }
    });
  });

  card.querySelector('#btn-as-add-vel-layer')?.addEventListener('click', () => {
    const list = ctx.state.autoSamplerConfig.manualVelocities;
    if (list.length < 8) {
      ctx.state.autoSamplerConfig.manualVelocities = resizeManualVelocityList(list, list.length + 1);
      ctx.state.autoSamplerConfig.velocityLayers = ctx.state.autoSamplerConfig.manualVelocities.length;
      hooks.rebuildSchedule();
    }
  });

  card.querySelector('#btn-as-autofix-vels')?.addEventListener('click', () => {
    const vCheck = validateManualVelocities(ctx.state.autoSamplerConfig.manualVelocities);
    ctx.state.autoSamplerConfig.manualVelocities = vCheck.sanitizedVelocities;
    ctx.state.autoSamplerConfig.velocityLayers = vCheck.sanitizedVelocities.length;
    toast(
      `Velocidades manuales corregidas y ordenadas: ${vCheck.sanitizedVelocities.join(', ')}`,
      'success'
    );
    hooks.rebuildSchedule();
  });
}

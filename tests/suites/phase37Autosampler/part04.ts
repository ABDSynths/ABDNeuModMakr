// Fase 37 — tests 7–8 (part04) de la suite nativa MIDI AutoSampler.
// Aserciones movidas tal cual; el entry las lanza en su orden original.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RecordingEngine } from '@abdsynths/shared/dsp/take/recordingEngine.ts';
import {
  buildScheduleFromConfig,
  DEFAULT_AUTOSAMPLER_CONFIG,
  enforceAutoSamplerConfigCoherence,
  getMaxOctavesForStartOctave,
  runScheduledSweepOrchestrator,
  validateManualVelocities,
} from '../../../src/core/autoSampler/MidiAutoSampleSession.ts';

export async function runPart04(): Promise<void> {
  // ── Test 7: RecordingEngine.getRecentMonoSamples (Constant-Zoom Live Scrolling Window) ──
  {
    const engine = new RecordingEngine({
      sampleRate: 48000,
      channels: 1,
      start: () => undefined,
      stop: () => undefined,
    });
    await engine.beginMonitoring();
    engine.startRecording();
    const blockA = new Float32Array(1000).fill(0.25);
    const blockB = new Float32Array(500).fill(0.75);
    engine.pushSamples([blockA]);
    engine.pushSamples([blockB]);

    const recent400 = engine.getRecentMonoSamples(400);
    assert.equal(recent400.length, 400);
    assert.ok(Math.abs(recent400[0] - 0.75) < 1e-5);
    assert.ok(Math.abs(recent400[399] - 0.75) < 1e-5);

    const recent700 = engine.getRecentMonoSamples(700);
    assert.equal(recent700.length, 700);
    assert.ok(Math.abs(recent700[0] - 0.25) < 1e-5, 'First 200 samples of 700-sample tail must come from blockA');
    assert.ok(Math.abs(recent700[699] - 0.75) < 1e-5, 'Last 500 samples of 700-sample tail must come from blockB');
    engine.stopRecording();
    console.log('  ✓ Test 7 passed: RecordingEngine.getRecentMonoSamples constant-zoom window');
  }

  // ── Test 8: Documentation & Native UI Wiring Checks ──
  {
    assert.ok(
      fs.existsSync('DOCS/AUTOSAMPLER_DRUM_MAP_SPEC.md'),
      'DOCS/AUTOSAMPLER_DRUM_MAP_SPEC.md must exist'
    );
    // Fase 42.5 + P2.3 Oleada 2B: el modal se partió en src/ui/recorder/**.
    // Las aserciones de presencia cubren la fachada + todos los submódulos recursivamente.
    const collectRecorderTsFiles = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = `${dir}/${entry.name}`;
        return entry.isDirectory()
          ? collectRecorderTsFiles(full)
          : entry.name.endsWith('.ts')
            ? [full]
            : [];
      });
    const recModalSrc = ['src/ui/AudioRecorderModal.ts', ...collectRecorderTsFiles('src/ui/recorder')]
      .map((file) => fs.readFileSync(file, 'utf8'))
      .join('\n');
    assert.ok(
      recModalSrc.includes('drawLiveScrollingWaveform'),
      'AudioRecorderModal must implement drawLiveScrollingWaveform'
    );
    assert.ok(
      recModalSrc.includes('Continuar desde donde se paró'),
      'AudioRecorderModal must include the resume interrupted sweep action'
    );
    assert.ok(
      recModalSrc.includes('runScheduledSweepOrchestrator') &&
        typeof runScheduledSweepOrchestrator === 'function',
      'AudioRecorderModal must delegate the sweep loop to runScheduledSweepOrchestrator in MidiAutoSampleSession'
    );
    assert.ok(
      recModalSrc.includes('btn-as-apply-pilot-rtl'),
      'AudioRecorderModal must expose the Apply measured RTL action'
    );
    assert.ok(
      recModalSrc.includes('nmm-vel-curve-viz') && recModalSrc.includes('data-manual-vel-idx'),
      'AudioRecorderModal must render per-slot manual velocity fields and graphical velocity curve representation'
    );

    // Coherence rules: classic_neuron_2layer cannot allow 4 layers
    const cohNeuron = enforceAutoSamplerConfigCoherence(
      { ...DEFAULT_AUTOSAMPLER_CONFIG, velocityLayers: 4, velocityCurve: 'linear' },
      { changedField: 'velocityCurve', newVelocityCurve: 'classic_neuron_2layer' }
    );
    assert.equal(cohNeuron.config.velocityLayers, 2, 'Selecting classic_neuron_2layer must force 2 layers');

    const cohFromNeuronTo4 = enforceAutoSamplerConfigCoherence(
      { ...DEFAULT_AUTOSAMPLER_CONFIG, velocityLayers: 2, velocityCurve: 'classic_neuron_2layer' },
      { changedField: 'velocityLayers', newVelocityLayers: 4 }
    );
    assert.equal(cohFromNeuronTo4.config.velocityLayers, 4);
    assert.equal(cohFromNeuronTo4.config.velocityCurve, 'linear', 'Changing layers from 2 to 4 on classic_neuron_2layer must switch curve to linear');

    // 1-layer curve selection coherence
    const coh1LayerCurve = enforceAutoSamplerConfigCoherence(
      { ...DEFAULT_AUTOSAMPLER_CONFIG, velocityLayers: 1, velocityCurve: 'linear' },
      { changedField: 'velocityCurve', newVelocityCurve: 'high_precision' }
    );
    assert.equal(coh1LayerCurve.config.velocityLayers, 3, 'Selecting multi-layer curve while at 1 layer must auto-bump layers');

    // Octave boundary clamping
    assert.equal(getMaxOctavesForStartOctave(6), 3, 'Start octave C6 (MIDI 84) allows at most 3 octaves (<= MIDI 127)');
    const cohOct = enforceAutoSamplerConfigCoherence(
      { ...DEFAULT_AUTOSAMPLER_CONFIG, startOctave: 2, octaveCount: 6 },
      { changedField: 'startOctave', newStartOctave: 6 }
    );
    assert.equal(cohOct.config.octaveCount, 3, 'Switching startOctave to C6 must clamp octaveCount to 3');

    // Manual velocity validation (duplicates + out-of-range 0..127)
    const badDup = validateManualVelocities([60, 60, 120]);
    assert.equal(badDup.valid, false, 'Duplicate manual velocities must be marked invalid');
    assert.deepEqual(badDup.duplicateIndices, [0, 1]);

    const badZero = validateManualVelocities([0, 130]);
    assert.equal(badZero.valid, false, 'Velocity 0 (NoteOff) and >127 must be marked invalid');
    assert.equal(badZero.outOfRangeIndices.length, 2);

    // Mode-specific schedule behavior:
    // 1) live_midi_capture must NOT pre-generate a schedule grid (unknown notes until user plays)
    const liveSchedule = buildScheduleFromConfig({
      ...DEFAULT_AUTOSAMPLER_CONFIG,
      mode: 'live_midi_capture',
    });
    assert.equal(liveSchedule.length, 0, 'live_midi_capture must return an empty pre-recording schedule');

    // 2) drum_map must auto-default to factory TR-808/909 drum map when customDrumMap is null
    const drumSchedule = buildScheduleFromConfig({
      ...DEFAULT_AUTOSAMPLER_CONFIG,
      mode: 'drum_map',
      drumMap: null,
      velocityLayers: 2,
    });
    assert.ok(drumSchedule.length > 0, 'drum_map must generate schedule cells from default factory drum map');
    assert.ok(drumSchedule.some((ev) => ((ev as { drumHitName?: string }).drumHitName ?? '').toLowerCase().includes('kick') || ev.midiNote === 36), 'drum_map schedule must include drum hit names');

    // 3) Verify updated workflow mode names & 3-mode denoise in AudioRecorderModal
    assert.ok(
      recModalSrc.includes('Captura MIDI en Tiempo Real') &&
        recModalSrc.includes('Muestreo de Batería / Percusión'),
      'AudioRecorderModal must use the updated Spanish workflow literals'
    );
    assert.ok(
      recModalSrc.includes('btn-rec-algo-denoise') &&
        recModalSrc.includes('btn-rec-dsp-denoise') &&
        recModalSrc.includes('btn-rec-ai-enhance'),
      'AudioRecorderModal must expose all 3 Denoise modes (Algorítmico, Huella de Ruido, IA)'
    );

    console.log('  ✓ Test 8 passed: Spec documentation, coherence enforcement, manual velocity validation & AudioRecorderModal native integration');
  }
}

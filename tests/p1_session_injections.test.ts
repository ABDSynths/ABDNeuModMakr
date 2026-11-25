// P1.1 (C4, C5) Atomic Session Instrument Replacement & Preset Propagation Suite
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePcm16Wav } from '../src/core/dsp/WavDecoder.ts';
import {
  buildArticulationFromParsedPreset,
  buildExtendedMetadataFromParsedPreset,
  buildUniversalImportBankPayload,
  type ParsedSamplerPresetWithIntrospection,
} from '../src/core/import/presetPropagation.ts';
import { WebAudioPipeline } from '../src/core/WebAudioPipeline.ts';
import type { ExtendedRegion, Zone } from '../src/core/types.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makeWav(): ArrayBuffer {
  const pcm = new Float32Array(4410);
  for (let i = 0; i < pcm.length; i++) pcm[i] = Math.sin((2 * Math.PI * 261.63 * i) / 44100) * 0.25;
  return encodePcm16Wav(pcm, 44100);
}

function makeRegion(id: string, sampleName: string): ExtendedRegion {
  return {
    id, sampleName, lowKey: 0, highKey: 127, rootKey: 60, lowVel: 1, highVel: 127,
    detune: 0, volume: 0, pan: 0, pitchKeytrack: 100, trigger: 'attack',
    keyFadeIn: 0, keyFadeOut: 0, velFadeIn: 0, velFadeOut: 0, fadeCurve: 'equal-power',
    loopMode: 'no_loop', loopStart: 0, loopEnd: 1000, loopCrossfadeMs: 0,
  };
}

async function runCheck1AtomicReplaceAndSync(): Promise<void> {
  const core = new WebAudioPipeline();
  await core.init();
  const s0 = await core.newSession('P1Base');
  const origZoneId = s0.zones[0].id;
  const cachedBefore = core.inspectZoneSpectrum(origZoneId);
  const events: string[] = [];
  core.on((e) => events.push(e.type));

  const wavA = makeWav();
  const classicZone: Zone = { ...s0.zones[0], id: origZoneId, sampleLow: 'slice_a.wav', rootKey: 48 };
  const s1 = core.replaceSessionInstrument({
    historyLabel: 'AutoSlicer Classic',
    zones: [classicZone],
    audioBuffers: [{ name: 'slice_a.wav', buffer: wavA }],
  });
  assert.equal(s1.dirty && events.includes('session-changed'), true);
  assert.equal(s1.extendedRegions?.length, 1);
  assert.ok(core.getSampleBuffer('slice_a.wav') !== undefined, 'audioBuffer pruned prematurely');
  assert.notEqual(core.inspectZoneSpectrum(origZoneId), cachedBefore, 'spectralCache not cleared');

  const s2 = core.replaceSessionInstrument({
    historyLabel: 'AutoSlicer Extended',
    extendedRegions: [makeRegion('reg_chopped_99', 'ext_pad.wav')],
    audioBuffers: new Map([['ext_pad.wav', makeWav()]]),
  });
  assert.equal(s2.zones.length >= 1 && s2.zones[0].sampleLow === 'ext_pad.wav', true);
  assert.notEqual(s2.zones[0].id, 'reg_chopped_99', 'Classic zone id must differ from ExtendedRegion id');
  assert.equal(core.undo()?.zones[0].sampleLow, 'slice_a.wav');
  assert.equal(core.redo()?.zones[0].sampleLow, 'ext_pad.wav');
  assert.throws(
    () => core.replaceSessionInstrument({ historyLabel: 'Bad', zones: [], extendedRegions: [] }),
    /empty zones and regions/i
  );
  core.dispose();
  console.log('  [OK] P1.1.1 replaceSessionInstrument syncs classic<->extended, keeps buffers & undo/redo');
}

async function runCheck2UniversalPropagationAndRoundTrip(): Promise<void> {
  const core = new WebAudioPipeline();
  await core.init();
  await core.newSession('ImportTarget');

  const wav = makeWav();
  const preset: ParsedSamplerPresetWithIntrospection = {
    format: 'sfz', formatLabel: 'SFZ', presetName: 'Lush Brass Section', modelName: 'LushBrass',
    detectedCategory: 'Brass', suggestedParameterSet: 3, regions: [], audioBuffers: new Map([['brass.wav', wav]]),
    envelope: { delay: 0.01, attack: 0.08, hold: 0.02, decay: 0.4, sustain: 0.72, release: 0.65 },
    filter: {
      type: 'brf', poles: 4, cutoffHz: 1850, resonanceDb: 6, envToFilterCents: 1200,
      filterEnv: { delaySec: 0, attackSec: 0.04, holdSec: 0, decaySec: 0.3, sustainLevel: 0.4, releaseSec: 0.5 },
    },
    pitchEnv: { enabled: true, depthCents: 700, env: { delaySec: 0, attackSec: 0.02, holdSec: 0, decaySec: 0.15, sustainLevel: 0, releaseSec: 0.2 } },
    polyphony: 12, pitchBendUpSt: 5, pitchBendDownSt: 12,
    author: 'ABDSynths QA', description: 'Rich multisampled brass patch',
    sfzIntrospection: {
      includedFiles: ['inc/eq.sfzh'], missingIncludes: [], unknownOpcodes: [], inlineSampleCount: 0,
      keyswitches: [{ note: 24, label: 'Staccato' }],
      swRange: { lokey: 24, hikey: 25, last: 24 },
      ccMacros: [{ cc: 1, label: 'Dynamics', initialValue: 64 }],
    },
  };

  const payload = buildUniversalImportBankPayload(preset, {
    classicZones: [{ id: 'z_01', lowKey: 0, rootKey: 60, highKey: 127, sampleLow: 'brass.wav', sampleHigh: null, velSplit: 64, detune: 0, volume: 0, pan: 0 }],
    extendedRegions: [makeRegion('reg_01', 'brass.wav')],
    suggestedWorkingMode: 'extended',
    audioBuffers: preset.audioBuffers,
  });
  const session = core.replaceSessionInstrument({
    historyLabel: 'Universal Import Brass',
    zones: payload.classicZones,
    extendedRegions: payload.extendedRegions,
    audioBuffers: payload.audioBuffers,
    sessionName: payload.presetName,
    modelName: payload.modelName,
    expandedName: payload.presetName,
    articulation: buildArticulationFromParsedPreset(payload),
    extendedMetadata: buildExtendedMetadataFromParsedPreset(payload),
    sfzIntrospection: payload.sfzIntrospection ?? null,
  });

  assert.equal(session.articulation?.ampEnvEnabled, true);
  assert.equal(session.articulation?.ampEnv.attackSec, 0.08);
  assert.equal(session.articulation?.filter.type, 'brf');
  assert.equal(session.articulation?.filter.poles, 4);
  assert.equal(session.articulation?.filter.filterEnv?.decaySec, 0.3);
  assert.equal(session.articulation?.pitchEnv?.depthCents, 700);
  assert.equal(session.articulation?.polyphony, 12);
  assert.equal(session.articulation?.pitchBendUpSt, 5);
  assert.equal(session.articulation?.pitchBendDownSt, 12);
  assert.equal(session.processConfig.extendedMetadata?.author, 'ABDSynths QA');
  assert.equal(session.processConfig.extendedMetadata?.description, 'Rich multisampled brass patch');
  assert.equal(session.sfzIntrospection?.keyswitches[0]?.note, 24);

  const exportedJson = core.exportSessionJson();
  const core2 = new WebAudioPipeline();
  await core2.init();
  const reloaded = await core2.loadSessionFromJson(exportedJson);
  assert.equal(reloaded.articulation?.filter.poles, 4);
  assert.equal(reloaded.articulation?.filter.filterEnv?.decaySec, 0.3);
  assert.equal(reloaded.articulation?.pitchEnv?.depthCents, 700);
  assert.equal(reloaded.sfzIntrospection?.ccMacros[0]?.cc, 1);

  core.replaceSessionInstrument({ historyLabel: 'Clear SFZ', zones: session.zones, sfzIntrospection: null });
  assert.equal(core.getSession()?.sfzIntrospection, undefined);
  assert.equal(core.undo()?.sfzIntrospection?.keyswitches[0]?.label, 'Staccato');
  core.dispose();
  core2.dispose();
  console.log('  [OK] P1.1.2 envelope/filter/pitchEnv/polyphony/pitchBend/author/desc/sfzIntrospection propagate & round-trip');
}

async function runCheck3SfzDirectIntrospectionAndStatic(): Promise<void> {
  const core = new WebAudioPipeline();
  await core.init();
  const sfz = ['<control> label_cc74=Cutoff set_cc74=90', '<global> sw_lokey=24 sw_hikey=25 sw_last=24', '<region> sample=brass.wav lokey=48 hikey=72 pitch_keycenter=60 sw_last=24 sw_label=Legato'].join('\n');
  const imported = await core.importSfzText(sfz, 'lead.sfz', [{ name: 'brass.wav', buffer: makeWav() }]);
  assert.equal(imported.sfzIntrospection?.ccMacros[0]?.cc, 74);
  assert.equal(imported.sfzIntrospection?.ccMacros[0]?.initialValue, 90);
  assert.equal(imported.sfzIntrospection?.keyswitches[0]?.note, 24);
  core.dispose();

  const modalWiringSrc = ['src/app/bootstrap/wireModalsMedia.ts', 'src/app/bootstrap/wireModalsImport.ts', 'src/app/bootstrap/wireMusicianWizard.ts']
    .map((rel) => readFileSync(path.join(REPO_ROOT, rel), 'utf8'))
    .join('\n');
  assert.equal((modalWiringSrc.match(/ctx\.core\.replaceSessionInstrument\(/g) ?? []).length, 5);
  assert.equal(/(ctx\.|self\.)selectedZoneId\s*=\s*regions\[0\]\?\.id/.test(modalWiringSrc), false);
  const modalSrc = [
    readFileSync(path.join(REPO_ROOT, 'src/ui/UniversalImportModal.ts'), 'utf8'),
    readFileSync(path.join(REPO_ROOT, 'src/ui/import/universal/proceed.ts'), 'utf8'),
  ].join('\n');
  assert.ok(modalSrc.includes('buildUniversalImportBankPayload('));
  for (const rel of ['src/core/import/presetPropagation.ts', 'src/core/pipeline/instrumentReplaceOps.ts', 'src/core/sessionHistory.ts', 'src/ui/musicianWizard/wizardModalCore.ts', 'tests/p1_session_injections.test.ts', 'tests/run_all.ts']) {
    const lines = readFileSync(path.join(REPO_ROOT, rel), 'utf8').split(/\r?\n/).length;
    assert.ok(lines < 200, `${rel} exceeded 200 lines (${lines})`);
  }
  console.log('  [OK] P1.1.3+4 importSfzText sfzIntrospection, 5 main.ts sites migrated & line limits < 200');
}

async function main(): Promise<void> {
  console.log('=== P1.1 Atomic Session Replacement & Preset Propagation Suite ===');
  await runCheck1AtomicReplaceAndSync();
  await runCheck2UniversalPropagationAndRoundTrip();
  await runCheck3SfzDirectIntrospectionAndStatic();
  console.log('=== ALL P1.1 SESSION INJECTION CHECKS PASSED ===');
}

await main();

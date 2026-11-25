import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { WebAudioPipeline } from '../src/core/WebAudioPipeline.ts';
import type { CoreService } from '../src/core/CoreService.ts';
import { copilotUndoStack } from '../src/core/ai/copilot/copilotUndoStack.ts';
import { createNeuronToolsCatalog } from '../src/core/ai/copilot/neuronToolsCatalog.ts';
import { buildSessionContext } from '../src/core/ai/copilot/sessionContextBuilder.ts';
import { resolveActiveModalFromDocument, type ActiveCopilotModalName } from '../src/core/ai/copilot/activeModalResolver.ts';

const ROOT = path.resolve(import.meta.dirname, '..');

function makeMockRoot(classes: string[], extra = new Set<string>()): { querySelector(s: string): unknown } {
  const clsSet = new Set(classes);
  return {
    querySelector(selectors: string): unknown {
      for (const branch of selectors.split(',').map((b) => b.trim())) {
        if (branch.includes(' ')) {
          const parts = branch.split(/\s+/);
          const parentOk = parts[0].split('.').filter(Boolean).every((t) =>
            t.startsWith('not(') ? true : clsSet.has(t.replace(/:.*/, ''))
          );
          const notHidden = !parts[0].includes(':not(.is-hidden)') || !clsSet.has('is-hidden');
          if (parentOk && notHidden && extra.has(parts.slice(1).join(' '))) return { ok: true };
          continue;
        }
        const notMatch = branch.match(/:not\(\.([^)]+)\)/g) ?? [];
        const excluded = notMatch.some((m) => clsSet.has(m.slice(6, -1)));
        if (excluded) continue;
        const reqClasses = branch.replace(/:not\([^)]+\)/g, '').split('.').filter(Boolean);
        if (reqClasses.length > 0 && reqClasses.every((c) => clsSet.has(c))) return { ok: true };
      }
      return null;
    },
  };
}

async function main(): Promise<void> {
  console.log('=== P1.4 Copilot Catalog & Context Repair Suite ===');

  // 1. Active modal resolution from document root (ignoring hidden modals & #modals-container)
  const cases: Array<[string[], ActiveCopilotModalName]> = [
    [['nmm-modal-backdrop', 'nmm-loop-backdrop'], 'loop-editor'],
    [['nmm-modal-backdrop', 'nmm-chopper-backdrop'], 'audio-chopper'],
    [['nmm-modal-backdrop', 'nmm-recorder-backdrop'], 'audio-recorder'],
    [['nmm-modal-backdrop', 'nmm-batch-backdrop', 'nmm-wizard-backdrop'], 'musician-wizard'],
    [['nmm-modal-backdrop', 'nmm-batch-backdrop'], 'batch-processor'],
    [['nmm-modal-backdrop', 'model-config-backdrop'], 'model-config'],
    [['nmm-modal-backdrop', 'settings-modal-backdrop'], 'settings'],
    [['nmm-modal-backdrop', 'settings-modal-backdrop', 'is-hidden'], 'none'],
  ];
  for (const [cls, expected] of cases) {
    assert.equal(resolveActiveModalFromDocument(makeMockRoot(cls)), expected);
  }
  assert.equal(resolveActiveModalFromDocument(null), 'none');
  console.log('  [OK] P1.4.1 resolveActiveModalFromDocument disambiguates all modals & hidden state');

  // 2. setModelConfig & setAiStageMode routed via CoreService + clamping + sync + undo
  const pipeline = new WebAudioPipeline();
  await pipeline.init();
  await pipeline.newSession('InitCopilot');
  await pipeline.updateZone(pipeline.getSession()!.zones[0].id, { sampleLow: 'low.wav' });
  copilotUndoStack.clear();
  copilotUndoStack.setRestoreHandler(async (json) => { await pipeline.loadSessionFromJson(json); return true; });

  let activeZoneId: string | null = pipeline.getSession()!.zones[0].id;
  let refreshCount = 0;
  const tools = createNeuronToolsCatalog(pipeline, {
    refreshUI: () => { refreshCount++; },
    getActiveZoneId: () => activeZoneId,
    selectZone: (id) => { activeZoneId = id; },
  });
  const byName = (name: string) => tools.find((t) => t.name === name)!;

  const cfgRes = await byName('setModelConfig').execute({
    modelName: 'SuperLongModelName99',
    parameterSet: 42,
    complexity: 99,
    workingMode: 'extended',
    dspAlgorithm: 'enhanced',
  });
  assert.equal(cfgRes.ok, true);
  let s = pipeline.getSession()!;
  assert.equal(s.processConfig.modelName, 'SuperLongMo');
  assert.equal(s.processConfig.parameterSet, 9);
  assert.equal(s.processConfig.complexity, 10);
  assert.equal(s.processConfig.workingMode, 'extended');
  assert.equal(s.processConfig.dspAlgorithm, 'enhanced');
  assert.ok((s.extendedRegions?.length ?? 0) >= 1, 'Extended regions synced on mode change');
  assert.equal(s.dirty, true);
  assert.ok(refreshCount >= 1);

  const aiRes = await byName('setAiStageMode').execute({
    masterWave: 'ai',
    separation: 'htdemucs',
    coverArtwork: 'cloud-ai',
  });
  assert.equal(aiRes.ok, true);
  s = pipeline.getSession()!;
  assert.equal(s.processConfig.aiConfig?.masterWave, 'ai');
  assert.equal(s.processConfig.aiConfig?.separation, 'ai');
  assert.equal(s.processConfig.aiConfig?.coverArtwork, 'cloud-ai');
  await copilotUndoStack.undoLast();
  assert.equal(pipeline.getSession()!.processConfig.aiConfig?.coverArtwork, 'procedural');
  console.log('  [OK] P1.4.2 setModelConfig & setAiStageMode validated, persisted & undoable');

  // 3. selectZone, updateActiveZone, autoLoopAllZones & auditionActiveZone('stop')
  await pipeline.addZone(60, 'high.wav');
  s = pipeline.getSession()!;
  assert.equal(s.zones.length, 2);
  const z0RootBefore = s.zones[0].rootKey;

  assert.equal((await byName('selectZone').execute({ zoneIndex: -1 })).ok, false);
  assert.equal((await byName('selectZone').execute({ zoneIndex: NaN })).ok, false);
  assert.equal((await byName('selectZone').execute({ zoneIndex: 99 })).ok, false);
  const selRes = await byName('selectZone').execute({ zoneIndex: 1 });
  assert.equal(selRes.ok, true);
  assert.equal(activeZoneId, s.zones[1].id);
  const ctxSelected = buildSessionContext(pipeline, 'loop-editor', activeZoneId, 'es');
  assert.equal(ctxSelected.stateSnapshot.activeZone?.index, 1);
  assert.equal(ctxSelected.stateSnapshot.activeModal, 'loop-editor');

  const updRes = await byName('updateActiveZone').execute({
    detuneCents: 150,
    volumeDb: -80,
    pan: 90,
    rootKey: 75,
  });
  assert.equal(updRes.ok, true);
  s = pipeline.getSession()!;
  assert.equal(s.zones[0].rootKey, z0RootBefore, 'Zone 0 untouched when Zone 1 selected');
  assert.equal(s.zones[1].detune, 99);
  assert.equal(s.zones[1].volume, -32);
  assert.equal(s.zones[1].pan, 50);
  assert.equal(s.zones[1].rootKey, 75);
  assert.ok(s.extendedRegions?.some((r) => r.rootKey === 75), 'matching extendedRegion synced');

  // Headless CoreService autoLoopAllZones fallback & UI delegate
  const headlessTools = createNeuronToolsCatalog(pipeline);
  const autoRes = await headlessTools.find((t) => t.name === 'autoLoopAllZones')!.execute({});
  assert.equal(autoRes.ok, true);
  s = pipeline.getSession()!;
  assert.ok(s.extendedRegions?.every((r) => r.loopEnd > r.loopStart), 'autoLoop sets real loop markers');
  let delegatedLoops = 0;
  const delTools = createNeuronToolsCatalog(pipeline, { autoLoopAllZones: async () => { delegatedLoops++; return 2; } });
  const delRes = await delTools.find((t) => t.name === 'autoLoopAllZones')!.execute({});
  assert.equal(delRes.ok, true);
  assert.equal(delegatedLoops, 1);

  let stopCalls = 0;
  const mockEmptyCore = {
    getSession: () => null,
    stopAudition: () => { stopCalls++; },
  } as unknown as CoreService;
  const stopHeadless = createNeuronToolsCatalog(mockEmptyCore).find((t) => t.name === 'auditionActiveZone')!;
  assert.equal((await stopHeadless.execute({ mode: 'stop' })).ok, true);
  assert.equal(stopCalls, 1, 'stop works even with zero zones');
  let cbStop = '';
  const stopCb = createNeuronToolsCatalog(mockEmptyCore, { auditionZone: (m) => { cbStop = m; } }).find((t) => t.name === 'auditionActiveZone')!;
  await stopCb.execute({ mode: 'stop' });
  assert.equal(cbStop, 'stop');
  console.log('  [OK] P1.4.3 selectZone, updateActiveZone, autoLoopAllZones & audition stop verified');

  // 4. Locale sync + main.ts wiring + line bounds
  const ctxEn = buildSessionContext(pipeline, 'none', activeZoneId, 'en');
  const ctxEs = buildSessionContext(pipeline, 'none', activeZoneId, 'es');
  assert.notEqual(ctxEn.knowledgeBase[0].title, ctxEs.knowledgeBase[0].title);
  assert.notEqual(ctxEn.systemPromptBase, ctxEs.systemPromptBase);
  const ctxLegacy = buildSessionContext(pipeline, 'es');
  assert.equal(ctxLegacy.stateSnapshot.activeModal, 'none');

  const copilotWiringRaw = fs.readFileSync(path.join(ROOT, 'src/app/bootstrap/wireCopilot.ts'), 'utf8');
  assert.ok(/resolveActiveModalName\(\)[^}]*resolveActiveModalFromDocument\(document\)/.test(copilotWiringRaw));
  assert.equal(/resolveActiveModalName\(\)[^}]*#modals-container/.test(copilotWiringRaw), false);
  assert.ok(copilotWiringRaw.includes('getNeuronKnowledgeBase(getAppLocale())'));
  assert.ok(copilotWiringRaw.includes('onAppLocaleChange('));
  assert.ok(copilotWiringRaw.includes('autoLoopAllZones: () => ctx.handleAutoLoopAllZones()'));
  assert.ok(copilotWiringRaw.includes('getActiveZoneId:'));
  assert.ok(copilotWiringRaw.includes('selectZone:'));
  assert.ok(/auditionZone:\s*\(mode\)\s*=>\s*\{\s*if\s*\(mode\s*===\s*'stop'\)/.test(copilotWiringRaw));

  for (const rel of ['src/core/ai/copilot/activeModalResolver.ts', 'src/core/ai/copilot/sessionContextBuilder.ts', 'tests/p1_copilot_repair.test.ts']) {
    const lines = fs.readFileSync(path.join(ROOT, rel), 'utf8').split(/\r?\n/).length;
    assert.ok(lines < 200, `${rel} must be < 200 lines (got ${lines})`);
  }
  console.log('  [OK] P1.4.4 KB locale sync, main.ts wiring & <200 line bounds verified');
  console.log('=== ALL P1.4 COPILOT REPAIR CHECKS PASSED ===');
}

main().catch((err) => { console.error(err); process.exit(1); });

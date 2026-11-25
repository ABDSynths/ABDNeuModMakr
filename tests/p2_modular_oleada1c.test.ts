import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BatchQueue } from '../src/core/batch/BatchQueue.ts';
import type { BatchConfig, BatchModelCandidate } from '../src/core/batch/types.ts';
import {
  basenameOf,
  findZoneIdForRegion,
  formatRegionModeBadge,
  renderExtendedRegionTableRows,
  renderGmDrumOptions,
  renderModelCommonSectionsHtml,
  renderModelMetadataPaneHtml,
  renderRegionLoopAndExceptionsHtml,
  renderZoneTableRows,
} from '../src/ui/zoneInspector/zoneTemplates.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function countLines(filePath: string): number {
  return fs.readFileSync(filePath, 'utf8').split(/\r?\n/).length;
}

console.log('=== P2.3 Oleada 1C Modularity Suite (BatchQueue + zoneTemplates) ===');

const EXPECTED_OLEADA1C_FILES = [
  'src/core/batch/BatchQueue.ts',
  'src/core/batch/queue/compileJob.ts',
  'src/core/batch/queue/exportDestination.ts',
  'src/core/batch/queue/groupedPipeline.ts',
  'src/core/batch/queue/jobIngest.ts',
  'src/core/batch/queue/sliceCandidate.ts',
  'src/core/batch/queue/stage3Denoise.ts',
  'src/core/batch/queue/stage4MasterClassify.ts',
  'src/core/batch/queue/stage4Ops.ts',
  'src/core/batch/queue/stage5Finish.ts',
  'src/core/batch/queue/stages1To2.ts',
  'src/core/batch/queue/types.ts',
  'src/core/batch/queue/zoneMapping.ts',
  'src/ui/zoneInspector/zoneTemplates.ts',
  'src/ui/zoneInspector/templates/modelCommonPlaybackAndArt.ts',
  'src/ui/zoneInspector/templates/modelCommonSections.ts',
  'src/ui/zoneInspector/templates/modelMasterAndCapsule.ts',
  'src/ui/zoneInspector/templates/modelMetadataPane.ts',
  'src/ui/zoneInspector/templates/regionLoopAndExceptions.ts',
  'src/ui/zoneInspector/templates/regionLoopCanvasHtml.ts',
  'src/ui/zoneInspector/templates/regionOverridesHtml.ts',
  'src/ui/zoneInspector/templates/tableClassicRows.ts',
  'src/ui/zoneInspector/templates/tableExtendedRows.ts',
  'src/ui/zoneInspector/templates/tableHelpers.ts',
  'src/ui/zoneInspector/templates/types.ts',
];

const anyRegex = /(:\s*any\b|\bas\s+any\b|<\s*any\b|,\s*any\b|\bany\[\])/;
const glyphRegex = /[\u2600-\u27BF\uFE0F]|[\uD83C-\uDBFF][\uDC00-\uDFFF]/;
const paramPropRegex = /constructor\s*\([^)]*\b(public|private|protected|readonly)\s+\w+/;

for (const rel of EXPECTED_OLEADA1C_FILES) {
  const full = path.join(ROOT, rel);
  assert.ok(fs.existsSync(full), `Missing modular Oleada 1C file: ${rel}`);
  const lines = countLines(full);
  assert.ok(lines < 200, `${rel} exceeds 200 lines (${lines})`);

  const raw = fs.readFileSync(full, 'utf8');
  const code = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  assert.equal(anyRegex.test(code), false, `Explicit any found in ${rel}`);
  assert.equal(paramPropRegex.test(code), false, `TS param property found in ${rel}`);
  assert.equal(/\b(localStorage|sessionStorage)\.(getItem|setItem|removeItem|clear)\b/.test(code), false, `Direct storage access in ${rel}`);
  assert.equal(/\bwindow\.(prompt|alert|confirm)\s*\(/.test(code), false, `Blocking window dialog in ${rel}`);
  assert.equal(glyphRegex.test(raw), false, `Emoji/glyph found in ${rel}`);
}
console.log(`  [OK] 1. ${EXPECTED_OLEADA1C_FILES.length} BatchQueue & zoneTemplates modules verified (< 200 lines, strict hygiene)`);

async function runHeadlessChecks(): Promise<void> {
  const q = new BatchQueue();
  assert.equal(q.getProgressState().status, 'idle');
  assert.equal(q.getJobs().length, 0);

  const emptyConfig: BatchConfig = {
    targetFormat: 'dual',
    destination: 'zip-master',
    complexityStrategy: 'auto',
    dspAlgorithm: 'legacy',
    autoAcousticClassification: false,
  };
  const emptySummary = await q.start(emptyConfig);
  assert.equal(emptySummary.total, 0);

  const dummyJob: BatchModelCandidate = {
    id: 'job-1',
    name: 'TestPad',
    slug: 'testpad',
    sourceType: 'folder-pack',
    sourceOrigin: 'HeadlessFixture',
    zoneCount: 0,
    detectedCategory: 'Synth',
    suggestedParameterSet: 0,
    suggestedComplexity: 3,
    status: 'pending',
    progressPct: 0,
    files: [],
  };
  q.setJobs([dummyJob]);
  assert.equal(q.getJobs().length, 1);
  q.clear();
  assert.equal(q.getJobs().length, 0);

  const templateExports = [
    basenameOf,
    formatRegionModeBadge,
    findZoneIdForRegion,
    renderZoneTableRows,
    renderExtendedRegionTableRows,
    renderGmDrumOptions,
    renderRegionLoopAndExceptionsHtml,
    renderModelCommonSectionsHtml,
    renderModelMetadataPaneHtml,
  ];
  for (const fn of templateExports) {
    assert.equal(typeof fn, 'function');
  }
  assert.equal(basenameOf('/bank/sub/Piano_C4.wav'), 'Piano_C4.wav');
  const escapedMeta = renderModelMetadataPaneHtml({ author: '<script>xss</script>' });
  assert.equal(escapedMeta.includes('<script>'), false);
  assert.ok(escapedMeta.includes('EXTENDED MODEL METADATA'));
  console.log('  [OK] 2. BatchQueue lifecycle & zoneTemplates barrel API verified headlessly');
  console.log('=== ALL P2.3 OLEADA 1C MODULAR CHECKS PASSED ===');
}

await runHeadlessChecks();

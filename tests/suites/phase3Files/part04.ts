// ── Phase 3 suite / part04 — exportación `.zip` y re-importación del modelo ──

import { parseZipArchive } from '@abdsynths/shared/formats/neuron';
import { WebAudioPipeline } from '../../../src/core/WebAudioPipeline.ts';
import { assert } from './kit.ts';

export async function runPart04(core: WebAudioPipeline): Promise<WebAudioPipeline> {
  // 5. Test Full Model Generation -> ZIP Package Export -> `.zip` Model Import Round-Trip
  console.log('5. Testing Dual-Target `.zip` export & `importModelFiles` round-trip...');
  await core.startProcess({
    modelName: 'ZipRoundTrip',
    modelNumber: 77,
    parameterSet: 1,
    complexity: 6,
    targetFormat: 'dual',
  });

  const modelZip = core.buildModelZipBytes(77);
  const zipEntries = parseZipArchive(modelZip);
  const entryPaths = zipEntries.map((e) => e.path);
  console.log(`   -> Generated ZIP (${modelZip.byteLength} bytes) with entries: ${entryPaths.join(', ')}`);

  assert(entryPaths.includes('Models/077.model/MName'), 'Missing Models/077.model/MName');
  assert(entryPaths.includes('Models/077.model/map.script'), 'Missing Models/077.model/map.script');
  assert(entryPaths.includes('Models/077.model/000001.scape'), 'Missing Models/077.model/000001.scape');
  assert(entryPaths.includes('Models/077.model/000001.sphere'), 'Missing Models/077.model/000001.sphere');
  assert(entryPaths.includes('Sounds/077.sound/sound.script'), 'Missing Sounds/077.sound/sound.script');
  assert(entryPaths.includes('Sounds/077.sound/sound.stickrec'), 'Missing Sounds/077.sound/sound.stickrec');
  assert(
    entryPaths.some((p) => p.startsWith('Modern/077_') && (p.endsWith('.nmmodel') || p.endsWith('.neuronikmodel'))),
    'Missing Modern/*.nmmodel'
  );

  // Import the ZIP back into a fresh pipeline instance
  const core2 = new WebAudioPipeline();
  await core2.init();
  const importedModel = await core2.importModelFiles([
    {
      name: 'NeuronModel_077_ZipRoundTrip.zip',
      buffer: modelZip.buffer.slice(
        modelZip.byteOffset,
        modelZip.byteOffset + modelZip.byteLength
      ) as ArrayBuffer,
    },
  ]);

  assert(importedModel.slot === 77, `Expected imported slot 77, got ${importedModel.slot}`);
  assert(importedModel.name === 'ZipRoundTrip', `Expected imported name 'ZipRoundTrip', got '${importedModel.name}'`);
  assert(importedModel.zoneCount === 1, `Expected 1 imported zone, got ${importedModel.zoneCount}`);
  assert(core2.getZones()[0].rootKey === 64, `Expected imported zone rootKey=64, got ${core2.getZones()[0].rootKey}`);
  console.log('   -> `.zip` Dual-Target export & re-import round-trip verified.');

  return core2;
}

// ── Phase 3 suite / part05 — modelo real de NeuronDB si está en disco ──

import * as fs from 'node:fs';
import * as path from 'node:path';
import type { WebAudioPipeline } from '../../../src/core/WebAudioPipeline.ts';
import { assert } from './kit.ts';

export async function runPart05(core2: WebAudioPipeline): Promise<void> {
  // 6. Test importing real NeuronDB `511.model` directory files if available on disk
  const realModelDir = 'C:/Users/ajaba/Downloads/neuron/Hartmann Music/NeuronVS/NeuronDB/Models/511.model';
  if (fs.existsSync(realModelDir)) {
    console.log(`6. Testing real NeuronDB model import from ${realModelDir}...`);
    const filenames = ['MName', 'map.script', '000001.scape', '000001.sphere'];
    const realFiles: { name: string; buffer: ArrayBuffer }[] = [];
    for (const fn of filenames) {
      const fullPath = path.join(realModelDir, fn);
      if (fs.existsSync(fullPath)) {
        const buf = fs.readFileSync(fullPath);
        realFiles.push({
          name: `Models/511.model/${fn}`,
          buffer: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
        });
      }
    }

    const imported511 = await core2.importModelFiles(realFiles);
    console.log(
      `   -> Imported real #${imported511.slot} "${imported511.name}": ${imported511.zoneCount} zone(s), f0=${imported511.zonesAnalysis?.[0]?.detectedF0Hz} Hz`
    );
    assert(imported511.slot === 511, `Expected slot 511, got ${imported511.slot}`);
    assert(imported511.name === 'sinew', `Expected name 'sinew', got '${imported511.name}'`);
    assert(imported511.zoneCount === 1, `Expected 1 zone, got ${imported511.zoneCount}`);
  }
}

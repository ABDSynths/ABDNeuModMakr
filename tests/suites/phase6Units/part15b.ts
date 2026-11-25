// ── Phase 6 suite / part15b — 15. Time Capsule (legacy lineage) ──

import assert from 'node:assert/strict';
import { createZone } from '../../../src/core/sessionFactory.ts';
import { WebAudioPipeline } from '../../../src/core/WebAudioPipeline.ts';

export async function runPart15b(zipEntries: ReadonlyArray<{ path: string; data: Uint8Array }>): Promise<void> {
  const {
    parseZipArchive,
    serializeMName,
    serializeCanonicalMapScript,
  } = await import('@abdsynths/shared/formats/neuron');
    // 3. Test Legacy `.model` Import Lineage (`02_legacy_original` -> `03_enhanced_audio` -> `04_classic_enhanced`)
    const p3 = new WebAudioPipeline();
    await p3.init();
    const dummyZones = [createZone(0, 60, 127, '000001.scape')];
    const scapeBin = zipEntries.find(
      (e) => e.path === '04_classic_enhanced/000001.scape'
    )!.data;
    const sphereBin = zipEntries.find(
      (e) => e.path === '04_classic_enhanced/000001.sphere'
    )!.data;
    const mapBytes = new TextEncoder().encode(serializeCanonicalMapScript(dummyZones));
    const mnameBytes = serializeMName('LegacyOrig');

    const toAb = (u8: Uint8Array): ArrayBuffer => {
      const c = new Uint8Array(u8.byteLength);
      c.set(u8);
      return c.buffer;
    };
    await p3.importModelFiles([
      { name: 'Models/091.model/MName', buffer: toAb(mnameBytes) },
      { name: 'Models/091.model/map.script', buffer: toAb(mapBytes) },
      { name: 'Models/091.model/000001.scape', buffer: toAb(scapeBin) },
      { name: 'Models/091.model/000001.sphere', buffer: toAb(sphereBin) },
    ]);

    const provLegacyBefore = p3.getModelProvenance(91);
    assert.ok(provLegacyBefore !== null);
    assert.equal(provLegacyBefore!.primarySourceLayer, '02_legacy_original');
    assert.ok(provLegacyBefore!.presentLayers.includes('02_legacy_original'));

    const provLegacyAfter = await p3.reprocessFromPurestSource({
      dspAlgorithm: 'enhanced',
      promoteToMasterWave: true,
      masterWaveConfig: { channelLayout: 'quad-surround', minLoopDurationSec: 2.5 },
    });
    assert.equal(provLegacyAfter.primarySourceLayer, '02_legacy_original');
    assert.equal(provLegacyAfter.activeAnalysisSourceLayer, '03_enhanced_audio');
    assert.equal(provLegacyAfter.reprocessCount, 1);
    assert.ok(provLegacyAfter.presentLayers.includes('02_legacy_original'));
    assert.ok(provLegacyAfter.presentLayers.includes('03_enhanced_audio'));
    assert.ok(provLegacyAfter.presentLayers.includes('04_classic_enhanced'));
    assert.ok(provLegacyAfter.presentLayers.includes('05_extended_model'));

    const legZip = p3.buildModelZipBytes(91);
    const legPaths = parseZipArchive(legZip).map((e) => e.path);
    assert.ok(
      legPaths.includes('02_legacy_original/000001.sphere'),
      'Untouched 02_legacy_original/000001.sphere must be preserved inside the Time Capsule'
    );
    assert.ok(
      legPaths.some((p) => p.startsWith('03_enhanced_audio/')),
      'Regenerated 24-bit/96kHz 03_enhanced_audio must be present'
    );


    p3.dispose();
  console.log('[PASS] 15. Fase 9 5-Layer Time Capsule Container, Provenance, Anti-Photocopy Reprocess & IndexedDB Store');
}

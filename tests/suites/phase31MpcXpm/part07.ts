// ── Phase 31 suite / part07 — entry points de @abdsynths/shared/formats/sampler ──

import assert from 'node:assert/strict';
import type { ExportedXpn } from './part06.ts';
import { test } from './kit.ts';

export async function runPart07(exportedXpn: ExportedXpn): Promise<void> {
  await test('Fase 33.3 — shared sampler entry points parse/export and re-import SF2', async () => {
    const {
      parseUniversalSamplerInstrument,
      exportUniversalSamplerInstrument,
      universalInstrumentToNativeImportResult,
    } = await import('@abdsynths/shared/formats/sampler');

    const parsedUni = await parseUniversalSamplerInstrument(
      exportedXpn.filename,
      exportedXpn.data.buffer.slice(
        exportedXpn.data.byteOffset,
        exportedXpn.data.byteOffset + exportedXpn.data.byteLength
      ) as ArrayBuffer
    );
    assert.equal(parsedUni.name, 'SynthBell');
    assert.equal(parsedUni.regions.length, 1);
    assert.ok(parsedUni.audioPool && parsedUni.audioPool.size === 1);

    const sf2Export = await exportUniversalSamplerInstrument(parsedUni, {
      format: 'sf2',
      resolution: 'pcm16',
      sampleRate: 'original',
      normalization: 'none',
      layout: 'monolithic',
      bankName: 'SynthBell',
    });
    assert.equal(sf2Export.filename, 'SynthBell.sf2');

    // Re-import SF2 directly into UniversalSamplerInstrument
    const sf2Uni = await parseUniversalSamplerInstrument(
      sf2Export.filename,
      sf2Export.data.buffer.slice(
        sf2Export.data.byteOffset,
        sf2Export.data.byteOffset + sf2Export.data.byteLength
      ) as ArrayBuffer
    );
    assert.equal(sf2Uni.regions.length, 1);
    assert.equal(sf2Uni.regions[0].rootKey, 60);
    const nativeRes = universalInstrumentToNativeImportResult(sf2Uni, 'sf2');
    assert.equal(nativeRes.classicZones.length > 0, true);
  });
}

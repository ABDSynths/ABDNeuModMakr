// ── Phase 31 suite / part06 — exportador MPC, ZIP perezoso y fidelidad ──

import assert from 'node:assert/strict';
import { exportRawSamplerLibrary } from '../../../src/core/export/RawSamplerExporter.ts';
import { extractZipEntry, indexZipArchive } from '../../../src/formats/ZipArchive.ts';
import {
  applyNormalizedDictionaryParams,
  evaluateFormatFidelity,
  extractNormalizedDictionaryParams,
  sessionToUniversalSamplerInstrument,
} from '../../../src/core/sampler/UniversalSamplerModel.ts';
import { parseUniversalSampler } from '../../../src/core/import/rawSamplerParsers.ts';
import { makeBellWav, makeMockSession } from './fixtures.ts';
import { test } from './kit.ts';

export interface ExportedXpn {
  readonly filename: string;
  readonly data: Uint8Array;
}

export async function runPart06(): Promise<ExportedXpn> {
  const wavBuf = makeBellWav();
  const mockSession = makeMockSession();
  let exportedXpn: ExportedXpn = { filename: '', data: new Uint8Array() };

  await test('Lazy ZIP indexer (indexZipArchive + extractZipEntry) and RawSamplerExporter mpc_xpm / mpc_xpn', async () => {
    exportedXpn = await exportRawSamplerLibrary(
      mockSession,
      {
        format: 'mpc_xpn',
        resolution: 'original',
        sampleRate: 'original',
        normalization: 'none',
        layout: 'folder_samples',
        bankName: 'SynthBell',
        author: 'ABD',
        license: 'CC0',
      },
      (name) => (name === 'Bell_C3.wav' ? wavBuf : undefined)
    );

    assert.equal(exportedXpn.filename, 'SynthBell.xpn');
    const idx = indexZipArchive(exportedXpn.data);
    assert.equal(idx.length, 3); // Expansion.xml + SynthBell.xpm + Bell_C3.wav
    const expEntry = idx.find((e) => e.path === 'Expansion.xml');
    assert.ok(expEntry);
    const expText = new TextDecoder().decode(extractZipEntry(exportedXpn.data, expEntry));
    assert.ok(expText.includes('<title>SynthBell</title>'));

    // Round-trip re-import via parseUniversalSampler
    const reimported = await parseUniversalSampler(
      exportedXpn.filename,
      exportedXpn.data.buffer.slice(exportedXpn.data.byteOffset, exportedXpn.data.byteOffset + exportedXpn.data.byteLength) as ArrayBuffer
    );
    assert.equal(reimported.format, 'xpm');
    assert.equal(reimported.presetName, 'SynthBell');
    assert.equal(reimported.regions.length, 1);
    assert.equal(reimported.regions[0].rootKey, 60);
    assert.equal(reimported.regions[0].loopMode, 'loop_continuous');

    // Fase 33.1 UniversalSamplerInstrument round-trip & FormatCapabilities fidelity check
    const uni = sessionToUniversalSamplerInstrument(mockSession);
    assert.equal(uni.regions[0].loops?.length, 1);
    assert.equal(uni.regions[0].loops?.[0].startFrame, 32);
    assert.equal(uni.groups[0].muteGroup, 2);

    const normParams = extractNormalizedDictionaryParams(uni);
    assert.ok(normParams.filterCutoffHz >= 0 && normParams.filterCutoffHz <= 1);
    const updatedUni = applyNormalizedDictionaryParams(uni, { ...normParams, pitchBendUpSt: 0.5 });
    assert.equal(updatedUni.articulation.pitchBendUpSt, 12);

    // Check FormatCapabilities fidelity warnings when ping-pong loop is exported to MPC
    uni.regions[0].loopMode = 'ping_pong';
    const notices = evaluateFormatFidelity(uni, 'mpc_xpm');
    assert.ok(notices.some((n) => n.feature === 'ping_pong_loop'));
  });

  return exportedXpn;
}

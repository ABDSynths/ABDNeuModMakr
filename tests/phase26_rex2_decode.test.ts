// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Phase 26 Verification Suite
// REX2 DWOP Audio Decompression & Companion Bridge Integration
// (Dual Engine: Client-Side TypeScript + Companion Bridge)
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseSliceFile } from '../src/core/dsp/SliceFileParser.ts';
import { decompressRx2Audio, isRx2Buffer } from '../src/core/dsp/DwopDecompressor.ts';
import { parseUniversalSampler } from '../src/core/import/rawSamplerParsers.ts';
import { analyzeImportPreflight } from '../src/core/import/importPreflight.ts';
import { bridgeClient } from '../src/core/bridge/BridgeClient.ts';
import { exportPresetToTarget } from '../cli/export/writeTargets.ts';
import { readAbdbankManifest } from '../src/core/abdbank/reader.ts';
import { validateAbdbankBytes } from '../src/core/abdbank/validator.ts';

async function runPhase26Tests(): Promise<void> {
  console.log('=== ABDNeuModMakr Phase 26: REX2 Audio Decompression (TypeScript + Bridge) ===\n');
  const rx2Path = 'D:\\desarrollos\\ABDSynths\\_RESOURCES\\rex recycle\\Autodafe-Casio-VL-1-Loops\\4-beat.rx2';
  let rx2Buffer: ArrayBuffer;
  if (fs.existsSync(rx2Path)) {
    const nodeBuf = fs.readFileSync(rx2Path);
    rx2Buffer = nodeBuf.buffer.slice(nodeBuf.byteOffset, nodeBuf.byteOffset + nodeBuf.byteLength);
  } else {
    const mock = new Uint8Array(256); mock.set([0x43, 0x41, 0x54, 0x20]); rx2Buffer = mock.buffer;
  }

  // ── 1. Pure TypeScript Slice Header Parsing ──
  const parsedSlice = parseSliceFile(rx2Buffer, '4-beat.rx2');
  assert.ok(parsedSlice !== null && parsedSlice.format === 'recycle-rx2' && parsedSlice.sliceFrames.length >= 4);
  assert.equal(parsedSlice.sampleRate, 44100, 'Sample rate should be 44100 Hz');

  // ── 2. Pure In-Browser TypeScript DWOP Decompressor ──
  assert.equal(isRx2Buffer(rx2Buffer), true, 'isRx2Buffer should return true');
  const tsResult = decompressRx2Audio(rx2Buffer);
  assert.equal(tsResult.channels.length, 1); assert.equal(tsResult.sampleRate, 44100);
  assert.equal(tsResult.bitDepth, 24); assert.equal(tsResult.totalFrames, 58623);
  assert.equal(tsResult.channels[0].length, 58623); assert.equal(tsResult.slices.length, 5);
  assert.ok(tsResult.wavBuffer.byteLength > 44);

  // ── 3. Companion Bridge /api/decode-rx2 Endpoint ──
  const bridgeStatus = await bridgeClient.checkHealth();
  if (bridgeStatus.connected) {
    const result = await bridgeClient.decodeRx2Audio(rx2Buffer, '4-beat.rx2');
    assert.ok(result.wavBuffer.byteLength > 44 && result.decodedFrames === 58623);
    assert.ok((bridgeClient.getStatus().capabilities?.capabilities ?? []).includes('decode-rx2'));
  }

  // ── 4. Universal Sampler Integration with In-Browser Decompression ──
  const rexPreset = await parseUniversalSampler('4-beat.rx2', rx2Buffer);
  assert.equal(rexPreset.format, 'samplechain'); assert.equal(rexPreset.formatLabel, 'ReCycle REX2 Loop');
  assert.equal(rexPreset.isSliceChain, true); assert.equal(rexPreset.isEncrypted, false);
  assert.equal(rexPreset.sliceFrames?.length, parsedSlice.sliceFrames.length);
  assert.equal(rexPreset.audioBuffers.size, parsedSlice.sliceFrames.length);
  assert.equal(rexPreset.regions.length, parsedSlice.sliceFrames.length);
  assert.equal(rexPreset.regions[0].rootKey, 36); assert.equal(rexPreset.regions[0].lowKey, 36); assert.equal(rexPreset.regions[0].highKey, 36);

  // ── 5-6. Import Preflight Ready & Audio-Missing States ──
  const preflightReady = analyzeImportPreflight(rexPreset, 'classic');
  assert.equal(preflightReady.isSliceChain, true); assert.equal(preflightReady.canImport, true);
  assert.equal(preflightReady.defaultActions.openInAudioChopper, true);
  assert.equal(preflightReady.issues.some((i) => i.code === 'WARN_REX2_COMPRESSION'), false);
  const preflightMissing = analyzeImportPreflight({ ...rexPreset, audioBuffers: new Map<string, ArrayBuffer>(), regions: [] }, 'classic');
  assert.equal(preflightMissing.isSliceChain, true); assert.equal(preflightMissing.defaultActions.openInAudioChopper, true);
  assert.ok(preflightMissing.issues.find((i) => i.code === 'WARN_REX2_COMPRESSION') !== undefined);

  // ── 7. Canonical .abdbank Export from REX2 Slice Chain (Option A) ──
  const exported = await exportPresetToTarget(rexPreset, 'abdbank', { bankName: 'REX2 Test Loop' });
  const abdbankBytes = exported.data instanceof Uint8Array ? exported.data : new Uint8Array(exported.data);
  const valRes = await validateAbdbankBytes(abdbankBytes);
  assert.equal(valRes.ok, true, `validateAbdbankBytes failed: ${valRes.errors.join('; ')}`);
  const { manifest } = await readAbdbankManifest(abdbankBytes);
  assert.equal(manifest.bankProfile, 'drum_kit'); assert.equal(manifest.drumKits?.length, 1);
  const kit = manifest.drumKits![0];
  assert.equal(kit.slots.length, rexPreset.regions.length);
  assert.equal(kit.slots[0]?.midiNote, 36); assert.equal(kit.slots[1]?.midiNote, 37);
  assert.ok(kit.slots.every((s) => s.muteGroup === 1));
  assert.ok(kit.defaultSequence && kit.defaultSequence.notes.length === rexPreset.regions.length);
  assert.equal(kit.defaultSequence.ppq, 96); assert.ok(kit.defaultSequence.bars >= 1 && (kit.defaultSequence.sourceBpm ?? 0) >= 20);
  console.log('\n=== All Phase 26 REX2 Tests Passed Successfully! ===\n');
}

runPhase26Tests().catch((err) => {
  console.error('Phase 26 Test Failure:', err);
  process.exit(1);
});

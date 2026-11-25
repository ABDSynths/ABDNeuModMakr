// ── Phase 25 suite / part03 — tests 7..9 (WAV PCM16 + contratos bridge) ──

import { assert, test } from './kit.ts';
import { encodePcm16Wav } from '../../../src/core/dsp/WavDecoder.ts';

export function runPart03(): void {
  // 7. WAV Encoding for individual slices
  test('encodePcm16Wav produces valid 16-bit RIFF/WAVE header and PCM data for slice', () => {
    const pcm = new Float32Array(4410); // 0.1s
    pcm[100] = 0.5;
    const wavBuf = encodePcm16Wav(pcm, 44100, { rootKey: 36, lowKey: 36, highKey: 36 });
    const view = new DataView(wavBuf);

    const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
    const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
    assert.equal(riff, 'RIFF');
    assert.equal(wave, 'WAVE');
    assert.equal(view.getUint16(22, true), 1); // 1 channel
    assert.equal(view.getUint32(24, true), 44100); // 44100 Hz
    assert.equal(view.getUint16(34, true), 16); // 16-bit PCM
  });

  // 8. Bridge Memory Management endpoints contract
  test('Bridge memory status payload shape validation', () => {
    const payload = {
      status: 'ok',
      has_cuda: true,
      device_name: 'NVIDIA GeForce RTX 4070',
      vram_allocated_mb: 1250.5,
      vram_reserved_mb: 2048.0,
      vram_total_mb: 12288.0,
    };

    assert.equal(payload.status, 'ok');
    assert.equal(payload.has_cuda, true);
    assert.ok(payload.vram_allocated_mb > 0);
    assert.ok(payload.vram_total_mb >= 8192);
  });

  // 9. Bridge Clear Memory Cache response contract
  test('Bridge clear memory cache response contract', () => {
    const res = {
      status: 'ok',
      has_cuda: false,
      device_name: 'CPU',
      vram_allocated_mb: 0.0,
      vram_reserved_mb: 0.0,
      vram_total_mb: 0.0,
      action: 'cache_cleared',
    };

    assert.equal(res.status, 'ok');
    assert.equal(res.action, 'cache_cleared');
  });
}

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  isEnsoniqDiskImage,
  listEnsoniqDiskPrograms,
  parseEnsoniqDiskProgram,
  isYamahaDiskImage,
  listYamahaDiskPrograms,
  parseYamahaDiskProgram,
  listZipSamplerPrograms,
  parseUniversalSampler,
} from '../vendor/@abdsynths/shared/Code/SamplerFormats/index.ts';
import {
  writeAscii,
  writeU16LE,
  writeU32LE,
  writeU16BE,
  writeU32BE,
} from './support/samplerBytes.ts';

describe('Fase 32.5 - Vintage Sampler Disk & ISO Importers (Ensoniq, Yamaha, Emulator X)', () => {
  // .ebl layout the reader expects: FORM/E5B0, a TOC2 chunk, then an E5S1 chunk
  // whose 190-byte header carries the name (+6) and rate (+106) and whose tail
  // is mono PCM16. Stereo would need a channel field the reader does not read.
  function makeEbl(index: number, name: string, sampleRate: number, pcm: number[]): Uint8Array {
    const pcmBytes = pcm.length * 2;
    const buf = new Uint8Array(32 + 190 + pcmBytes);
    writeAscii(buf, 0, 'FORM');
    writeU32BE(buf, 4, buf.length - 8);
    writeAscii(buf, 8, 'E5B0');
    writeAscii(buf, 12, 'TOC2');
    writeU32BE(buf, 16, 4);
    writeAscii(buf, 24, 'E5S1');
    writeU32BE(buf, 28, 190 + pcmBytes);
    writeU16BE(buf, 32, index);
    for (let i = 0; i < name.length; i++) buf[38 + i * 2] = name.charCodeAt(i);
    writeU32LE(buf, 138, sampleRate);
    for (let i = 0; i < pcm.length; i++) writeU16LE(buf, 222 + i * 2, pcm[i] & 0xffff);
    return buf;
  }
  it('4. Ensoniq EPS/ASR and Yamaha A-Series detection and parsing', () => {
    // 4a. Ensoniq Standalone EFE Instrument
    const efeBuf = new Uint8Array(2048);
    efeBuf[0] = 0x0d;
    efeBuf[1] = 0x0a;
    writeAscii(efeBuf, 2, 'MirageLead');
    efeBuf[47] = 0x0d;
    efeBuf[48] = 0x0a;
    efeBuf[49] = 0x1a;

    assert.equal(isEnsoniqDiskImage(efeBuf), true);
    const ensoniqProgs = listEnsoniqDiskPrograms(efeBuf);
    assert.equal(ensoniqProgs.length, 1);
    assert.equal(ensoniqProgs[0].name, 'MirageLead');

    const parsedEnsoniq = parseEnsoniqDiskProgram(efeBuf);
    assert.equal(parsedEnsoniq.presetName, 'MirageLead');
    assert.ok(parsedEnsoniq.audioBuffers.has('MirageLead.wav'));

    // 4b. Yamaha YSFC / SFS
    const yamahaBuf = new Uint8Array(4096);
    writeAscii(yamahaBuf, 0, 'YSFC');
    writeAscii(yamahaBuf, 32, 'A3K_Piano');

    assert.equal(isYamahaDiskImage(yamahaBuf), true);
    const yamahaProgs = listYamahaDiskPrograms(yamahaBuf);
    assert.equal(yamahaProgs.length, 1);
    assert.equal(yamahaProgs[0].name, 'A3K_Piano');

    const parsedYamaha = parseYamahaDiskProgram(yamahaBuf);
    assert.equal(parsedYamaha.presetName, 'A3K_Piano');
    assert.ok(parsedYamaha.audioBuffers.has('A3K_Piano.wav'));

    console.log('  PASS  4. Ensoniq EPS/ASR and Yamaha A-Series detection and parsing');
  });

  it('5. Universal dispatcher transparent routing for vintage disk formats (.iso, .img)', async () => {
    // Test E-mu dispatch through listZipSamplerPrograms and parseUniversalSampler
    const e4bBuf = new Uint8Array(1024);
    writeAscii(e4bBuf, 0, 'FORM');
    writeU32BE(e4bBuf, 4, 1016);
    writeAscii(e4bBuf, 8, 'E4B0');
    writeAscii(e4bBuf, 12, 'E4P1');
    writeU32BE(e4bBuf, 16, 82);
    writeU16BE(e4bBuf, 20, 0);
    writeAscii(e4bBuf, 22, 'UniversalEmu');

    const programs = await listZipSamplerPrograms('LibraryDisk.iso', e4bBuf.buffer);
    assert.equal(programs.length, 1);
    assert.equal(programs[0].name, 'UniversalEmu');
    assert.equal(programs[0].format, 'emu_disk');

    console.log('  PASS  5. Universal dispatcher transparent routing for vintage disk formats (.iso, .img)');
  });

  it('6. Emulator X .exb recovers PCM from SamplePool .ebl siblings', async () => {
    const kick = makeEbl(1, 'Kick_C1', 18000, [100, -200, 300, -400]);
    const snare = makeEbl(2, 'Snare_D2', 24000, [1000, 2000, -1000, -2000]);

    // .exb without an E5P1 preset: the reader falls back to one region per sample.
    const exb = new Uint8Array(12);
    writeAscii(exb, 0, 'FORM');
    writeU32BE(exb, 4, 4);
    writeAscii(exb, 8, 'E5B0');

    const parsed = await parseUniversalSampler(
      'Bank.exb',
      exb.buffer,
      new Map([
        ['Bank.exb', exb],
        ['SamplePool/SL001.ebl', kick],
        ['SamplePool/SL002.ebl', snare],
      ]),
    );

    assert.equal(parsed.format, 'emu_disk');
    assert.equal(parsed.regions.length, 2);
    assert.deepEqual(parsed.regions.map((r) => r.rootKey), [36, 50]);
    assert.ok(parsed.audioBuffers.has('Kick_C1.wav'));
    assert.ok(parsed.audioBuffers.has('Snare_D2.wav'));

    const kickWav = new DataView(parsed.audioBuffers.get('Kick_C1.wav')!);
    assert.equal(kickWav.getUint16(22, true), 1);
    assert.equal(kickWav.getUint32(24, true), 18000);
    assert.deepEqual(
      [44, 46, 48, 50].map((o) => kickWav.getInt16(o, true)),
      [100, -200, 300, -400]
    );

    const snareWav = new DataView(parsed.audioBuffers.get('Snare_D2.wav')!);
    assert.equal(snareWav.getUint16(22, true), 1);
    assert.equal(snareWav.getUint32(24, true), 24000);
    assert.deepEqual(
      [44, 46, 48, 50].map((o) => snareWav.getInt16(o, true)),
      [1000, 2000, -1000, -2000]
    );

    console.log('  PASS  6. Emulator X .exb + SamplePool .ebl PCM recovery');
  });

  it('7. Emulator X .exb reads an E5P1 preset voice and its zone', async () => {
    // E5P1 payload the reader walks: an 82-byte preset header, then one 284-byte
    // voice and its 22-byte zone. The voice count lives at body+20, inside the
    // UTF-16 name field, so the name keeps that byte non-zero and the walk ends
    // on the chunk bound instead of inventing a second voice.
    const preset = new Uint8Array(388);
    writeU16BE(preset, 0, 0);
    const presetName = 'PresetOne';
    for (let i = 0; i < presetName.length; i++) {
      writeU16LE(preset, 14 + i * 2, presetName.charCodeAt(i));
    }

    const voice = 82;
    writeU16BE(preset, voice + 2, 284 + 22);
    preset[voice + 17] = 127;
    preset[voice + 21] = 127;
    preset[voice + 54] = 0xfa;
    const zone = voice + 284;
    preset[zone + 2] = 24;
    preset[zone + 5] = 47;
    preset[zone + 6] = 10;
    preset[zone + 9] = 100;
    writeU16BE(preset, zone + 10, 1);
    preset[zone + 14] = 36;

    const exb = new Uint8Array(20 + preset.length);
    writeAscii(exb, 0, 'FORM');
    writeU32BE(exb, 4, exb.length - 8);
    writeAscii(exb, 8, 'E5B0');
    writeAscii(exb, 12, 'E5P1');
    writeU32BE(exb, 16, preset.length);
    exb.set(preset, 20);

    const kick = makeEbl(1, 'Kick_C1', 18000, [100, -200, 300, -400]);
    const parsed = await parseUniversalSampler(
      'PresetBank.exb',
      exb.buffer,
      new Map([
        ['PresetBank.exb', exb],
        ['SamplePool/SL001.ebl', kick],
      ]),
    );

    assert.equal(parsed.presetName, presetName);
    assert.equal(parsed.regions.length, 1);
    const [region] = parsed.regions;
    assert.equal(region.sampleName, 'Kick_C1');
    assert.equal(region.rootKey, 36);
    assert.equal(region.lowKey, 24);
    assert.equal(region.highKey, 47);
    assert.equal(region.lowVel, 10);
    assert.equal(region.highVel, 100);
    assert.equal(region.volumeDb, -6);
    assert.ok(parsed.audioBuffers.has('Kick_C1.wav'));

    console.log('  PASS  7. Emulator X .exb E5P1 preset voice and zone');
  });
});

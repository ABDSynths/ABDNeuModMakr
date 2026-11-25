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

  it('6. Emulator X .exb recovers PCM from SamplePool .ebl siblings (mono + stereo)', async () => {
    // Real .ebl layout: FORM/E5B0TOC2, Header3 (E5S1 + name), Header4 (nested E5S1),
    // 12 dword header data fields, then sequential mono/stereo PCM16 channels.
    function makeEbl(name: string, sampleRate: number, left: number[], right?: number[]): Uint8Array {
      const ch1Bytes = left.length * 2;
      const ch2Bytes = right ? right.length * 2 : 0;
      const v2 = 184;
      const v3 = v2 + ch1Bytes;
      const v4 = v3;
      const v5 = right ? v4 + ch2Bytes : v3;
      const audioStart = 288 + Math.max(0, v5 - ch1Bytes - ch2Bytes - 178);
      const buf = new Uint8Array(audioStart + ch1Bytes + ch2Bytes);
      writeAscii(buf, 0, 'FORM');
      writeU32BE(buf, 4, buf.length - 8);
      writeAscii(buf, 8, 'E5B0TOC2');
      writeAscii(buf, 20, 'E5S1');
      writeU32BE(buf, 24, ch1Bytes);
      writeU32BE(buf, 28, 98);
      writeAscii(buf, 98, 'E5S1');
      writeU32BE(buf, 102, buf.length);
      for (let i = 0; i < name.length; i++) {
        buf[34 + i * 2] = name.charCodeAt(i);
        buf[112 + i * 2] = name.charCodeAt(i);
      }
      writeU32LE(buf, 180, v2);
      writeU32LE(buf, 184, v3);
      writeU32LE(buf, 188, v4);
      writeU32LE(buf, 192, v5);
      writeU32LE(buf, 212, sampleRate);
      let off = audioStart;
      for (const frame of [...left, ...(right ?? [])]) {
        writeU16LE(buf, off, frame & 0xffff);
        off += 2;
      }
      return buf;
    }

    const mono = makeEbl('Kick_C1', 18000, [100, -200, 300, -400]);
    const stereo = makeEbl('Stereo_C2', 24000, [1000, -1000], [2000, -2000]);

    // .exb with only E5P1 chunks: PCM lives in sibling .ebl files.
    const exb = new Uint8Array(1024);
    writeAscii(exb, 0, 'FORM');
    writeU32BE(exb, 4, 1016);
    writeAscii(exb, 8, 'E5B0');
    writeAscii(exb, 12, 'E5P1');
    writeU32BE(exb, 16, 82);

    const parsed = await parseUniversalSampler(
      'Bank.exb',
      exb.buffer,
      new Map([
        ['Bank.exb', exb],
        ['SamplePool/SL001.ebl', mono],
        ['SamplePool/SL002.ebl', stereo],
      ]),
    );

    assert.equal(parsed.format, 'emu_disk');
    assert.equal(parsed.regions.length, 2);
    assert.ok(parsed.audioBuffers.has('Kick_C1.wav'));
    assert.ok(parsed.audioBuffers.has('Stereo_C2.wav'));

    const monoWav = new DataView(parsed.audioBuffers.get('Kick_C1.wav')!);
    assert.equal(monoWav.getUint16(22, true), 1);
    assert.equal(monoWav.getUint32(24, true), 18000);
    assert.equal(monoWav.getInt16(44, true), 100);
    assert.equal(monoWav.getInt16(46, true), -200);

    const stereoWav = new DataView(parsed.audioBuffers.get('Stereo_C2.wav')!);
    assert.equal(stereoWav.getUint16(22, true), 2);
    assert.equal(stereoWav.getUint32(24, true), 24000);
    assert.equal(stereoWav.getInt16(44, true), 1000);
    assert.equal(stereoWav.getInt16(46, true), 2000);
    assert.equal(stereoWav.getInt16(48, true), -1000);
    assert.equal(stereoWav.getInt16(50, true), -2000);

    console.log('  PASS  6. Emulator X .exb + SamplePool .ebl mono/stereo PCM recovery');
  });
});

// ── phase32FormatsAkaiDisk / part01 — 1. Akai S1000/S3000 disk image detection and multi-volume program listing · 2. Akai S1000 program parsing: keygroups, samples, loops and envelopes · 3. Akai S900 / S950 3.5" floppy disk image detection and program parsing · 4. listZipSamplerPrograms and parseUniversalSampler dispatch on .iso / .img ──

import assert from 'node:assert/strict';
import { identifyAkaiDisk, isAkaiDiskImage, listAkaiDiskPrograms, parseAkaiDiskProgram } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiDiskFormat.ts';
import { parseUniversalSampler, listZipSamplerPrograms } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/rawSamplerParsers.ts';
import { createMockS1000Disk, createMockS900Floppy, test, toArrayBuffer } from './kit.ts';

export async function runPart01(): Promise<void> {
  await test('1. Akai S1000/S3000 disk image detection and multi-volume program listing', async () => {
    const diskBytes = createMockS1000Disk();
    assert.equal(isAkaiDiskImage(diskBytes), true);
    assert.equal(identifyAkaiDisk(diskBytes), 's1000');

    const programs = listAkaiDiskPrograms(diskBytes);
    assert.equal(programs.length, 2);

    // Program 0 in Partition A
    assert.equal(programs[0].id, '0:0:0');
    assert.equal(programs[0].name, 'FION');
    assert.equal(programs[0].format, 'akai_disk');
    assert.match(programs[0].detail ?? '', /Part A/);

    // Program 1 in Partition B
    assert.equal(programs[1].id, '1:0:0');
    assert.equal(programs[1].name, 'BASS');
    assert.equal(programs[1].format, 'akai_disk');
    assert.match(programs[1].detail ?? '', /Part B/);
  });

  await test('1b. Akai partition header hardening: signature/echo required and volume type is a byte', async () => {
    const noSignature = createMockS1000Disk();
    noSignature.fill(0, 4, 12);
    assert.equal(identifyAkaiDisk(noSignature), 'none');

    const separateByte = createMockS1000Disk();
    separateByte[0xca + 13] = 7;
    assert.equal(identifyAkaiDisk(separateByte), 's1000');
    assert.equal(listAkaiDiskPrograms(separateByte).length, 2);
  });

  await test('1c. AKAI_SIG with a broken 0xC6 echo never falls back to the S900 heuristic', async () => {
    const corrupt = createMockS1000Disk();
    // Entry 0 of the S900 heuristic: type 'P', length 64, start block 2.
    corrupt[16] = 'P'.charCodeAt(0);
    corrupt[17] = 0x40;
    corrupt[18] = 0;
    corrupt[19] = 0;
    corrupt[20] = 2;
    corrupt[21] = 0;
    corrupt[0xc6] ^= 0xff;
    corrupt[0xc7] ^= 0xff;
    assert.equal(identifyAkaiDisk(corrupt), 'none');
    assert.equal(isAkaiDiskImage(corrupt), false);

    // Same bytes without the signature do score as S900, so the guard is what stops it.
    const noSignature = corrupt.slice();
    noSignature.fill(0, 4, 12);
    assert.equal(identifyAkaiDisk(noSignature), 's900');
  });

  await test('2. Akai S1000 program parsing: keygroups, samples, loops and envelopes', async () => {
    const diskBytes = createMockS1000Disk();
    const parsed = await parseAkaiDiskProgram(diskBytes, '0:0:0');

    assert.equal(parsed.presetName, 'FION');
    assert.equal(parsed.polyphony, 8);
    assert.equal(parsed.regions.length, 1);

    const reg = parsed.regions[0];
    assert.equal(reg.sampleName, 'SAMP');
    assert.equal(reg.rootKey, 60);
    assert.equal(reg.lowKey, 36);
    assert.equal(reg.highKey, 84);
    assert.equal(reg.lowVel, 1);
    assert.equal(reg.highVel, 127);
    assert.equal(reg.loopMode, 'loop_continuous');
    assert.equal(reg.loopStart, 49);
    assert.equal(reg.loopEnd, 99);

    // Audio buffer was extracted as standard WAV
    assert.equal(parsed.audioBuffers.has('SAMP'), true);
    const wavBuf = parsed.audioBuffers.get('SAMP')!;
    assert.ok(wavBuf.byteLength > 44);

    // Envelope and filter
    assert.ok(parsed.envelope !== undefined);
    assert.ok(parsed.envelope.attack > 0);
    assert.equal(parsed.filter?.poles, 3);
  });

  await test('3. Akai S900 / S950 3.5" floppy disk image detection and program parsing', async () => {
    const floppyBytes = createMockS900Floppy();
    assert.equal(isAkaiDiskImage(floppyBytes), true);
    assert.equal(identifyAkaiDisk(floppyBytes), 's900');

    const programs = listAkaiDiskPrograms(floppyBytes);
    assert.equal(programs.length, 1);
    assert.equal(programs[0].name, 'S900LEAD');
    assert.equal(programs[0].format, 'akai_disk');

    const parsed = await parseAkaiDiskProgram(floppyBytes, programs[0].id);
    assert.equal(parsed.presetName, 'S900LEAD');
    assert.equal(parsed.regions.length, 1);

    const reg = parsed.regions[0];
    assert.equal(reg.sampleName, 'S900SMP');
    assert.equal(reg.rootKey, 60);
    assert.equal(reg.lowKey, 24);
    assert.equal(reg.highKey, 96);
    assert.equal(reg.lowVel, 1);
    assert.equal(reg.highVel, 64);
    assert.equal(reg.loopMode, 'loop_continuous');

    assert.equal(parsed.audioBuffers.has('S900SMP'), true);
    assert.equal(parsed.filter?.poles, 3);
  });

  await test('4. listZipSamplerPrograms and parseUniversalSampler dispatch on .iso / .img', async () => {
    const diskBytes = createMockS1000Disk();
    const progs = await listZipSamplerPrograms('AKAI_LIBRARY.ISO', toArrayBuffer(diskBytes));
    assert.equal(progs.length, 2);

    const parsedInst = await parseUniversalSampler('AKAI_LIBRARY.ISO', toArrayBuffer(diskBytes), undefined, '0:0:0');
    assert.equal(parsedInst.presetName, 'FION');
    assert.equal(parsedInst.regions.length, 1);
  });
}

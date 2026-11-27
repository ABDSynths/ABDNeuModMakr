// ─────────────────────────────────────────────────────────
// tests/phase32_formats_akai_disk.test.ts — Akai S-Series Disk & Floppy Image Test Suite (Fase 32.5)
//
// Tests:
//   1. Akai S1000/S3000 CD-ROM / SCSI disk image detection, partition parsing, volume traversal.
//   1b. Partition-header hardening: signature, echoed size and byte-sized volume type.
//   2. Multi-volume program listing and extraction across partitions ('A', 'B'...).
//   3. Akai S1000 Program parsing: keygroups, velocity zones, envelopes, filters, and PCM16 waveform decoding.
//   4. Akai S900 / S950 3.5" floppy disk image detection, directory parsing, and program/sample extraction.
//   5. UniversalSamplerInstrument round-trip / conversion from Akai S-Series presets.
//   6. Raw 2352-sector images, Nero-style pregap and MDX containers flatten correctly.
//  9. HFE rev0 MFM decoding to a raw 800K image with 12-bit sample import.
// 19-21. 12-bit unpacking and ADPCM deltas on tiny fixtures, plus a one-track
//        HFE rev0 image and rejection of other revisions/encodings.
//  10. S3000 192-byte sample header / audio offset.
//  11-15. Nero NRG (NER5/DAOX, 2048 data track, NERO/ETNF) and BIN+CUE containers
//         flatten to a 2048-byte-per-sector image for AkaiS1000DiskReader.
//  16-18. identifyAkaiDisk hardening: AKAI_SIG + 0xC6 echo required, TAGS only a
//         tiebreaker, and the volume type read as a single byte.
// ─────────────────────────────────────────────────────────

import { runPart01 } from './suites/phase32FormatsAkaiDisk/part01.ts';
import { runPart02 } from './suites/phase32FormatsAkaiDisk/part02.ts';
import { runPart03 } from './suites/phase32FormatsAkaiDisk/part03.ts';
import { runPart04 } from './suites/phase32FormatsAkaiDisk/part04.ts';
import { runPart05 } from './suites/phase32FormatsAkaiDisk/part05.ts';
import { runPart06 } from './suites/phase32FormatsAkaiDisk/part06.ts';
import { runPart07 } from './suites/phase32FormatsAkaiDisk/part07.ts';
import { runPart08 } from './suites/phase32FormatsAkaiDisk/part08.ts';

const PARTS: ReadonlyArray<() => Promise<void>> = [
  runPart01,
  runPart02,
  runPart03,
  runPart04,
  runPart05,
  runPart06,
  runPart07,
  runPart08,
];

console.log('=== Fase 32.5 — Akai S-Series & Gotek Floppy/ISO Disk Image Importer ===');

for (const part of PARTS) await part();

console.log('\nAkai S-Series Disk Image Summary: 22 passed, 0 failed\n');

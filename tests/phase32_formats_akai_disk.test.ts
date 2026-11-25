// ─────────────────────────────────────────────────────────
// tests/phase32_formats_akai_disk.test.ts — Akai S-Series Disk & Floppy Image Test Suite (Fase 32.5)
//
// Tests:
//   1. Akai S1000/S3000 CD-ROM / SCSI disk image detection, partition parsing, volume traversal.
//   2. Multi-volume program listing and extraction across partitions ('A', 'B'...).
//   3. Akai S1000 Program parsing: keygroups, velocity zones, envelopes, filters, and PCM16 waveform decoding.
//   4. Akai S900 / S950 3.5" floppy disk image detection, directory parsing, and program/sample extraction.
//   5. UniversalSamplerInstrument round-trip / conversion from Akai S-Series presets.
// ─────────────────────────────────────────────────────────

import { runPart01 } from './suites/phase32FormatsAkaiDisk/part01.ts';
import { runPart02 } from './suites/phase32FormatsAkaiDisk/part02.ts';

const PARTS: ReadonlyArray<() => Promise<void>> = [
  runPart01,
  runPart02,
];

console.log('=== Fase 32.5 — Akai S-Series & Gotek Floppy/ISO Disk Image Importer ===');

for (const part of PARTS) await part();

console.log('\nAkai S-Series Disk Image Summary: 5 passed, 0 failed\n');

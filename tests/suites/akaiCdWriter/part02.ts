// ─────────────────────────────────────────────────────────
// akaiCdWriter — S3000 experimental mode and input validation
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import {
  AkaiS1000DiskReader,
  identifyAkaiDisk,
} from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiDiskFormat.ts';
import { writeAkaiCdImage } from '../../../src/core/export/akaiCdWriter.ts';
import { BASS, SAMP, SAMP_PCM, imageOptions, rampPcm } from './fixtures.ts';

const BLOCK = 0x2000;

// 1. S3000 nunca se escribe por accidente: 192 B de cabecera y otra variante.
assert.throws(() => writeAkaiCdImage(imageOptions({ target: 's3000' })), /experimental/);
const s3k = writeAkaiCdImage(imageOptions({ target: 's3000', experimentalS3000: true }));
const view = new DataView(s3k.buffer, s3k.byteOffset, s3k.byteLength);
assert.equal(identifyAkaiDisk(s3k), 's3000');
assert.equal(view.getUint16(0xca + 12, true), 3);
assert.deepEqual([s3k[3 * BLOCK + 16], s3k[3 * BLOCK + 24 + 16]], [0xf0, 0xf3]);
assert.equal(view.getUint16(4 * BLOCK + 1, true), 192);
assert.equal(view.getUint16(4 * BLOCK + 193, true), 384);
assert.equal(
  view.getInt16(5 * BLOCK + 192 + (SAMP_PCM.length - 1) * 2, true),
  SAMP_PCM[SAMP_PCM.length - 1]
);
const s3kReader = new AkaiS1000DiskReader(s3k);
const s3kSamples = s3kReader.parseProgramAndSamples('0:0:0').samples;
assert.deepEqual(s3kSamples.get('SAMP')?.samples16, SAMP_PCM);

// 2. Entradas incoherentes se rechazan antes de reservar la imagen.
assert.throws(() => writeAkaiCdImage(imageOptions({ samples: [SAMP] })), /missing sample "BASS"/);
assert.throws(
  () => writeAkaiCdImage(imageOptions({ samples: [SAMP, { ...BASS, name: 'samp' }] })),
  /duplicate sample names/
);
assert.throws(
  () =>
    writeAkaiCdImage(
      imageOptions({ partitionBlocks: 8, samples: [SAMP, BASS, { name: 'PAD', pcm16: rampPcm(20000) }] })
    ),
  /needs 12 clusters but the partition holds 8/
);
assert.throws(
  () =>
    writeAkaiCdImage(
      imageOptions({
        programs: [
          {
            name: 'BROKEN',
            keygroups: [{ zones: [{ sample: 'SAMP' }, { sample: 'SAMP' }, { sample: 'SAMP' }, { sample: 'SAMP' }, { sample: 'SAMP' }] }],
          },
        ],
      })
    ),
  /1\.\.4 velocity zones/
);

console.log('  [OK] 2. S3000 gated as experimental; invalid programs fail before allocation');

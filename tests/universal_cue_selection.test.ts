// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal import: .cue entry selects its .bin
// Soltar un .cue junto a su .bin debe tratar el .bin como primario y
// entregar el mapa de hermanos al parser; sin .bin, el .cue sigue el
// camino normal (se parsea a sí mismo, sin mapa).
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { createMockS1000Disk } from './suites/phase32FormatsAkaiDisk/fixtures/s1000.ts';
import { handleFileSelection } from '../src/ui/import/universal/fileSelection.ts';
import { parseUniversalSamplerCapped } from '../src/core/import/rawSamplerParsers.ts';
import type { ImportModalHost } from '../src/ui/import/universal/types.ts';
import type { ParsedSamplerPreset } from '../src/core/import/rawSamplerParsers.ts';
import type { ImportPreflightReport } from '../src/core/import/importPreflight.ts';

const SECTOR = 2048;
// AkaiDiskContainer solo escanea 4096 sectores: la partición empieza justo después.
const PREGAP_SECTORS = 4096;

const CUE = [
  'FILE "disc.bin" BINARY',
  '  TRACK 01 MODE1/2048',
    '    INDEX 01 00:54:46',
  '',
].join('\n');

function buildBin(): ArrayBuffer {
  const disk = createMockS1000Disk();
  const bin = new Uint8Array(PREGAP_SECTORS * SECTOR + disk.length);
  bin.set(disk, PREGAP_SECTORS * SECTOR);
  return bin.buffer;
}

/** File mínimo: el flujo solo usa `name`, `size`, `slice` y `arrayBuffer`. */
function makeFile(name: string, bytes: Uint8Array): File {
  const copy = bytes.slice();
  return {
    name,
    size: copy.byteLength,
    slice: (start: number, end: number) => new Blob([copy.slice(start, end)]),
    arrayBuffer: async () => copy.buffer.slice(copy.byteOffset, copy.byteOffset + copy.byteLength),
  } as unknown as File;
}

interface CapturedCall {
  filename: string;
  source: unknown;
}

/**
 * Host simulado: registra la llamada al parser en vez de ejecutarla y deja el
 * selector multi-programa en "un solo programa" para llegar al parse normal.
 */
function makeHost(captured: CapturedCall[]): ImportModalHost {
  const report = {
    defaultActions: {
      autoExtendOuterZones: false,
      adaptVelocityLayers: false,
      switchToExtendedMode: false,
    },
  } as unknown as ImportPreflightReport;
  const preset = {
    presetName: 'captured',
    regions: [],
    audioBuffers: new Map(),
  } as unknown as ParsedSamplerPreset;

  const host = {
    context: {
      media: {},
      importers: {
        parseUniversalSamplerCapped: async (
          filename: string,
          _buffer: ArrayBuffer,
          source?: unknown
        ) => {
          captured.push({ filename, source });
          return { ok: true, value: preset };
        },
        listZipSamplerProgramsCapped: async () => [],
        isNeuronBankOrModelInput: () => false,
        analyzeImportPreflight: () => report,
      },
      getCurrentWorkingMode: () => 'extended',
      onInjectBank: () => undefined,
    },
    backdropEl: null,
    isInspecting: false,
    inspectionError: null,
    parsedPreset: null,
    preflightReport: null,
    rawFileBuffer: null,
    rawFilename: '',
    optAutoExtend: false,
    optAdaptVelocity: false,
    optSwitchToExtended: false,
    close: () => undefined,
    render: () => undefined,
    resetState: () => undefined,
  };
  return host as unknown as ImportModalHost;
}

const cueBytes = new TextEncoder().encode(CUE);
const bin = buildBin();

// 1. .cue soltado junto a su .bin: el primario es el .bin, con el .cue de hermano.
const withBin: CapturedCall[] = [];
const hostWithBin = makeHost(withBin);
await handleFileSelection(hostWithBin, makeFile('disc.cue', cueBytes), [
  makeFile('disc.cue', cueBytes),
  makeFile('disc.bin', new Uint8Array(bin)),
]);

assert.equal(withBin.length, 1);
assert.equal(withBin[0].filename, 'disc.bin');
assert.equal(hostWithBin.rawFilename, 'disc.bin');
assert.equal(hostWithBin.inspectionError, null);
assert.ok(withBin[0].source instanceof Map);
const wiredSiblings = withBin[0].source as Map<string, Uint8Array>;
assert.deepEqual([...wiredSiblings.keys()], ['disc.cue']);
assert.equal(new TextDecoder().decode(wiredSiblings.get('disc.cue')), CUE);

// 2. Esos mismos argumentos parsean de verdad el .bin a través del .cue.
const parsed = await parseUniversalSamplerCapped(withBin[0].filename, bin, wiredSiblings);
assert.equal(parsed.presetName, 'FION');
assert.equal(parsed.regions.length, 1);
assert.equal(parsed.regions[0].sampleName, 'SAMP');

// 3. Sin .bin, el .cue sigue el camino normal: es el primario y va sin mapa.
const cueOnly: CapturedCall[] = [];
const hostCueOnly = makeHost(cueOnly);
await handleFileSelection(hostCueOnly, makeFile('disc.cue', cueBytes), [
  makeFile('disc.cue', cueBytes),
]);

assert.equal(cueOnly.length, 1);
assert.equal(cueOnly[0].filename, 'disc.cue');
assert.equal(cueOnly[0].source, undefined);
assert.equal(hostCueOnly.rawFilename, 'disc.cue');

console.log('=== ALL UNIVERSAL .CUE FILE-SELECTION CHECKS PASSED ===');

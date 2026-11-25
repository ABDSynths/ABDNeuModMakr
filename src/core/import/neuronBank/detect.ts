// ─────────────────────────────────────────────────────────
// Neuron bank — detección por extensión, firma binaria y estructura ZIP
// ─────────────────────────────────────────────────────────

import { parseAnChunks } from '@abdsynths/shared/formats/neuron';
import { indexZipArchiveCapped } from '../../../formats/ZipArchive.ts';

const NEURON_EXT_RE = /\.(neuronikmodel|nmmodel|scape|sphere|model|nmpack|axpreset)$/i;
const NEURON_SCRIPT_NAME_RE = /^(mname|map\.script)$/i;

export function hasAnMagic(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 8) return false;
  const tag = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (tag === 'csAN' || tag === 'psAN') return true;
  try {
    const chunks = parseAnChunks(bytes);
    return chunks.length > 0 && (chunks[0].tag === 'csAN' || chunks[0].tag === 'psAN');
  } catch {
    return false;
  }
}

export function hasPkZipMagic(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05)
  );
}

function looksLikeMapScriptText(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 12 || bytes.byteLength > 512 * 1024) return false;
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(256, bytes.byteLength)));
  return head.includes('MapVersionMajor') || head.includes('000LowKey') || head.includes('add mapentry');
}

function looksLikeNeuronikModelJson(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 16 || bytes.byteLength > 16 * 1024 * 1024) return false;
  const firstNonWs = bytes.find((b) => b !== 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0d);
  if (firstNonWs !== 0x7b /* '{' */) return false;
  const sample = new TextDecoder().decode(bytes.subarray(0, Math.min(2048, bytes.byteLength)));
  return (
    sample.includes('"modern-neural"') ||
    sample.includes('"NEURONMM_TIMECAPSULE"') ||
    sample.includes('"axionik-expanded"') ||
    (sample.includes('"partialCount"') && sample.includes('"zones"')) ||
    sample.includes('"embeddedModel"') ||
    (sample.includes('"formatVersion": 2') && sample.includes('"extendedState"'))
  );
}

function isZipNeuronBankArchive(bytes: Uint8Array): boolean {
  if (!hasPkZipMagic(bytes)) return false;
  try {
    const entries = indexZipArchiveCapped(bytes);
    for (const e of entries) {
      const norm = e.path.replace(/\\/g, '/');
      if (norm.includes('__MACOSX/')) continue;
      const base = norm.split('/').pop() ?? norm;
      const lowerBase = base.toLowerCase();
      if (
        lowerBase === 'mname' ||
        lowerBase === 'map.script' ||
        lowerBase.endsWith('.scape') ||
        lowerBase.endsWith('.sphere') ||
        lowerBase.endsWith('.nmmodel') ||
        lowerBase.endsWith('.neuronikmodel') ||
        norm.startsWith('02_legacy_original/') ||
        norm.startsWith('04_classic_enhanced/') ||
        norm.startsWith('05_extended_model/') ||
        /(^|\/)\d{3}\.model\//i.test(norm)
      ) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Detects by binary signature, filename, or ZIP directory structure whether the
 * selected file (or file set) is a Hartmann Neuron / Neuronik model or bank.
 */
export function isNeuronBankOrModelInput(
  filename: string,
  buffer: ArrayBuffer,
  allFileNames: readonly string[] = []
): boolean {
  const base = filename.replace(/\\/g, '/').split('/').pop() ?? filename;
  if (NEURON_EXT_RE.test(base) || NEURON_SCRIPT_NAME_RE.test(base)) {
    return true;
  }
  for (const name of allFileNames) {
    const b = name.replace(/\\/g, '/').split('/').pop() ?? name;
    if (NEURON_EXT_RE.test(b) || NEURON_SCRIPT_NAME_RE.test(b)) {
      return true;
    }
  }

  const bytes = new Uint8Array(buffer);
  if (hasAnMagic(bytes)) return true;
  if (looksLikeMapScriptText(bytes)) return true;
  if (looksLikeNeuronikModelJson(bytes)) return true;
  if (isZipNeuronBankArchive(bytes)) return true;

  return false;
}

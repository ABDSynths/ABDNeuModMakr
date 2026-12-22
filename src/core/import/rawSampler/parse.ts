import {
  parseUniversalSampler,
  type ParsedSamplerPreset,
} from '@abdsynths/shared/formats/sampler/rawSamplerParsers.ts';
import { parseAbdbankPreset } from '../../abdbank/reader.ts';
import { unwrapAkaiBinBufferWithCue } from './akaiCue.ts';
import { detectEmax2Bank } from '../../../formats/Emax2Detector.ts';
import { buildEmax2ImportBundle } from '../emax2Import.ts';

import {
  ALWAYS_TEXT_EXTENSIONS,
  CAPPED_GZIP_EXTENSIONS,
  KNOWN_TEXT_EXTENSIONS,
  MAX_SAMPLER_DEFINITION_TEXT_BYTES,
  MAX_SAMPLER_PRESET_REGIONS,
  assertRegionTagCountSafe,
  looksLikeTextDefinition,
} from './gates.ts';
import { inflateGzipTextCapped } from './inflate.ts';
import { isGzipMagicBytes, isNestedContainer } from './nested.ts';
import { assertZipContentsSafe } from './sweep.ts';

type VendorPreset = { regions?: unknown[] };

/**
 * `.bin` + `.cue`: el vendor recibe la imagen ya aplanada por la hoja. Sin
 * pareja, o si el .bin no es Akai, se entrega el buffer original intacto.
 */
function withCueSheet(
  filename: string,
  data: ArrayBuffer | string,
  siblings: unknown
): ArrayBuffer | string {
  if (typeof data === 'string' || !(siblings instanceof Map)) return data;
  const flat = unwrapAkaiBinBufferWithCue(filename, data, siblings as ReadonlyMap<string, Uint8Array>);
  return flat ?? data;
}

/** Llamada al vendor con su firma real; el resto de argumentos pasa intacto. */
function callVendor(filename: string, payload: unknown, rest: unknown[]): Promise<VendorPreset> {
  return (parseUniversalSampler as (...args: unknown[]) => Promise<VendorPreset>)(filename, payload, ...rest);
}

/** Tope post-parse de regiones (ola 6), compartido por la rama gzip y la plana. */
function finish(filename: string, preset: VendorPreset): ParsedSamplerPreset {
  const count = Array.isArray(preset?.regions) ? preset.regions.length : 0;
  if (count > MAX_SAMPLER_PRESET_REGIONS) {
    throw new Error(
      `Sampler preset declares too many regions (${filename}: ${count}, max ${MAX_SAMPLER_PRESET_REGIONS})`
    );
  }
  return preset as ParsedSamplerPreset;
}

/**
 * `rest` es la cola posicional del vendor: [zipEntries, programPath, password].
 * Solo `.sfpack` cifrado lee la contraseña; el resto la ignora.
 */
export async function parseUniversalSamplerCapped(
  filename: string,
  data: ArrayBuffer | string,
  ...rest: unknown[]
): Promise<ParsedSamplerPreset> {
  const lowerName = filename.toLowerCase();
  // Nivel -2 (olas 11/17): contenedor — barrido de entradas anidadas con
  // los mismos topes que en plano, antes de que el vendor extraiga nada.
  // Despacho por contenido (ola 17): el vendor recurre a `.iso`/`.img`/
  // `.bin`/… y a magia ZIP con otra extensión; solo la extensión nos
  // dejaba fuera del barrido esos interiores.
  if (typeof data !== 'string') {
    const bytes = new Uint8Array(data);
    if (isNestedContainer(lowerName, bytes)) {
      await assertZipContentsSafe(filename, bytes);
    }
  }

  if (lowerName.endsWith('.abdbank') && typeof data !== 'string') {
    const bytes = new Uint8Array(data);
    const progIdx = typeof rest[0] === 'number' ? rest[0] : 0;
    return parseAbdbankPreset(bytes, progIdx);
  }

  // Emax II intake: convert a detected bank into a ParsedSamplerPreset built
  // directly from the bundle's zones and audio files (no SFZ round-trip, since
  // the universal sampler parser does not consume SFZ text).
  if (typeof data !== 'string') {
    const bytes = new Uint8Array(data);
    const detection = detectEmax2Bank(bytes);
    if (detection && detection.variant === 'emax2' && detection.pcmFormat === 'pcm16le') {
      const bundle = buildEmax2ImportBundle(data, filename, detection);
      const audioBuffers = new Map<string, ArrayBuffer>(
        bundle.audioFiles.map((f) => [f.name, f.buffer])
      );
      const presetName = (filename.replace(/\.[^.]+$/, '') || 'EmaxII').replace(/[^A-Za-z0-9_-]+/g, '_');
      const regions = bundle.zones.map((zone) => ({
        id: zone.id,
        sampleName: zone.audioFileName,
        samplePath: zone.audioFileName,
        rootKey: zone.rootKey,
        lowKey: zone.keyLow,
        highKey: zone.keyHigh,
        lowVel: zone.lowVelocity || 1,
        highVel: zone.highVelocity || 127,
        detuneCents: zone.detuneCents,
        volumeDb: 0,
        pan: 0,
        loopMode: zone.loopEnabled && zone.loopEndFrame > zone.loopStartFrame ? 'loop_continuous' : 'no_loop',
        loopStart: zone.loopStartFrame,
        loopEnd: zone.loopEndFrame,
        pitchKeytrack: zone.nonTranspose ? 0 : 100,
      }));
      const firstRate = bundle.zones.find((z) => z.sampleRateHz !== null)?.sampleRateHz ?? 44100;
      return finish(filename, {
        format: 'sfz',
        formatLabel: 'Emax II',
        presetName,
        modelName: presetName,
        detectedCategory: 'Sampler',
        suggestedParameterSet: 7,
        regions,
        audioBuffers,
        sampleRate: firstRate,
      } as ParsedSamplerPreset);
    }
  }

  // Nivel -1 (olas 8–9, ampliado ola 12): `gzip` de preset se infla aquí
  // con tope; el vendor lo recibiría sin límite. Se pasa como string para
  // no re-inflar (ninguna de estas rutas re-comprime: el vendor detecta
  // gzip por magia). Ola 12: si NO hay magia gzip, el vendor trata estas
  // extensiones como texto igualmente (`unpackAbletonAdvXml`/`parseMpcXpm`
  // decodifican siempre), así que el tope crudo aplica también — si no, un
  // prefijo cualquiera esquivaba el inflado acotado Y la compuerta de olor.
  if (typeof data !== 'string' && CAPPED_GZIP_EXTENSIONS.some((e) => lowerName.endsWith(e))) {
    const bytes = new Uint8Array(data);
    if (!isGzipMagicBytes(bytes) && data.byteLength > MAX_SAMPLER_DEFINITION_TEXT_BYTES) {
      throw new Error(
        `Sampler definition too large (${filename}: ${data.byteLength} bytes, max ${MAX_SAMPLER_DEFINITION_TEXT_BYTES})`
      );
    }
    if (isGzipMagicBytes(bytes)) {
      const xml = await inflateGzipTextCapped(filename, bytes);
      assertRegionTagCountSafe(filename, xml);
      return finish(filename, await callVendor(filename, xml, rest));
    }
  }

  let textForTagCount: string | undefined;
  if (typeof data !== 'string') {
    const knownTextExt = KNOWN_TEXT_EXTENSIONS.some((e) => lowerName.endsWith(e));
    const alwaysTextExt = ALWAYS_TEXT_EXTENSIONS.some((e) => lowerName.endsWith(e));
    const textLike = looksLikeTextDefinition(new Uint8Array(data));
    if (alwaysTextExt && data.byteLength > MAX_SAMPLER_DEFINITION_TEXT_BYTES) {
      // S6.7g: el vendor lo decodifica como texto sin condición; > 8 MB
      // moriría en el tope post-parse igualmente (>> 16384 regiones).
      throw new Error(
        `Sampler definition too large (${filename}: ${data.byteLength} bytes, max ${MAX_SAMPLER_DEFINITION_TEXT_BYTES})`
      );
    }
    if (textLike) {
      // Orden ola 6 intacto: tamaño → pre-conteo → vendor → regiones.
      if (data.byteLength > MAX_SAMPLER_DEFINITION_TEXT_BYTES) {
        throw new Error(
          `Sampler definition too large (${filename}: ${data.byteLength} bytes, max ${MAX_SAMPLER_DEFINITION_TEXT_BYTES})`
        );
      }
      textForTagCount = new TextDecoder('utf-8').decode(data);
    } else if (knownTextExt) {
      // Formato de texto conocido pero sin olor a texto (BOM, espacios
      // iniciales o binario con esa extensión): pre-contar SIN compuerta
      // de tamaño, para no romper `.nki` binarios legítimos de > 8 MB
      // (no contienen estas etiquetas en cantidad).
      textForTagCount = new TextDecoder('utf-8').decode(data);
    }
  } else {
    if (data.length > MAX_SAMPLER_DEFINITION_TEXT_BYTES) {
      throw new Error(
        `Sampler definition too large (${filename}: ${data.length} chars, max ${MAX_SAMPLER_DEFINITION_TEXT_BYTES})`
      );
    }
    textForTagCount = data;
  }
  // Nivel 0 (ola 7): pre-conteo barato antes del parse caro del vendor.
  if (textForTagCount !== undefined) {
    assertRegionTagCountSafe(filename, textForTagCount);
  }
  return finish(filename, await callVendor(filename, withCueSheet(filename, data, rest[0]), rest));
}

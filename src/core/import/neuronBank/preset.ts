// ─────────────────────────────────────────────────────────
// Neuron bank — ensamblado del preset desde banco, modelo o cápsula
// ─────────────────────────────────────────────────────────

import { parseModelFileSet } from '@abdsynths/shared/formats/neuron';
import { PARAMETER_SETS } from '../../pipeline/parameterSets.ts';
import { extractTimeCapsuleFromFiles } from '../../timeCapsule.ts';
import {
  assertZipIndexWithinCaps,
  extractZipEntryCapped,
  indexZipArchiveCapped,
} from '../../../formats/ZipArchive.ts';
import type { ParsedSamplerPreset } from '../rawSamplerParsers.ts';
import { hasPkZipMagic } from './detect.ts';
import { groupZipEntriesByModel } from './groups.ts';
import { createWavResolver, toArrayBufferCopy } from './presetBuffers.ts';
import { buildNeuronRegions } from './presetRegions.ts';

function categoryFromParameterSet(parameterSet: number): string {
  const clamped = Math.max(0, Math.min(9, Math.round(parameterSet)));
  const found = PARAMETER_SETS.find((p) => p.id === clamped);
  return found ? found.name : 'Instrument / Acoustic';
}

/**
 * Parses a Hartmann Neuron / Neuronik bank, model directory, Time Capsule, or binary
 * file set into a standard `ParsedSamplerPreset` so it goes through the common
 * Import Preflight Gate and injects clean zones + audio buffers into the session.
 */
export async function parseNeuronBankOrModelToPreset(
  filename: string,
  buffer: ArrayBuffer,
  additionalFiles?: readonly { name: string; data: Uint8Array }[],
  targetModelId?: string
): Promise<ParsedSamplerPreset> {
  const primaryBytes = new Uint8Array(buffer);
  let fileEntries: { name: string; data: Uint8Array }[] = [];

  if (additionalFiles && additionalFiles.length > 0) {
    fileEntries = [...additionalFiles];
  } else if (hasPkZipMagic(primaryBytes)) {
    const zipIndex = indexZipArchiveCapped(primaryBytes);
    const groups = groupZipEntriesByModel(zipIndex);
    const chosenGroup =
      (targetModelId ? groups.find((g) => g.id === targetModelId) : undefined) ?? groups[0];

    if (chosenGroup && chosenGroup.id !== 'capsule:0' && groups.length > 1) {
      // S6.1 + S6.7l: topes por cabecera y extracción acotada del grupo.
      assertZipIndexWithinCaps(chosenGroup.entries);
      fileEntries = [];
      for (const e of chosenGroup.entries) {
        fileEntries.push({ name: e.path, data: await extractZipEntryCapped(primaryBytes, e) });
      }
    } else {
      fileEntries = [{ name: filename, data: primaryBytes }];
    }
  } else {
    fileEntries = [{ name: filename, data: primaryBytes }];
  }

  const capsule = await extractTimeCapsuleFromFiles(fileEntries);
  const filesToParse =
    capsule.modelParseFiles.length > 0 ? capsule.modelParseFiles : fileEntries;

  // S6.7m (ola 19): la frontera con el vendor nunca recibe un contenedor
  // crudo — el vendor lo re-expandiría con su `parseZipArchive` sin topes.
  for (const f of filesToParse) {
    const ln = f.name.toLowerCase();
    if (ln.endsWith('.zip') || ln.endsWith('.nmpack')) {
      throw new Error(
        `Nested container '${f.name}' was not expanded within caps (possible nested zip-bomb)`
      );
    }
  }
  const parsedModel = parseModelFileSet(filesToParse, capsule.manifest?.slot ?? 0);

  const audioBuffers = new Map<string, ArrayBuffer>();

  // 1. Copy any unaltered raw or enhanced WAVs from Time Capsule or embeddedSamples
  for (const [k, ab] of capsule.rawSourceSamples.entries()) {
    audioBuffers.set(k, ab);
  }
  for (const [k, ab] of capsule.enhancedAudioSamples.entries()) {
    if (!audioBuffers.has(k)) {
      audioBuffers.set(k, ab);
    }
  }
  if (parsedModel.embeddedSamples) {
    for (const [k, u8] of parsedModel.embeddedSamples.entries()) {
      if (!audioBuffers.has(k)) {
        audioBuffers.set(k, toArrayBufferCopy(u8));
      }
    }
  }

  // 2. Resynthesize `.scape` + `.sphere` pairs into 44.1 kHz PCM16 WAVs when raw WAVs are absent
  const regions = buildNeuronRegions(capsule, parsedModel, createWavResolver(parsedModel, audioBuffers));

  // Determine full preset name vs 11-char Classic MName
  const rawFullName =
    capsule.manifest?.modelName?.trim() ||
    parsedModel.name?.trim() ||
    filename.replace(/\.[^.]+$/, '');
  const classic11Name = rawFullName.slice(0, 11).trim() || 'NEURONMDL';

  const firstSphere = parsedModel.spheres.values().next().value;
  const paramSet =
    capsule.manifest?.processConfig?.parameterSet ??
    parsedModel.inferredParameterSet ??
    firstSphere?.header.parameterSet ??
    0;
  const clampedParamSet = Math.max(0, Math.min(9, Math.round(paramSet)));
  const detectedCategory =
    capsule.manifest?.detectedInstrumentCategory || categoryFromParameterSet(clampedParamSet);

  const formatLabel = capsule.isTimeCapsule
    ? 'Hartmann Neuron / Cápsula del Tiempo (.zip)'
    : parsedModel.neuronikModelJson && parsedModel.scapes.size === 0
      ? 'Neuronik Extended Model (.neuronikmodel / .nmmodel)'
      : 'Hartmann Neuron Model / Bank (.model / NeuronDB)';

  return {
    format: 'neuron_bank',
    formatLabel,
    presetName: rawFullName,
    modelName: classic11Name,
    detectedCategory,
    suggestedParameterSet: clampedParamSet,
    regions,
    audioBuffers,
    description: `Slot #${String(parsedModel.slot).padStart(3, '0')} · ${regions.length} region(s)`,
  };
}

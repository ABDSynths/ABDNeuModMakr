import type { GeneratedModel } from '../../types.ts';
import { createZone } from '../../sessionFactory.ts';
import { parseModelFileSet } from '@abdsynths/shared/formats/neuron';
import { extractTimeCapsuleFromFiles } from '../../timeCapsule.ts';
import type { ModelImportHost } from './types.ts';
import { buildImportedZoneArtifacts } from './legacyZoneBuilder.ts';
import { hydrateImportedSessionAndCapsule } from './sessionHydrator.ts';

/**
 * Imports a legacy Hartmann `.model` file set, a `.zip` package exported by
 * MODELmaker / NeuronDB, or a `.neuronikmodel` v2.1 JSON file.
 */
export async function importModelFiles(
  host: ModelImportHost,
  files: { name: string; buffer: ArrayBuffer }[]
): Promise<GeneratedModel> {
  if (files.length === 0) {
    throw new Error('No model files provided for import');
  }

  let session = host.getSession();
  const defaultSlot = session?.processConfig.modelNumber ?? 1;
  const byteFiles = files.map((f) => ({ name: f.name, data: new Uint8Array(f.buffer) }));
  const extracted = await extractTimeCapsuleFromFiles(byteFiles);

  // S6.7m: never pass unexpanded containers across the vendor boundary.
  const parseInput =
    extracted.modelParseFiles.length > 0 ? extracted.modelParseFiles : extracted.expandedFiles;
  for (const f of parseInput) {
    const ln = f.name.toLowerCase();
    if (ln.endsWith('.zip') || ln.endsWith('.nmpack')) {
      throw new Error(
        `Nested container '${f.name}' was not expanded within caps (possible nested zip-bomb)`
      );
    }
  }
  const bundle = parseModelFileSet(parseInput, defaultSlot);

  const hasEmbeddedSamples = Boolean(
    (bundle.embeddedSamples && bundle.embeddedSamples.size > 0) ||
      extracted.rawSourceSamples.size > 0 ||
      extracted.enhancedAudioSamples.size > 0
  );
  if (
    bundle.scapes.size === 0 &&
    bundle.spheres.size === 0 &&
    !bundle.neuronikModelJson &&
    !extracted.extendedModelJson &&
    !hasEmbeddedSamples
  ) {
    if (bundle.hasMNameOrMapScript) {
      throw new Error(
        'Only MName or map.script selected without the model .scape and .sphere files.\n\n' +
          '• When using "Import Model Files / .zip", select ALL files inside the <NNN>.model (Ctrl+A: MName, map.script, *.scape, *.sphere) or a .zip file.\n' +
          '• Or use "File -> Import Model Folder (<NNN>.model)..." to open the folder directly.'
      );
    }
    throw new Error(
      'No valid model files (.scape, .sphere, .nmmodel) or audio samples found in the selected files.'
    );
  }

  if (bundle.embeddedSamples) {
    for (const [sName, sBytes] of bundle.embeddedSamples.entries()) {
      const copy = new Uint8Array(sBytes.byteLength);
      copy.set(sBytes);
      try {
        host.registerSampleBuffer(sName, copy.buffer);
      } catch {
        // ignore non-decodable embedded file
      }
    }
  }

  for (const [rawName, rawBuf] of extracted.rawSourceSamples.entries()) {
    try {
      host.registerSampleBuffer(rawName, rawBuf);
    } catch {
      // ignore invalid raw buffer
    }
  }
  for (const [enhName, enhBuf] of extracted.enhancedAudioSamples.entries()) {
    try {
      host.registerSampleBuffer(enhName, enhBuf, { isPromotedEnhanced: true });
    } catch {
      // ignore invalid enhanced buffer
    }
  }

  if (!session) {
    session = await host.ensureSession(bundle.name);
  } else {
    host.pushHistory(`Import Model "${bundle.name}"`);
  }

  const activeZones = bundle.mapScript.activeZones.length > 0
    ? bundle.mapScript.activeZones
    : [createZone(0, 60, 127, '000001.scape')];

  const firstSphere = bundle.spheres.values().next().value;
  const inferredParamSet = firstSphere?.header.parameterSet ?? bundle.inferredParameterSet ?? 0;
  const stickModes = firstSphere?.header.stickModes ?? 16;
  const stickTable = [1, 4, 8, 12, 16, 24, 32, 42, 54, 64];
  const complexityIdx = stickTable.findIndex((s) => s >= stickModes);
  const inferredComplexity = firstSphere !== undefined
    ? (complexityIdx >= 0 ? complexityIdx + 1 : 8)
    : (bundle.inferredComplexity ?? 8);

  const artifacts = buildImportedZoneArtifacts(
    host, bundle, activeZones, inferredParamSet, inferredComplexity
  );
  return hydrateImportedSessionAndCapsule(
    host, session, bundle, extracted, artifacts, inferredParamSet, inferredComplexity
  );
}

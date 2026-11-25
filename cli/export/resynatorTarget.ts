// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Resynator 1 & 2 Neural Target Exporter
// ─────────────────────────────────────────────────────────

import type { ParsedSamplerPreset } from '../../src/core/import/rawSamplerParsers.ts';
import type { Zone, ProcessConfig } from '../../src/core/types.ts';
import { SpectralAnalyzer } from '../../src/core/dsp/SpectralAnalyzer.ts';
import { analyzeSingleZone, type ZoneBinaryPair } from '../../src/core/dsp/PipelineRunner.ts';
import { buildTimeCapsuleZipArchive } from '../../src/core/capsule/zipArchive.ts';
import { createZipArchive, type ZipEntryInput } from '@abdsynths/shared/formats/neuron';
import type { ExportPresetOptions, ExportTargetResult } from './writeTargets.ts';

export async function exportPresetToResynator(
  preset: ParsedSamplerPreset,
  targetFormat: 'model' | 'capsule',
  options: ExportPresetOptions = {}
): Promise<ExportTargetResult> {
  const modelName = options.bankName || preset.presetName || 'NeuralModel';
  const cleanName = modelName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const parameterSet = options.categoryId ?? preset.suggestedParameterSet ?? 7;

  const cfg: ProcessConfig = {
    modelName: cleanName,
    modelNumber: 1,
    parameterSet,
    complexity: 8,
    targetFormat: 'dual',
    extendedMetadata: {
      author: options.author || preset.author || 'ABDSynths',
      description: 'Synthesized via ABDNeuModMakr CLI Neural Pipeline',
    },
  };

  const analyzer = new SpectralAnalyzer();
  const zones: Zone[] = [];
  const zoneBinaries: ZoneBinaryPair[] = [];
  const rawSourceSamples = new Map<string, ArrayBuffer>();

  const regionsToProcess = preset.regions.length > 0
    ? preset.regions
    : [
        {
          id: 'z_0',
          sampleName: 'sample.wav',
          samplePath: 'sample.wav',
          lowKey: 0,
          highKey: 127,
          rootKey: 60,
          lowVel: 1,
          highVel: 127,
          detuneCents: 0,
          volumeDb: 0,
          pan: 0,
          loopMode: 'no_loop' as const,
          loopStart: 0,
          loopEnd: 0,
        },
      ];

  regionsToProcess.forEach((reg, idx) => {
    const sName = reg.sampleName || `sample_${idx}.wav`;
    const wavBuffer = preset.audioBuffers.get(sName) ?? null;
    if (wavBuffer) {
      rawSourceSamples.set(sName, wavBuffer);
    }

    const zone: Zone = {
      id: `z_${idx}`,
      lowKey: reg.lowKey,
      highKey: reg.highKey,
      rootKey: reg.rootKey,
      sampleLow: sName,
      sampleHigh: null,
      detune: reg.detuneCents || 0,
      volume: reg.volumeDb || 0,
      pan: reg.pan || 0,
    };
    zones.push(zone);

    const analyzed = analyzeSingleZone({ zone, wavBuffer }, cfg, analyzer);
    zoneBinaries.push({
      scapeBinary: analyzed.scapeBinary,
      sphereBinary: analyzed.sphereBinary,
    });
  });

  if (targetFormat === 'capsule') {
    // Resynator 2: 5-Layer Time Capsule (.nmpack / .zip)
    const capsuleRes = buildTimeCapsuleZipArchive({
      slot: 1,
      modelName: cleanName,
      processConfig: cfg,
      zones,
      rawSourceSamples,
      classicEnhancedBinaries: zoneBinaries,
      includeTopLevelCompatibility: true,
    });

    return {
      filename: `${cleanName}.nmpack`,
      data: capsuleRes.zipBytes,
      format: 'capsule',
    };
  }

  // Resynator 1: Hartmann Classic .model package
  const entries: ZipEntryInput[] = [
    { path: 'MName', data: cleanName },
    {
      path: 'map.script',
      data: zones.map((z, i) => `${i} ${z.lowKey} ${z.rootKey} ${z.highKey}`).join('\n') + '\n',
    },
  ];

  zoneBinaries.forEach((bin, idx) => {
    const num = String(idx).padStart(6, '0');
    entries.push({ path: `${num}.scape`, data: bin.scapeBinary });
    entries.push({ path: `${num}.sphere`, data: bin.sphereBinary });
  });

  const zipBytes = createZipArchive(entries);

  return {
    filename: `${cleanName}.model.zip`,
    data: zipBytes,
    format: 'model',
  };
}

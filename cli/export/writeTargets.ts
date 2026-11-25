// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Universal Sampler Target Exporter
// ─────────────────────────────────────────────────────────

import type { ParsedSamplerPreset } from '../../src/core/import/rawSamplerParsers.ts';
import type { Session } from '../../src/core/types/session.ts';
import type { Zone } from '../../src/core/types/primitives.ts';
import type { ProcessConfig } from '../../src/core/types/processConfig.ts';
import type { ExtendedRegion } from '../../src/core/types/shared.ts';
import { exportRawSamplerLibrary } from '../../src/core/export/RawSamplerExporter.ts';
import { buildCanonicalAbdbank } from '../../src/core/abdbank/builder.ts';
import { exportPresetToResynator } from './resynatorTarget.ts';
import type { AbdbankSampleEntry, CanonicalBankBuildOptions } from '../../src/core/abdbank/types.ts';
import type { RawExportOptions, RawSamplerFormat } from '../../src/core/export/rawSamplerTypes.ts';

export interface ExportPresetOptions {
  author?: string;
  bankName?: string;
  isDrumKit?: boolean;
  category?: string;
  categoryId?: number;
}

export interface ExportTargetResult {
  filename: string;
  data: Uint8Array;
  format: string;
}

export async function exportPresetToTarget(
  preset: ParsedSamplerPreset,
  targetFormat: string,
  options: ExportPresetOptions = {}
): Promise<ExportTargetResult> {
  const normFormat = targetFormat.toLowerCase().trim();
  const baseName = options.bankName || preset.presetName || 'Preset';

  if (normFormat === 'abdbank') {
    const samples: AbdbankSampleEntry[] = [];
    for (const reg of preset.regions) {
      const buf = preset.audioBuffers.get(reg.sampleName);
      if (buf) {
        samples.push({
          name: reg.sampleName,
          data: new Uint8Array(buf),
          rootKey: reg.rootKey,
          detuneCents: reg.detuneCents,
          loopMode: reg.loopMode === 'loop_continuous' ? 'loop_continuous' : 'no_loop',
          loopStart: reg.loopStart,
          loopEnd: reg.loopEnd,
          lowKey: reg.lowKey,
          highKey: reg.highKey,
          volumeDb: reg.volumeDb,
          pan: reg.pan,
          muteGroup: reg.muteGroup,
        });
      }
    }

    const bankOpts: CanonicalBankBuildOptions = {
      bankName: baseName,
      author: options.author || preset.author || 'ABDSynths',
      isDrumKit: options.isDrumKit,
      category: options.category || preset.detectedCategory,
      categoryId: options.categoryId ?? preset.suggestedParameterSet,
    };

    const res = buildCanonicalAbdbank(samples, bankOpts);
    return {
      filename: `${res.bankId}.abdbank`,
      data: res.zipBytes,
      format: 'abdbank',
    };
  }

  if (normFormat === 'model' || normFormat === 'capsule') {
    return exportPresetToResynator(preset, normFormat, options);
  }

  // Convert to NeuModMakr Session and delegate to exportRawSamplerLibrary
  const session = buildSessionFromPreset(preset, baseName, options.author);
  const rawExportOpts: RawExportOptions = {
    format: normFormat as RawSamplerFormat,
    resolution: 'pcm16',
    sampleRate: 'original',
    normalization: 'none',
    layout: 'folder_samples',
    bankName: baseName,
    author: options.author || preset.author || 'ABDNeuModMakr',
  };

  const rawRes = await exportRawSamplerLibrary(session, rawExportOpts, (name) =>
    preset.audioBuffers.get(name)
  );

  return {
    filename: rawRes.filename,
    data: rawRes.data,
    format: normFormat,
  };
}

function buildSessionFromPreset(
  preset: ParsedSamplerPreset,
  baseName: string,
  author?: string
): Session {
  const extendedRegions: ExtendedRegion[] = preset.regions.map((r, idx) => ({
    id: r.id || `r_${idx}`,
    sampleName: r.sampleName,
    lowKey: r.lowKey,
    highKey: r.highKey,
    rootKey: r.rootKey,
    lowVel: r.lowVel,
    highVel: r.highVel,
    detune: r.detuneCents,
    volume: r.volumeDb,
    pan: r.pan,
    pitchKeytrack: r.pitchKeytrack ?? 100,
    trigger: 'attack',
    keyFadeIn: 0,
    keyFadeOut: 0,
    velFadeIn: 0,
    velFadeOut: 0,
    fadeCurve: 'equal-power',
    loopMode: r.loopMode ?? 'no_loop',
    loopStart: r.loopStart ?? 0,
    loopEnd: r.loopEnd ?? 0,
    loopCrossfadeMs: 0,
  }));

  const zones: Zone[] = preset.regions.map((r, idx) => ({
    id: `z_${idx}`,
    lowKey: r.lowKey,
    highKey: r.highKey,
    rootKey: r.rootKey,
    sampleLow: r.sampleName,
    sampleHigh: null,
    detune: r.detuneCents || 0,
    volume: r.volumeDb || 0,
    pan: r.pan || 0,
  }));

  return {
    id: 's_export',
    name: baseName,
    zones,
    extendedRegions,
    processConfig: {
      modelName: baseName,
      expandedName: baseName,
      parameterSet: preset.suggestedParameterSet || 7,
      extendedMetadata: {
        author: author || preset.author || 'ABDNeuModMakr',
        description: preset.description || 'Exported Sampler Bank',
      },
    } as unknown as ProcessConfig,
    dirty: false,
    createdAt: new Date().toISOString(),
    modifiedAt: new Date().toISOString(),
  };
}

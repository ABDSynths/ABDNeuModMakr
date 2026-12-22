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
import { buildSliceDefaultSequence } from '../../src/core/abdbank/sliceSequenceBuilder.ts';
import { exportPresetToResynator } from './resynatorTarget.ts';
import type { AbdbankSampleEntry, CanonicalBankBuildOptions } from '../../src/core/abdbank/types.ts';
import type { RawExportOptions, RawSamplerFormat } from '../../src/core/export/rawSamplerTypes.ts';
import type { AkpProgram } from '@abdsynths/shared/formats/sampler/AkaiAkpFormat.ts';
import type { Emulator1Preset } from '@abdsynths/shared/formats/sampler/EmuEmulator1Format.ts';
import { assertAkaiSampleRates, buildAkaiS56Block } from '../../src/core/abdbank/akaiS56Bank.ts';
import { buildAkaiS950Block, type AkaiS950ProgramSource } from '../../src/core/abdbank/akaiS950Bank.ts';
import { buildAkaiS3KBlock, type AkaiS3KProgramSource } from '../../src/core/abdbank/akaiS3KBank.ts';
import { buildAkaiZ48Block, type AkaiZ48ProgramSource } from '../../src/core/abdbank/akaiZ48Bank.ts';
import { buildEmuEosBlock } from '../../src/core/abdbank/emuEosBank.ts';
import { buildEmuEmulator1Block } from '../../src/core/abdbank/emuEmulator1Bank.ts';
import { writeAkaiCdImage } from '../../src/core/export/akaiCdWriter.ts';

export interface ExportPresetOptions {
  author?: string;
  bankName?: string;
  isDrumKit?: boolean;
  category?: string;
  categoryId?: number;
  /** Programa .AKP original; habilita el bloque data-only `akaiS56` del manifiesto. */
  akaiProgram?: AkpProgram;
  /** Programa S900/S950 original; habilita el bloque data-only `akaiS950`. */
  akaiS950Program?: AkaiS950ProgramSource;
  /** Programa S3000/.P3 original; habilita el bloque data-only `akaiS3K`. */
  akaiS3KProgram?: AkaiS3KProgramSource;
  /** Descriptor Z4/Z8 `.z48.json`; habilita el bloque data-only `akaiZ48`. */
  akaiZ48Program?: AkaiZ48ProgramSource;
  /** Preset E4/E5/EIII ya parseado; habilita el bloque data-only `eos`. */
  emuEos?: { sourceFormat?: 'e5p1' | 'e4p1' | 'e3b' };
  /** Preset Emulator I ya parseado; habilita el bloque data-only `emulator1`. */
  emuEmulator1?: { sourceFormat?: string };
}

export interface ExportTargetResult {
  filename: string;
  data: Uint8Array;
  format: string;
}

function detectEmuEmulator1(preset: ParsedSamplerPreset): { sourceFormat: string } | undefined {
  const label = `${preset.formatLabel || ''} ${preset.modelName || ''}`;
  if (/emulator\s*(?:i\b|1\b)/i.test(label) && !/emulator\s*(?:ii|iii|iv|x)/i.test(label)) {
    return { sourceFormat: 'e1_hfe' };
  }
  return undefined;
}

function detectEmuEos(preset: ParsedSamplerPreset): { sourceFormat: 'e5p1' | 'e4p1' | 'e3b' } | undefined {
  if (detectEmuEmulator1(preset)) return undefined;
  const label = `${preset.format} ${preset.formatLabel || ''} ${preset.modelName || ''}`;
  if (!/e-?mu|emulator|\beos\b|e[345]b0/i.test(label)) return undefined;
  if (/e5p1|emulator x|proteus x/i.test(label)) return { sourceFormat: 'e5p1' };
  if (/e4p1|eos/i.test(label)) return { sourceFormat: 'e4p1' };
  return { sourceFormat: 'e3b' };
}

export async function exportPresetToTarget(
  preset: ParsedSamplerPreset,
  targetFormat: string,
  options: ExportPresetOptions = {}
): Promise<ExportTargetResult> {
  const normFormat = targetFormat.toLowerCase().trim();
  const baseName = options.bankName || preset.presetName || 'Preset';

  if (normFormat === 'abdbank') {
    const isSliceChain = Boolean(preset.isSliceChain);
    const isDrumKit = options.isDrumKit ?? isSliceChain;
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
          muteGroup: reg.muteGroup ?? (isSliceChain ? 1 : 0),
        });
      }
    }

    const defaultSequence = isDrumKit && isSliceChain && preset.sliceFrames?.length
      ? buildSliceDefaultSequence({
          sliceFrames: preset.sliceFrames,
          totalFrames: preset.totalFrames,
          sampleRate: preset.sampleRate,
          sourceBpm: preset.sourceBpm,
          midiNotes: preset.regions.map((r) => r.lowKey),
        })
      : undefined;

    const emuEmulator1 = options.emuEmulator1 ?? detectEmuEmulator1(preset);
    const emuEos = emuEmulator1 ? undefined : (options.emuEos ?? detectEmuEos(preset));
    const emulator1Preset = preset as Emulator1Preset;
    const bankSeqs = Array.isArray(emulator1Preset.bankSequences) ? emulator1Preset.bankSequences : [];
    const hasDataExtra = Boolean(emuEmulator1 || emuEos || options.akaiProgram || options.akaiS950Program
      || options.akaiS3KProgram || options.akaiZ48Program || bankSeqs.length > 0);
    const bankOpts: CanonicalBankBuildOptions = {
      bankName: baseName,
      author: options.author || preset.author || 'ABDSynths',
      compatibleEngines: emuEmulator1
        ? ['emulator1_synth', 'structured_rompler']
        : undefined,
      targetHardwareFamily: emuEmulator1
        ? 'E-mu Emulator I (1981) Clean-Room Compatible'
        : emuEos
          ? 'E-mu EOS / E5B0 Clean-Room Compatible'
        : options.akaiS950Program
          ? 'Akai S900/S950 Clean-Room Compatible'
          : options.akaiS3KProgram
            ? 'Akai S2000/S3000XL Clean-Room Compatible'
            : options.akaiZ48Program
              ? 'Akai Z4/Z8/MPC4000 Clean-Room Compatible'
              : options.akaiProgram
                ? 'Akai S5000 / S6000 Clean-Room Compatible'
                : undefined,
      isDrumKit,
      defaultSequence,
      category: options.category || preset.detectedCategory,
      categoryId: options.categoryId ?? preset.suggestedParameterSet,
      manifestExtra: hasDataExtra
        ? ({ sampleNameToWaveId }) => {
            const extra: Record<string, unknown> = {};
            if (emuEmulator1)
              extra.emulator1 = buildEmuEmulator1Block(preset, sampleNameToWaveId, emuEmulator1.sourceFormat ?? 'e1_hfe');
            if (emuEos)
              extra.eos = buildEmuEosBlock(preset, sampleNameToWaveId, emuEos.sourceFormat ?? 'e5p1');
            if (options.akaiProgram || options.akaiS950Program || options.akaiS3KProgram || options.akaiZ48Program)
              assertAkaiSampleRates(preset.audioBuffers);
            if (options.akaiProgram)
              extra.akaiS56 = buildAkaiS56Block(options.akaiProgram, sampleNameToWaveId);
            if (options.akaiS950Program)
              extra.akaiS950 = buildAkaiS950Block(options.akaiS950Program, sampleNameToWaveId);
            if (options.akaiS3KProgram)
              extra.akaiS3K = buildAkaiS3KBlock(options.akaiS3KProgram, sampleNameToWaveId);
            if (options.akaiZ48Program)
              extra.akaiZ48 = buildAkaiZ48Block(options.akaiZ48Program, sampleNameToWaveId);
            if (bankSeqs.length > 0) {
              extra.sequences = bankSeqs.map((s) => ({
                id: s.id, name: s.name, bpm: s.bpm, ppq: s.ppq, bars: s.bars,
                partKind: s.partKind, notes: s.notes, midiPath: `sequences/${s.id}.mid`,
              }));
            }
            return extra;
          }
        : undefined,
      extraEntries: bankSeqs.length > 0
        ? bankSeqs.map((s) => ({ path: `sequences/${s.id}.mid`, data: s.midiBytes }))
        : undefined,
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

  if (normFormat === 'akai-cd') {
    const sampleMap = new Map<string, { name: string; pcm16: Int16Array; sampleRate: 22050 | 44100; rootNote: number }>();
    for (const reg of preset.regions) {
      if (!sampleMap.has(reg.sampleName)) {
        const buf = preset.audioBuffers.get(reg.sampleName);
        const pcm16 = buf ? new Int16Array(buf) : new Int16Array(0);
        sampleMap.set(reg.sampleName, {
          name: reg.sampleName,
          pcm16,
          sampleRate: preset.sampleRate === 22050 ? 22050 : 44100,
          rootNote: reg.rootKey,
        });
      }
    }
    const samples = [...sampleMap.values()];
    const programs = [
      {
        name: baseName,
        keygroups: [
          {
            zones: preset.regions.map((reg) => ({
              sample: reg.sampleName,
              lowVelocity: reg.lowVel,
              highVelocity: reg.highVel,
            })),
          },
        ],
      },
    ];
    const image = writeAkaiCdImage({ volumeName: baseName, programs, samples, target: 's1000' });
    return { filename: `${baseName}.akai-cd.img`, data: image, format: 'akai-cd' };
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

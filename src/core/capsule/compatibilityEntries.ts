// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Time Capsule top-level compatibility entries
// (`Models/`, `Sounds/`, `Modern/`, `Samples/`)
// ─────────────────────────────────────────────────────────

import {
  createSoundPresetForModel,
  serializeCanonicalMapScript,
  serializeMName,
  serializeSoundScript,
  serializeStickRec,
  type ZipEntryInput,
} from '@abdsynths/shared/formats/neuron';
import { basename } from '../pathUtils.ts';
import type { CapsuleBuildContext } from './buildContext.ts';
import type { TimeCapsuleBuildInput } from './types.ts';

export function buildCompatibilityEntries(
  input: TimeCapsuleBuildInput,
  ctx: CapsuleBuildContext
): ZipEntryInput[] {
  const entries: ZipEntryInput[] = [];
  if (input.includeTopLevelCompatibility === false) {
    return [];
  }

  const classicBins = input.classicEnhancedBinaries ?? [];
  const target = input.processConfig.targetFormat ?? 'dual';

  if (target === 'dual' || target === 'legacy-neuron') {
    const modelPrefix = `Models/${ctx.slotStr}.model`;
    entries.push({
      path: `${modelPrefix}/MName`,
      data: serializeMName(ctx.legacyMName),
    });
    entries.push({
      path: `${modelPrefix}/map.script`,
      data: serializeCanonicalMapScript(input.zones, input.mapScriptVersion),
    });
    for (let i = 0; i < classicBins.length; i++) {
      const srcPrefix = String(i + 1).padStart(6, '0');
      entries.push({
        path: `${modelPrefix}/${srcPrefix}.scape`,
        data: classicBins[i].scapeBinary,
      });
      entries.push({
        path: `${modelPrefix}/${srcPrefix}.sphere`,
        data: classicBins[i].sphereBinary,
      });
    }

    const soundPrefix = `Sounds/${ctx.slotStr}.sound`;
    const soundPreset = createSoundPresetForModel({
      name: ctx.fullName.slice(0, 16),
      r1ModelIndex: ctx.slot,
    });
    if (input.soundParameterOverrides) {
      for (const [k, v] of Object.entries(input.soundParameterOverrides)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          soundPreset.values.set(k, v);
        }
      }
    }
    entries.push({
      path: `${soundPrefix}/sound.script`,
      data: serializeSoundScript(soundPreset),
    });
    entries.push({
      path: `${soundPrefix}/sound.stickrec`,
      data: serializeStickRec([]),
    });
  }

  if (target === 'dual' || target === 'modern-neural') {
    const safeFileSlug = ctx.fullName.replace(/[^A-Za-z0-9_-]+/g, '_') || 'Model';
    entries.push({
      path: `Modern/${ctx.slotStr}_${safeFileSlug}.nmmodel`,
      data: ctx.nmModelJson,
    });

    // Also include active zone samples under Samples/ when in extended workingMode
    if (input.processConfig.workingMode === 'extended') {
      const sampleSet = new Map<string, ArrayBuffer>();
      if (input.enhancedAudioSamples) {
        for (const [k, v] of input.enhancedAudioSamples.entries()) {
          sampleSet.set(k, v);
        }
      }
      if (input.rawSourceSamples) {
        for (const [k, v] of input.rawSourceSamples.entries()) {
          if (!sampleSet.has(k)) sampleSet.set(k, v);
        }
      }
      for (const [sName, ab] of sampleSet.entries()) {
        const cleanName = basename(sName) || sName;
        entries.push({
          path: `Samples/${cleanName}`,
          data: new Uint8Array(ab),
        });
      }
    }
  }

  return entries;
}

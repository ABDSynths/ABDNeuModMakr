// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Inspect Command Handler
// ─────────────────────────────────────────────────────────

import { existsSync } from 'node:fs';
import { extname } from 'node:path';
import type { ParsedCliArgs } from '../args.ts';
import { EXIT_CODES } from '../schema/exitCodes.ts';
import { reporter } from '../render/reporter.ts';
import { readFileToExactBuffer } from '../intake/fsUtils.ts';
import { inspectAbdbankBytes } from '../../src/core/abdbank/reader.ts';
import { loadSamplerInput } from '../intake/loadInput.ts';
import { describeSfPackPasswordError, resolveSfPackPassword } from '../intake/sfpackPassword.ts';

export async function handleInspectCommand(args: ParsedCliArgs): Promise<number> {
  const file = args.positionals[1];
  if (!file) {
    reporter.error('Missing required <file> argument. Run: nmm inspect <file>');
    return EXIT_CODES.INVALID_ARGUMENTS;
  }

  if (!existsSync(file)) {
    reporter.error(`File not found: '${file}'`);
    return EXIT_CODES.IO_ERROR;
  }

  const ext = extname(file).toLowerCase();
  const programIdx = typeof args.options['program'] === 'number' ? args.options['program'] : 0;

  if (ext === '.abdbank') {
    const raw = readFileToExactBuffer(file);
    const summary = await inspectAbdbankBytes(new Uint8Array(raw));

    if (args.json) {
      reporter.json(summary);
      return EXIT_CODES.SUCCESS;
    }

    reporter.header(`Canonical Soundbank Inspection: ${summary.bankName}`);
    console.log(`Format ID:        ${summary.formatId} (schema v${summary.schemaVersion})`);
    console.log(`Target Hardware:  ${summary.targetHardwareFamily || 'Roland MC-303 / JV Series'}`);
    console.log(`Author:           ${summary.author || 'ABDSynths'}`);
    console.log(`Wave Pool Count:  ${summary.wavePoolCount}`);
    console.log(`Tones Count:      ${summary.tonesCount}`);
    console.log(`Drum Kits Count:  ${summary.drumKitsCount}`);

    if (summary.tones.length > 0) {
      console.log('\nTones:');
      const headers = ['ID', 'Name', 'Category', 'Partials'];
      const rows = summary.tones.map((t) => [t.id, t.name, t.category || '-', String(t.partialsCount)]);
      reporter.table(headers, rows);
    }

    if (summary.drumKits.length > 0) {
      console.log('\nDrum Kits:');
      const headers = ['ID', 'Name', 'Key Slots'];
      const rows = summary.drumKits.map((k) => [k.id, k.name, String(k.slotCount)]);
      reporter.table(headers, rows);
    }

    return EXIT_CODES.SUCCESS;
  }

  // Universal sampler / audio format inspection
  const passwordRes = resolveSfPackPassword(args.options);
  if (!passwordRes.ok) {
    reporter.error(passwordRes.message);
    return passwordRes.exitCode;
  }

  let preset: Awaited<ReturnType<typeof loadSamplerInput>>;
  try {
    preset = await loadSamplerInput(file, programIdx, undefined, passwordRes.password);
  } catch (error) {
    const passwordError = describeSfPackPasswordError(file, error);
    if (!passwordError) throw error;
    reporter.error(passwordError.message);
    return passwordError.exitCode;
  }

  if (args.json) {
    reporter.json({
      format: preset.format,
      formatLabel: preset.formatLabel,
      presetName: preset.presetName,
      modelName: preset.modelName,
      category: preset.detectedCategory,
      parameterSet: preset.suggestedParameterSet,
      regionCount: preset.regions.length,
      sampleBufferCount: preset.audioBuffers.size,
      author: preset.author,
      regions: preset.regions,
    });
    return EXIT_CODES.SUCCESS;
  }

  reporter.header(`Sampler Preset Inspection: ${preset.presetName}`);
  console.log(`Source Format:    ${preset.formatLabel || preset.format}`);
  console.log(`Detected Timbre:  ${preset.detectedCategory} (Hartmann Set #${preset.suggestedParameterSet})`);
  console.log(`Total Regions:    ${preset.regions.length}`);
  console.log(`Sample Audio:     ${preset.audioBuffers.size} audio buffers`);
  if (preset.author) console.log(`Author:           ${preset.author}`);

  if (args.options['verbose'] && preset.regions.length > 0) {
    console.log('\nZone & Region Map:');
    const headers = ['Sample', 'Keys', 'Root', 'Vel', 'Detune', 'Loop Mode', 'Loop Range'];
    const rows = preset.regions.map((r) => [
      r.sampleName,
      `${r.lowKey}..${r.highKey}`,
      String(r.rootKey),
      `${r.lowVel}..${r.highVel}`,
      r.detuneCents ? `${r.detuneCents}c` : '0',
      r.loopMode,
      r.loopMode !== 'no_loop' ? `${r.loopStart}..${r.loopEnd}` : '-',
    ]);
    reporter.table(headers, rows);
  } else if (preset.regions.length > 0) {
    console.log(`\n(Use --verbose to inspect detailed zone map for all ${preset.regions.length} regions)`);
  }

  return EXIT_CODES.SUCCESS;
}

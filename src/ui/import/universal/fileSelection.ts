// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal Import: file selection preflight
// ─────────────────────────────────────────────────────────

import type { ParsedSamplerPreset } from '../../../core/import/rawSamplerParsers.ts';
import { withSfPackPassword } from '../sfPackPassword.ts';
import { bridgeClient } from '../../../core/bridge/BridgeClient.ts';
import { applyInspectionError, applyPreflightResult } from './inspectionState.ts';
import { handleNeuronBankInput } from './neuronBankFlow.ts';
import { handleZipProgramSelection } from './zipProgramFlow.ts';
import type { ImportModalHost } from './types.ts';

const PROGRAM_FILE_RE =
  /\.(xpm|xty|xtd|adv|exs|fxp|talsmpl|txprog|kmp|akp|exb|e4b|esi|s3p|sxt|dwp|pgm|set)$/i;
const AUDIO_FILE_RE = /\.(wav|aif|aiff|aifc|flac|mp3|ogg|oga|m4a|aac|opus|webm|caf|ncw)$/i;
const SIBLING_SAMPLE_RE =
  /\.(wav|aif|aiff|aifc|flac|mp3|ogg|oga|m4a|aac|opus|webm|caf|ncw|ksf)$/i;
const KONTAKT_RE = /\.(nki|nkm|nkx|nksn|nkc|nkr)$/i;
const REX_RE = /\.(rx2|rex|rcy)$/i;

export async function handleFileSelection(
  host: ImportModalHost,
  selectedFile: File,
  allFiles: FileList | File[]
): Promise<void> {
  const importers = host.context.importers;
  const media = host.context.media;

  // Fase 31 + 32.4: a program file dropped together with its WAVs/.KSFs is the primary file
  const primaryProgFile = Array.from(allFiles).find((f) => PROGRAM_FILE_RE.test(f.name));
  const file = primaryProgFile ?? selectedFile;
  const filename = file.name;

  // If multiple raw audio files are dropped, offer standard audio batch import
  const isAudioOnly = Array.from(allFiles).every((f) => AUDIO_FILE_RE.test(f.name));
  if (isAudioOnly && allFiles.length > 1 && host.context.onImportRawAudioFiles) {
    host.close();
    host.context.onImportRawAudioFiles(allFiles);
    return;
  }

  host.isInspecting = true;
  host.inspectionError = null;
  host.render();

  try {
    const buffer = await file.arrayBuffer();
    host.rawFileBuffer = buffer;
    host.rawFilename = filename;

    // Fase 28: early Kontakt DRM preflight — never crash on protected libraries
    if (KONTAKT_RE.test(filename)) {
      const diag = media.inspectKontaktFile(filename, new Uint8Array(buffer));
      if (!diag.importable) {
        host.isInspecting = false;
        host.inspectionError = `${diag.message} Recommended path: ${diag.conversionGuide.join(' ')}`;
        host.render();
        return;
      }
    }

    let decodedWavBuffer: ArrayBuffer | undefined;
    if (REX_RE.test(filename) && bridgeClient.isConnected()) {
      try {
        const res = await bridgeClient.decodeRx2Audio(buffer, filename);
        decodedWavBuffer = res.wavBuffer;
      } catch (e) {
        console.warn('Bridge REX2 decode failed:', e);
      }
    }

    // Fase 35.1: Hartmann Neuron / Neuronik bank & model container detection
    const allNames = Array.from(allFiles).map((f) => f.name);
    if (importers.isNeuronBankOrModelInput(filename, buffer, allNames)) {
      await handleNeuronBankInput(host, filename, buffer, allFiles, file);
      return;
    }

    let preset: ParsedSamplerPreset;
    if (primaryProgFile) {
      // Sibling WAVs / KSFs selected alongside the program file are resolved by sample name
      const siblings = new Map<string, Uint8Array>();
      for (const f of Array.from(allFiles)) {
        if (SIBLING_SAMPLE_RE.test(f.name)) {
          siblings.set(f.name, new Uint8Array(await f.arrayBuffer()));
        }
      }
      const parsed = await withSfPackPassword((password) =>
        importers.parseUniversalSamplerCapped(filename, buffer, siblings, undefined, undefined, password)
      );
      if (!parsed.ok) {
        host.isInspecting = false;
        host.render();
        return;
      }
      preset = parsed.value;
    } else {
      const opened = await handleZipProgramSelection(host, filename, buffer, decodedWavBuffer);
      if (opened) return;
      const parsed = await withSfPackPassword((password) =>
        importers.parseUniversalSamplerCapped(filename, buffer, decodedWavBuffer, undefined, undefined, password)
      );
      if (!parsed.ok) {
        host.isInspecting = false;
        host.render();
        return;
      }
      preset = parsed.value;
    }

    const report = importers.analyzeImportPreflight(preset, host.context.getCurrentWorkingMode());
    applyPreflightResult(host, preset, report);
    host.isInspecting = false;
    host.render();
  } catch (err) {
    applyInspectionError(host, err);
  }
}

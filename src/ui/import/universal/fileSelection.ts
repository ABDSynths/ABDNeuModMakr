// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal Import: file selection preflight
// ─────────────────────────────────────────────────────────

import { askSfPackPassword, withSfPackPassword } from '../sfPackPassword.ts';
import {
  preflightFailureText,
  preflightFileBeforeRead,
} from '../../../core/import/preflightGate.ts';
import { getAppLocale } from '../../../core/i18n.ts';
import { bridgeClient } from '../../../core/bridge/BridgeClient.ts';
import {
  applyInspectionError,
  applyInspectionFailure,
  applyPreflightResult,
  applySfPackPasswordFailure,
} from './inspectionState.ts';
import { handleNeuronBankInput } from './neuronBankFlow.ts';
import { handleZipProgramSelection } from './zipProgramFlow.ts';
import {
  collectImportSiblings,
  pairedBinName as findPairedBin,
} from '../../../core/import/rawSampler/akaiCue.ts';
import type { ImportModalHost } from './types.ts';
import {
  KONTAKT_FILE_RE,
  PROGRAM_FILE_RE,
  REX_FILE_RE,
  isSupportedAudioFileName,
} from '../../../core/import/importFileTypes.ts';

export async function handleFileSelection(
  host: ImportModalHost,
  selectedFile: File,
  allFiles: FileList | File[]
): Promise<void> {
  const importers = host.context.importers;
  const media = host.context.media;

  // Fase 31 + 32.4: a program file dropped together with its WAVs/.KSFs is the primary file
  const primaryProgFile = Array.from(allFiles).find((f) => PROGRAM_FILE_RE.test(f.name));
  // Un .cue seleccionado es la hoja de su .bin: el primario es el .bin.
  const allNames = Array.from(allFiles).map((f) => f.name);
  const pairedBinFile = /\.cue$/i.test(selectedFile.name)
    ? findPairedBin(selectedFile.name, allNames)
    : undefined;
  const pairedBin = pairedBinFile
    ? Array.from(allFiles).find((f) => f.name === pairedBinFile)
    : undefined;
  const file = primaryProgFile ?? pairedBin ?? selectedFile;
  const filename = file.name;

  // If multiple raw audio files are dropped, offer standard audio batch import
  const isAudioOnly = Array.from(allFiles).every((f) => isSupportedAudioFileName(f.name));
  if (isAudioOnly && allFiles.length > 1 && host.context.onImportRawAudioFiles) {
    host.close();
    host.context.onImportRawAudioFiles(allFiles);
    return;
  }

  host.isInspecting = true;
  host.inspectionError = null;
  host.render();

  try {
    // Preflight: tipo y tamaño con metadatos + 64 bytes, antes de leer el resto.
    const preflight = await preflightFileBeforeRead(file);
    if (!preflight.ok) {
      applyInspectionFailure(host, preflightFailureText(preflight));
      return;
    }
    // Un .sfpack cifrado se detecta en la cabecera: la contraseña se pide
    // antes de reservar el buffer completo.
    let prefetchedPassword: string | undefined;
    if (preflight.encryptedSfPack) {
      const entered = await askSfPackPassword(false);
      if (entered === null) {
        applySfPackPasswordFailure(host, 'cancelled', getAppLocale() === 'es');
        return;
      }
      prefetchedPassword = entered;
    }

    const buffer = await file.arrayBuffer();
    host.rawFileBuffer = buffer;
    host.rawFilename = filename;

    // Fase 28: early Kontakt DRM preflight — never crash on protected libraries
    if (KONTAKT_FILE_RE.test(filename)) {
      const diag = media.inspectKontaktFile(filename, new Uint8Array(buffer));
      if (!diag.importable) {
        host.isInspecting = false;
        host.inspectionError = `${diag.message} Recommended path: ${diag.conversionGuide.join(' ')}`;
        host.render();
        return;
      }
    }

    let decodedWavBuffer: ArrayBuffer | undefined;
    if (REX_FILE_RE.test(filename) && bridgeClient.isConnected()) {
      try {
        const res = await bridgeClient.decodeRx2Audio(buffer, filename);
        decodedWavBuffer = res.wavBuffer;
      } catch (e) {
        console.warn('Bridge REX2 decode failed:', e);
      }
    }

    // Fase 35.1: Hartmann Neuron / Neuronik bank & model container detection
    if (importers.isNeuronBankOrModelInput(filename, buffer, allNames)) {
      await handleNeuronBankInput(host, filename, buffer, allFiles, file);
      return;
    }

    // Siblings solo donde ya se usaban: fichero de programa primario (WAVs/
    // KSFs) o un .bin con su .cue. El resto (audio, Kontakt, .sf2) conserva
    // su ruta sin mapa para no alterar la resolución de samples.
    const { siblings, binWithCue } = await collectImportSiblings(
      filename,
      Array.from(allFiles)
    );

    let source: Map<string, Uint8Array> | ArrayBuffer | undefined = decodedWavBuffer;
    if (primaryProgFile) {
      source = siblings;
    } else if (binWithCue) {
      if (await handleZipProgramSelection(host, filename, buffer, decodedWavBuffer, siblings)) {
        return;
      }
      source = siblings;
    } else if (await handleZipProgramSelection(host, filename, buffer, decodedWavBuffer)) {
      return;
    }

    // Un .sfpack cifrado solo lee la contraseña en la 6.ª posición del vendor.
    const parsed = await withSfPackPassword((password) =>
      importers.parseUniversalSamplerCapped(
        filename,
        buffer,
        source,
        undefined,
        undefined,
        password ?? prefetchedPassword
      )
    );
    if (!parsed.ok) {
      applySfPackPasswordFailure(host, parsed.reason, getAppLocale() === 'es');
      return;
    }
    const preset = parsed.value;

    const report = importers.analyzeImportPreflight(preset, host.context.getCurrentWorkingMode());
    applyPreflightResult(host, preset, report);
    host.isInspecting = false;
    host.render();
  } catch (err) {
    applyInspectionError(host, err);
  }
}

// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AxionikDB Model Load Pipeline Op
// Reads Time Capsule files from AxionikDB (via BridgeClient or
// injectable reader for tests) and hydrates the live session
// with Undo history safety and explicit error propagation.
// ─────────────────────────────────────────────────────────

import type { GeneratedModel, Session } from '../types.ts';
import type { PipelineContext } from './types.ts';
import {
  bridgeClient,
  type AxionikReadModelResult,
} from '../bridge/BridgeClient.ts';
import { decodeBridgeFileEntry } from '../bridge/bridgeAxionikRead.ts';
import { importModelFiles, loadBank } from './importOps.ts';
import { persistToLocalStorage } from './persistenceOps.ts';

export type AxionikModelReader = (
  libraryPath: string,
  slug: string,
  sublibrary: string
) => Promise<AxionikReadModelResult>;

export interface LoadAxionikModelOptions {
  libraryPath: string;
  slug: string;
  sublibrary?: string;
  displayName?: string;
  reader?: AxionikModelReader;
}

export interface LoadAxionikModelResult {
  session: Session;
  model: GeneratedModel;
  filesLoaded: number;
}

/**
 * Loads an AxionikDB capsule into the active editor session.
 * Decodes and validates files before `importModelFiles` mutates session/history.
 */
export async function loadAxionikModel(
  ctx: PipelineContext,
  options: LoadAxionikModelOptions
): Promise<LoadAxionikModelResult> {
  const targetSublibrary = options.sublibrary ?? 'Default';
  const reader: AxionikModelReader =
    options.reader ??
    ((libPath, slug, sublib) => bridgeClient.readAxionikModel(libPath, slug, sublib));

  const res = await reader(options.libraryPath, options.slug, targetSublibrary);
  if (!Array.isArray(res.files) || res.files.length === 0) {
    throw new Error(`AxionikDB model "${options.slug}" returned no readable files.`);
  }

  const decodedFiles = res.files.map((entry) => decodeBridgeFileEntry(entry));
  const model = await importModelFiles(ctx, decodedFiles);

  const session = ctx.state.session;
  if (!session) {
    throw new Error(`AxionikDB model "${options.slug}" did not produce an active session.`);
  }

  const effectiveSublib =
    options.sublibrary ||
    res.sublibrary ||
    session.processConfig.sublibrary ||
    'Default';

  session.axionikSlug = options.slug;
  session.processConfig.sublibrary = effectiveSublib;
  if (!session.name && options.displayName) {
    session.name = options.displayName;
  }

  model.slug = options.slug;
  model.sublibrary = effectiveSublib;
  model.path = res.folder || model.path;

  ctx.state.bank.upsertModel(model);
  ctx.state.bank.persistBank();
  persistToLocalStorage(ctx);

  ctx.emit({ type: 'session-changed', session });
  const bank = await loadBank(ctx);
  ctx.emit({ type: 'bank-updated', bank });

  return {
    session,
    model,
    filesLoaded: decodedFiles.length,
  };
}

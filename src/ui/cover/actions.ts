// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AI Cover Artwork: acciones (generar, prompt, descarga)
// ─────────────────────────────────────────────────────────

import {
  buildAcousticArtworkPrompt,
  enhancePromptWithByokLlm,
  generateModelArtwork,
  type ArtworkProvider,
} from '../../core/ai/ModelArtworkGenerator.ts';
import { cloudByokClient } from '../../core/ai/CloudByokClient.ts';
import type { AiActionDeclaration } from '../../core/ai/honesty/types.ts';
import { sanitizeFileName } from '../../core/pathUtils.ts';
import type { ModelCoverArtwork } from '../../core/types.ts';
import { confirmDialog, toast } from '../notify.ts';
import { readCoverContext } from './contextSummary.ts';
import { resolveGenerateDeclaration, resolveLlmPromptDeclaration } from './declarations.ts';
import type { CoverModalHost } from './types.ts';

/** Consentimiento explícito antes de ejecutar el fallback declarado por honestidad IA. */
async function confirmFallback(declaration: AiActionDeclaration): Promise<boolean> {
  return confirmDialog(declaration.consentMessage, {
    title: declaration.consentTitle,
    confirmLabel: declaration.consentConfirmLabel,
    cancelLabel: 'Cancelar',
  });
}

export async function generateArtwork(host: CoverModalHost): Promise<void> {
  if (host.isGenerating) return;

  const declaration = resolveGenerateDeclaration(host.selectedProvider);
  let effectiveProvider: ArtworkProvider = host.selectedProvider;
  if (declaration.requiresFallbackConsent) {
    if (!(await confirmFallback(declaration))) return;
    effectiveProvider = 'procedural';
  }

  const summary = readCoverContext(host);
  host.isGenerating = true;
  host.generationError = null;
  host.generationStatusText =
    effectiveProvider === 'procedural'
      ? 'Rendering mathematical procedural spectrogram...'
      : `Connecting to ${effectiveProvider}...`;
  host.render();

  const result = await generateModelArtwork({
    modelName: summary.modelName,
    expandedName: summary.expandedName,
    parameterSet: summary.parameterSet,
    category: summary.category,
    sampleNames: summary.sampleNames,
    style: host.selectedStyle,
    customPrompt: host.customPrompt,
    provider: effectiveProvider,
  });

  host.isGenerating = false;
  if (result.success && result.coverArtwork) {
    host.currentArtwork = result.coverArtwork;
    host.generationError = null;
    toast(`Artwork generated successfully in ${(result.generationTimeMs / 1000).toFixed(2)}s`, 'success');
  } else {
    host.generationError = result.error || 'Failed to generate artwork.';
    toast(`Artwork generation error: ${host.generationError}`, 'error');
  }
  host.render();
}

export async function enhancePrompt(host: CoverModalHost): Promise<void> {
  const declaration = resolveLlmPromptDeclaration();
  const summary = readCoverContext(host);
  const promptSeed =
    host.customPrompt.trim() ||
    buildAcousticArtworkPrompt({
      modelName: summary.modelName,
      category: summary.category,
      parameterSet: summary.parameterSet,
      sampleNames: summary.sampleNames,
      style: host.selectedStyle,
    });

  if (declaration.requiresFallbackConsent) {
    if (!(await confirmFallback(declaration))) return;

    host.customPrompt = `${promptSeed}, tactile spectral resonance, volumetric harmonic ridges, precision studio micro-detail, high-contrast acoustic geometry`;
    toast('Prompt enriquecido con la plantilla descriptiva acústica local.', 'info');
    host.render();
    return;
  }

  host.isEnhancingPrompt = true;
  host.render();
  try {
    const enhanced = await enhancePromptWithByokLlm(
      promptSeed,
      summary.modelName,
      summary.category,
      `Set ${summary.parameterSet + 1}`
    );
    host.customPrompt = enhanced;
    const activeProvider = cloudByokClient.getFirstAvailableTextProvider();
    toast(`Prompt enriched with ${String(activeProvider).toUpperCase()} acoustic descriptors.`, 'success');
  } catch (err) {
    toast(`Failed to enrich prompt: ${String(err)}`, 'error');
  } finally {
    host.isEnhancingPrompt = false;
    host.render();
  }
}

export function downloadArtwork(host: CoverModalHost, artwork: ModelCoverArtwork): void {
  const slug = sanitizeFileName((host.context.getConfig().modelName || 'cover').toLowerCase(), 'cover');
  const anchor = document.createElement('a');
  anchor.href = artwork.webpDataUrl;
  anchor.download = `${slug}_cover_512x512.webp`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  toast(`Downloaded "${slug}_cover_512x512.webp"`, 'info');
}

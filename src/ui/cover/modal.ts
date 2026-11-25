// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AI Cover Artwork: orquestador del ciclo de vida
// ─────────────────────────────────────────────────────────

import { buildAcousticArtworkPrompt } from '../../core/ai/ModelArtworkGenerator.ts';
import type { ArtworkProvider, ArtworkStylePreset } from '../../core/ai/ModelArtworkGenerator.ts';
import { getAppLocale } from '../../core/i18n.ts';
import type { ModelCoverArtwork } from '../../core/types.ts';
import { createModalFocusTrap, type FocusTrap } from '../modalFocusTrap.ts';
import { bindCoverEvents } from './bindEvents.ts';
import { readCoverContext } from './contextSummary.ts';
import { detectPreferredProvider } from './providerKeyStatus.ts';
import { renderModalShell } from './renderShell.ts';
import type { AiCoverGeneratorModalContext, CoverContextSummary, CoverModalHost } from './types.ts';

export class AiCoverGeneratorModal implements CoverModalHost {
  readonly context: AiCoverGeneratorModalContext;
  backdropEl: HTMLElement | null = null;
  focusTrap: FocusTrap | null = null;

  selectedStyle: ArtworkStylePreset = 'cyberpunk';
  selectedProvider: ArtworkProvider;
  customPrompt = '';
  currentArtwork: ModelCoverArtwork | null = null;
  isGenerating = false;
  isEnhancingPrompt = false;
  generationError: string | null = null;
  generationStatusText = '';

  constructor(context: AiCoverGeneratorModalContext) {
    this.context = context;
    this.selectedProvider = detectPreferredProvider();
  }

  public open(): void {
    const config = this.context.getConfig();
    this.currentArtwork = config.coverArtwork ?? null;
    this.generationError = null;
    this.customPrompt = '';
    this.render();
  }

  public close(): void {
    if (this.focusTrap) {
      this.focusTrap.deactivate();
      this.focusTrap = null;
    }
    if (this.backdropEl) {
      this.backdropEl.remove();
      this.backdropEl = null;
    }
  }

  public isOpen(): boolean {
    return Boolean(this.backdropEl);
  }

  public render(): void {
    const summary = readCoverContext(this);
    const contextSummary: CoverContextSummary = {
      ...summary,
      promptText: buildAcousticArtworkPrompt({
        modelName: summary.modelName,
        expandedName: summary.expandedName,
        parameterSet: summary.parameterSet,
        category: summary.category,
        sampleNames: summary.sampleNames,
        style: this.selectedStyle,
        customPrompt: this.customPrompt,
      }),
    };

    if (!this.backdropEl) {
      this.backdropEl = document.createElement('div');
      this.backdropEl.className = 'nmm-modal-backdrop ai-cover-modal-backdrop';
      document.body.appendChild(this.backdropEl);

      this.backdropEl.addEventListener('click', (e) => {
        if (e.target === this.backdropEl && !this.isGenerating) this.close();
      });
    }

    const isEs = getAppLocale() === 'es';
    this.backdropEl.innerHTML = renderModalShell(this, isEs, contextSummary);

    if (!this.focusTrap && this.backdropEl) {
      this.focusTrap = createModalFocusTrap(this.backdropEl, {
        onEscape: () => {
          if (!this.isGenerating) this.close();
        },
        initialFocusSelector: '#btn-ai-cover-generate',
      });
      this.focusTrap.activate();
    }

    bindCoverEvents(this);
  }
}

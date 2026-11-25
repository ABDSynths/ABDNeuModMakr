// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AI Cover Artwork: bindings DOM
// ─────────────────────────────────────────────────────────

import { ARTWORK_STYLES } from '../../core/ai/ModelArtworkGenerator.ts';
import { toast } from '../notify.ts';
import { downloadArtwork, enhancePrompt, generateArtwork } from './actions.ts';
import { ARTWORK_PROVIDERS } from './providers.ts';
import type { CoverModalHost } from './types.ts';

export function bindCoverEvents(host: CoverModalHost): void {
  const root = host.backdropEl;
  if (!root) return;

  const closeIfIdle = (): void => {
    if (!host.isGenerating) host.close();
  };
  for (const selector of ['#btn-ai-cover-close', '#btn-ai-cover-cancel']) {
    root.querySelector(selector)?.addEventListener('click', closeIfIdle);
  }

  root.querySelectorAll<HTMLButtonElement>('.btn-style-pill[data-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const style = ARTWORK_STYLES.find((entry) => entry.id === btn.dataset.style)?.id;
      if (style) {
        host.selectedStyle = style;
        host.render();
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>('.btn-provider-pill[data-provider]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const provider = ARTWORK_PROVIDERS.find((entry) => entry.id === btn.dataset.provider)?.id;
      if (provider) {
        host.selectedProvider = provider;
        host.render();
      }
    });
  });

  root.querySelector('#btn-open-settings-byok')?.addEventListener('click', () => {
    host.close();
    host.context.onOpenSettings?.();
  });

  root.querySelector('#btn-reset-prompt')?.addEventListener('click', () => {
    host.customPrompt = '';
    host.render();
  });

  root.querySelector('#btn-enhance-prompt-llm')?.addEventListener('click', () => {
    void enhancePrompt(host);
  });

  const promptField = root.querySelector<HTMLTextAreaElement>('#txt-ai-prompt');
  promptField?.addEventListener('input', () => {
    host.customPrompt = promptField.value;
  });

  for (const selector of ['#btn-ai-cover-generate', '#btn-ai-cover-regen']) {
    root.querySelector(selector)?.addEventListener('click', () => void generateArtwork(host));
  }

  root.querySelector('#btn-ai-cover-apply')?.addEventListener('click', () => {
    if (!host.currentArtwork) return;
    host.context.onApplyCover(host.currentArtwork);
    toast('Model cover artwork updated (512×512 WebP attached).', 'success');
    host.close();
  });

  root.querySelector('#btn-ai-cover-download')?.addEventListener('click', () => {
    if (host.currentArtwork) downloadArtwork(host, host.currentArtwork);
  });
}

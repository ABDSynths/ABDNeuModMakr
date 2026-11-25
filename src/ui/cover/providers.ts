// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AI Cover Artwork: catálogo de proveedores
// ─────────────────────────────────────────────────────────

import type { ArtworkProviderOption } from './types.ts';

export const ARTWORK_PROVIDERS: readonly ArtworkProviderOption[] = [
  {
    id: 'procedural',
    name: 'Procedural Acoustic',
    badge: 'Offline • Free',
    badgeClass: 'is-ok',
    description: 'Mathematical canvas rendering from F0 harmonics. 0 ms, 0 cost.',
  },
  {
    id: 'bridge',
    name: 'Companion Bridge',
    badge: 'Python 7860',
    badgeClass: 'is-ai',
    description: 'Local GPU dedicated neural inference (SD-Turbo / PIL synthesis).',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    badge: 'Imagen 3 • BYOK',
    badgeClass: 'is-accent',
    description: 'Photorealistic & artistic neural synthesis via Google AI Studio.',
  },
  {
    id: 'openai',
    name: 'OpenAI / ChatGPT',
    badge: 'DALL-E 3 • BYOK',
    badgeClass: 'is-accent',
    description: 'High-definition geometric synth art & aesthetic album covers.',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    badge: 'Multi-Model • BYOK',
    badgeClass: 'is-accent',
    description: 'Universal gateway: FLUX.1, Claude, GPT-4o, Llama-3 & Imagen.',
  },
  {
    id: 'claude',
    name: 'Anthropic Claude',
    badge: 'Reasoning • BYOK',
    badgeClass: 'is-accent',
    description: 'Acoustic prompt reasoning, structure design & vector synthesis.',
  },
  {
    id: 'huggingface',
    name: 'Hugging Face',
    badge: 'FLUX.1 • BYOK',
    badgeClass: 'is-accent',
    description: 'Serverless ultra-fast 4-step latent diffusion inference.',
  },
  {
    id: 'replicate',
    name: 'Replicate',
    badge: 'FLUX / SDXL • BYOK',
    badgeClass: 'is-accent',
    description: 'Cloud serverless GPU for FLUX.1 and SDXL diffusion.',
  },
];

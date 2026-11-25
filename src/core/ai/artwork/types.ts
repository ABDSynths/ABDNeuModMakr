// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Model Cover Artwork Types & Style Registry
// ─────────────────────────────────────────────────────────

import type { ModelCoverArtwork } from '../../types.ts';

export type ArtworkStylePreset =
  | 'cyberpunk'
  | 'retro_80s'
  | 'minimalist_vector'
  | 'studio_hifi'
  | 'organic_watercolor'
  | 'neural_abstract';

export type ArtworkProvider =
  | 'procedural'
  | 'gemini'
  | 'openai'
  | 'openrouter'
  | 'claude'
  | 'huggingface'
  | 'replicate'
  | 'bridge';

export interface ArtworkStyleInfo {
  id: ArtworkStylePreset;
  name: string;
  description: string;
  keywords: string;
}

export const ARTWORK_STYLES: readonly ArtworkStyleInfo[] = [
  {
    id: 'cyberpunk',
    name: 'Cyberpunk Synthesizer',
    description: 'Neon holograms, cyan & magenta conduits, dark futuristic aesthetic',
    keywords:
      'cyberpunk neon synthesizer aesthetic, dark moody backdrop, glowing cyan and magenta conduits, futuristic holographic audio interface, 8k octane render, cinematic lighting',
  },
  {
    id: 'retro_80s',
    name: '1980s Analog Hardware',
    description: 'Outrun sunset grid, warm tape saturation, airbrush synthwave art',
    keywords:
      'vintage 1980s synthesizer hardware album art, retrofuturism, outrun sunset grid, warm analog tape saturation aesthetic, airbrush synth art, synthwave color palette',
  },
  {
    id: 'minimalist_vector',
    name: 'Minimalist Bauhaus Vector',
    description: 'Geometric acoustic circles, clean lines, Swiss design precision',
    keywords:
      'minimalist Bauhaus vector album art, geometric acoustic resonance circles, crisp Bauhaus lines, modern flat graphic design, Swiss typography influence, matte finish',
  },
  {
    id: 'studio_hifi',
    name: 'Studio Hi-Fi Audiophile',
    description: 'Brushed metal, acoustic sculpture, obsidian glass & golden reflections',
    keywords:
      'high-end audiophile studio acoustic sculpture, brushed titanium and obsidian glass, golden soundwave reflections, hyper-detailed macro photography, cinematic depth of field',
  },
  {
    id: 'organic_watercolor',
    name: 'Organic Acoustic Watercolor',
    description: 'Flowing soundwaves, natural earthly timbre, fluid brush strokes',
    keywords:
      'organic acoustic watercolor abstract artwork, flowing liquid soundwaves, natural earthly timbre textures, delicate brush strokes, warm harmonious palette',
  },
  {
    id: 'neural_abstract',
    name: 'Neural Latent Space',
    description: 'Multidimensional spectral manifold, synaptic glow, quantum vibes',
    keywords:
      'neural latent space visualization, morphing multidimensional spectral manifold, synaptic connections, deep space iridescent glow, quantum computing aesthetics',
  },
];

export interface ArtworkGenerationRequest {
  modelName: string;
  expandedName?: string;
  parameterSet?: number;
  parameterSetName?: string;
  category?: string;
  sampleNames?: string[];
  style: ArtworkStylePreset;
  customPrompt?: string;
  provider: ArtworkProvider;
  detectedF0Hz?: number;
  apiKey?: string;
}

export interface DetectedAcousticMotif {
  instrument: string;
  category: string;
  visualCue: string;
}

export interface AcousticMotifRule {
  patterns: RegExp[];
  instrument: string;
  category: string;
  visualCue: string;
}

export interface ArtworkGenerationResult {
  success: boolean;
  coverArtwork?: ModelCoverArtwork;
  promptUsed: string;
  providerUsed: ArtworkProvider;
  error?: string;
  generationTimeMs: number;
}

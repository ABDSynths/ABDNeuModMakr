// ─────────────────────────────────────────────────────────
// SettingsModal — configuracion IA saneada para NeuMod
//
// El panel unificado es compartido entre apps; aqui se degrada a DSP todo lo
// que dependa de inferencia local que NeuMod aun no cablea.
// ─────────────────────────────────────────────────────────

import type { AiAssistanceConfig } from '../../../core/types';

export function sanitizeNeuModAiConfig(cfg: AiAssistanceConfig): AiAssistanceConfig {
  return {
    ...cfg,
    separation: cfg.separation === 'ai' ? 'dsp' : cfg.separation,
    denoise: cfg.denoise === 'ai' ? 'dsp' : cfg.denoise,
    pitchAndSlicer: cfg.pitchAndSlicer === 'ai' ? 'dsp' : (cfg.pitchAndSlicer ?? 'dsp'),
    deEsser: cfg.deEsser === 'ai' ? 'dsp' : (cfg.deEsser ?? 'dsp'),
    coverArtwork: cfg.coverArtwork === 'local-ai' ? 'procedural' : (cfg.coverArtwork ?? 'procedural'),
  };
}

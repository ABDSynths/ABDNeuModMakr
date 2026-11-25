// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AI Cover Artwork: tipos y estado compartido
// ─────────────────────────────────────────────────────────

import type {
  ArtworkProvider,
  ArtworkStylePreset,
} from '../../core/ai/ModelArtworkGenerator.ts';
import type { ModelCoverArtwork, ProcessConfig } from '../../core/types.ts';

export interface AiCoverGeneratorModalContext {
  getConfig: () => ProcessConfig;
  onApplyCover: (artwork: ModelCoverArtwork) => void;
  onOpenSettings?: () => void;
  getSampleNames?: () => string[];
}

export interface ArtworkProviderOption {
  id: ArtworkProvider;
  name: string;
  badge: string;
  badgeClass: 'is-ok' | 'is-ai' | 'is-accent';
  description: string;
}

/** Disponibilidad del proveedor seleccionado (BYOK, bridge o procedural). */
export interface ArtworkProviderStatus {
  message: string;
  statusClass: 'status-ok' | 'status-warn';
  showSettingsLink: boolean;
  isReady: boolean;
}

/** Modelo activo del que se derivan prompt y tarjeta de contexto. */
export interface CoverModelSummary {
  modelName: string;
  expandedName: string;
  parameterSet: number;
  category: string;
  sampleNames: string[];
}

export interface CoverContextSummary extends CoverModelSummary {
  promptText: string;
}

/**
 * Estado mutable compartido por render, bindings y acciones. Lo implementa
 * `AiCoverGeneratorModal`; los módulos de vista no tocan el DOM fuera de
 * `render()`.
 */
export interface CoverModalHost {
  readonly context: AiCoverGeneratorModalContext;
  backdropEl: HTMLElement | null;
  selectedStyle: ArtworkStylePreset;
  selectedProvider: ArtworkProvider;
  customPrompt: string;
  currentArtwork: ModelCoverArtwork | null;
  isGenerating: boolean;
  isEnhancingPrompt: boolean;
  generationError: string | null;
  generationStatusText: string;
  render(): void;
  close(): void;
}

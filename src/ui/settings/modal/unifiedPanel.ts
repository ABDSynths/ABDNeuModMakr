// ─────────────────────────────────────────────────────────
// SettingsModal — montaje del panel IA unificado compartido
// ─────────────────────────────────────────────────────────

import { UnifiedAiSettingsPanel } from '@abdsynths/shared/components/copilot';
import type { LocalLlmClient } from '@abdsynths/shared/ai';
import type {
  ClassifierMethod,
  CoverArtworkMethod,
  DeEsserMethod,
  DenoiseMethod,
  LoopExpansionMethod,
  MasterWaveMethod,
  PitchAndSlicerMethod,
  SeparationMethod,
} from '../../../core/types';
import { cloudByokClient } from '../../../core/ai/CloudByokClient';
import { bridgeClient } from '../../../core/bridge/BridgeClient';
import { getAppLocale } from '../../../core/i18n';
import { countActiveAiStages } from '../state';
import type { SettingsModalHandlers, SettingsModalState } from '../types';
import { sanitizeNeuModAiConfig } from './aiConfig.ts';
import { buildCompanionBridgeConfig } from './companionBridge.ts';
import { buildPresets } from './presets.ts';
import { buildTaskDescriptors } from './taskDescriptors.ts';
import { fromUnifiedTab, toUnifiedTab } from './tabIds.ts';

interface UnifiedPanelArgs {
  mount: HTMLElement;
  state: SettingsModalState;
  handlers: SettingsModalHandlers;
  localClient: LocalLlmClient;
  onPanel: (panel: UnifiedAiSettingsPanel) => void;
}

export function mountUnifiedPanel(args: UnifiedPanelArgs): void {
  const { mount, state, handlers, localClient, onPanel } = args;
  const es = getAppLocale() === 'es';
  const sanitized = sanitizeNeuModAiConfig(state.currentConfig);
  state.currentConfig = sanitized;

  onPanel(new UnifiedAiSettingsPanel({
    container: mount,
    appId: 'abdneumodmakr',
    locale: es ? 'es' : 'en',
    activeTab: toUnifiedTab(state.activeAiSubTab),
    localClient,
    byokClient: cloudByokClient,
    supportedByokCapabilities: ['text', 'image', 'audio-cloud'],
    safetyNote: es
      ? 'Las etapas marcadas PROXIMAMENTE muestran claramente funciones locales PyTorch/ONNX pendientes de cableado de inferencia. Las tareas Cloud BYOK y el gestor compartido de modelos funcionan con tus APIs y carpetas reales.'
      : 'Options badged COMING SOON indicate local PyTorch/ONNX inference wiring still in progress. Cloud BYOK tasks and the shared workspace model store operate live.',
    tasksConfig: {
      enabled: sanitized.enabled,
      tasks: {
        masterWave: sanitized.masterWave,
        separation: sanitized.separation,
        loopExpansion: sanitized.loopExpansion,
        classifier: sanitized.classifier,
        denoise: sanitized.denoise,
        pitchAndSlicer: sanitized.pitchAndSlicer ?? 'dsp',
        deEsser: sanitized.deEsser ?? 'dsp',
        coverArtwork: sanitized.coverArtwork ?? 'procedural',
      },
    },
    taskDescriptors: buildTaskDescriptors(es),
    presets: buildPresets(es),
    companionBridge: buildCompanionBridgeConfig(),
    modelStoreBridge: {
      getStatus: () => bridgeClient.getModelsWorkdir(),
      setWorkdir: (path: string) => bridgeClient.setModelsWorkdir(path),
      resetWorkdir: () => bridgeClient.resetModelsWorkdir(),
      browseWorkdir: () => bridgeClient.browseModelsWorkdir(),
      openWorkdir: () => bridgeClient.openModelsWorkdir(),
      downloadModel: async (modelId: string) => {
        try {
          await bridgeClient.downloadModel(modelId);
          return { ok: true };
        } catch (err) {
          return { ok: false, error: err instanceof Error ? err.message : String(err) };
        }
      },
      getDownloadProgress: (modelId: string) => bridgeClient.getModelProgress(modelId),
      deleteModel: async (modelId: string) => {
        try {
          await bridgeClient.deleteModel(modelId);
          return { ok: true };
        } catch (err) {
          return { ok: false, error: err instanceof Error ? err.message : String(err) };
        }
      },
      updateModelUrl: async (modelId: string, url: string) => {
        try {
          const res = await bridgeClient.updateModelUrl(modelId, url);
          return { ok: true, url: res.url };
        } catch (err) {
          return { ok: false, error: err instanceof Error ? err.message : String(err) };
        }
      },
    },
    onTabChange: (tabId) => {
      state.activeAiSubTab = fromUnifiedTab(tabId);
    },
    onTasksChange: (next) => {
      const t = next.tasks || {};
      state.currentConfig = sanitizeNeuModAiConfig({
        enabled: Boolean(next.enabled),
        masterWave: (t.masterWave as MasterWaveMethod) || 'dsp',
        separation: (t.separation as SeparationMethod) || 'dsp',
        loopExpansion: (t.loopExpansion as LoopExpansionMethod) || 'dsp',
        classifier: (t.classifier as ClassifierMethod) || 'dsp',
        denoise: (t.denoise as DenoiseMethod) || 'dsp',
        pitchAndSlicer: (t.pitchAndSlicer as PitchAndSlicerMethod) || 'dsp',
        deEsser: (t.deEsser as DeEsserMethod) || 'dsp',
        coverArtwork: (t.coverArtwork as CoverArtworkMethod) || 'procedural',
      });
      const badge = state.backdropEl?.querySelector('#ai-active-badge');
      if (badge) {
        const activeAiCount = countActiveAiStages(state);
        badge.className = `panel-badge ${state.currentConfig.enabled ? 'badge-ai-on' : 'badge-muted'}`;
        badge.textContent = state.currentConfig.enabled
          ? (es ? `IA: ${activeAiCount}/8 ETAPAS` : `AI: ${activeAiCount}/8 STAGES`)
          : (es ? '100% DSP (IA OFF)' : 'PURE DSP (AI OFF)');
      }
      handlers.onUpdateAiConfig({ ...state.currentConfig });
    },
  }));
}

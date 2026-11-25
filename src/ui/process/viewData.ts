import { bridgeClient } from '../../core/bridge/BridgeClient';
import { cloudByokClient } from '../../core/ai/CloudByokClient';
import { webNeuralEngine } from '../../core/ai/WebNeuralEngine';
import { resolveAiSystemStatus } from '../../core/ai/aiHonesty';
import { getAppLocale } from '../../core/i18n';
import type { ParameterSetInfo } from '../../core/types';
import { STICK_MODES_BY_COMPLEXITY } from './constants';
import type { ProcessPanelState } from './types';

export interface ProcessViewData {
  isExt: boolean;
  activeName: string;
  activeSet: ParameterSetInfo;
  recDepth: number;
  tagCount: number;
  aiStatus: ReturnType<typeof resolveAiSystemStatus>;
  isAi: boolean;
  es: boolean;
  editLabel: string;
  settingsLabel: string;
}

/** Datos derivados que ambas vistas (rail y HUD) comparten y deben calcular igual. */
export function buildViewData(state: ProcessPanelState): ProcessViewData {
  const isExt = (state.currentConfig.workingMode ?? 'classic') === 'extended';
  const activeName = isExt ? state.currentConfig.expandedName || state.currentConfig.modelName : state.currentConfig.modelName;
  const activeSet = state.parameterSets.find((p) => p.id === state.currentConfig.parameterSet) || state.parameterSets[0];
  const recDepth = STICK_MODES_BY_COMPLEXITY[Math.max(0, Math.min(9, state.currentConfig.complexity - 1))] ?? 32;
  const meta = state.currentConfig.extendedMetadata ?? {};
  const byok = cloudByokClient.getConfig();
  const aiStatus = resolveAiSystemStatus({
    aiConfig: state.currentConfig.aiConfig,
    isBridgeConnected: bridgeClient.isConnected(),
    isCloudReady: Boolean(byok.enabled && cloudByokClient.hasValidKey()),
    localProvider: webNeuralEngine.getDeviceStatus().activeProvider,
  });
  const es = getAppLocale() === 'es';
  return {
    isExt,
    activeName,
    activeSet,
    recDepth,
    tagCount: Object.keys(meta.tags ?? {}).length,
    aiStatus,
    isAi: aiStatus.mode !== 'offline',
    es,
    editLabel: es ? 'Editar' : 'Edit',
    settingsLabel: es ? 'Ajustes' : 'Settings',
  };
}

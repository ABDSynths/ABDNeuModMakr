// ─────────────────────────────────────────────────────────
// SettingsModal — Companion Bridge local (Python / PyTorch)
// ─────────────────────────────────────────────────────────

import type { UnifiedAiCompanionBridgeConfig } from '@abdsynths/shared/components/copilot';
import { bridgeClient } from '../../../core/bridge/BridgeClient';
import { getAppLocale } from '../../../core/i18n';

export function buildCompanionBridgeConfig(): UnifiedAiCompanionBridgeConfig {
  const st = bridgeClient.getStatus();
  const es = getAppLocale() === 'es';
  return {
    title: 'Companion Bridge Local (Python / PyTorch)',
    connected: st.connected,
    url: st.url,
    statusText: st.connected
      ? `${st.capabilities?.python || 'Python'} · ${st.capabilities?.gpu ? st.capabilities?.gpu_name : 'CPU'}`
      : st.error || (es
        ? 'Inicia python bridge/server.py para descargar modelos y compartir la carpeta entre aplicaciones.'
        : 'Start python bridge/server.py to download weights and share the workspace folder across apps.'),
    cudaAvailable: Boolean(st.capabilities?.gpu),
    cudaDevice: st.capabilities?.gpu_name || '',
    onConnect: async (url: string) => {
      if (url && url !== bridgeClient.getUrl()) {
        bridgeClient.setUrl(url);
      }
      await bridgeClient.checkHealth();
    },
  };
}

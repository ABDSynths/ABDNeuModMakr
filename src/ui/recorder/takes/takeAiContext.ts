// ─────────────────────────────────────────────────────────
// Takes — contexto de honestidad IA para el denoise del take
// ─────────────────────────────────────────────────────────

import { cloudByokClient } from '../../../core/ai/CloudByokClient.ts';
import { bridgeClient } from '../../../core/bridge/BridgeClient.ts';
import type { RecorderContext } from '../types.ts';

export function getAiDenoiseActionContext(ctx: RecorderContext) {
  const aiConfig = ctx.state.context.getAiConfig?.();
  const byokCfg = cloudByokClient.getConfig();
  const llmProvider = cloudByokClient.getFirstAvailableTextProvider();
  const isCloudReady = Boolean(
    byokCfg.enabled && (llmProvider || cloudByokClient.hasValidKey(byokCfg.provider))
  );
  return {
    isBridgeConnected: bridgeClient.isConnected(),
    isCloudReady,
    activeTextLlmProvider: llmProvider,
    aiConfig,
  };
}

// ─────────────────────────────────────────────────────────
// Takes — botón «Denoise IA»: declaración honesta + alternativa DSP
//
// El Companion Bridge no ejecuta inferencia neuronal de denoise (`/api/health`
// reporta `neural_inference: false` y `/api/enhance` es DSP provisional), así
// que esta acción no puede anunciarse como DeepFilterNet: declara el fallback
// determinista y pide consentimiento explícito antes de aplicarlo.
// ─────────────────────────────────────────────────────────

import { resolveAiActionDeclaration } from '../../../core/ai/aiHonesty.ts';
import { bridgeClient } from '../../../core/bridge/BridgeClient.ts';
import { confirmDialog, toast } from '../../notify.ts';
import { normalizeNoiseProfile } from '../recorderUtils.ts';
import { applyNormalizeAndDcBlockToTake } from './takeNormalize.ts';
import { getAiDenoiseActionContext } from './takeAiContext.ts';
import { syncSelectionNoiseProfile } from './takeNoise.ts';
import { pickTake } from './takeCore.ts';
import type { RecorderContext } from '../types.ts';

export async function applyAiEnhanceToTake(ctx: RecorderContext, takeId?: string): Promise<boolean> {
  const st = pickTake(ctx, takeId);
  if (!st) return false;

  syncSelectionNoiseProfile(ctx, st);

  if (!normalizeNoiseProfile(st.take.noiseProfile)) {
    toast('Select a noise region or capture a noise print first.', 'warning');
    return false;
  }

  // Estado fresco del bridge: el diálogo de consentimiento explica el motivo
  // real (sin conexión vs. sin inferencia neuronal).
  if (!bridgeClient.isConnected()) {
    await bridgeClient.checkHealth();
  }

  const decl = resolveAiActionDeclaration('recorder-ai-denoise', getAiDenoiseActionContext(ctx));

  try {
    const accepted = await (ctx.state.context.confirm ?? confirmDialog)(decl.consentMessage, {
      title: decl.consentTitle,
      confirmLabel: decl.consentConfirmLabel,
      cancelLabel: 'Cancelar',
    });
    if (!accepted) return false;

    toast(`Aplicando ${decl.fallbackEngine} (confirmado por el usuario)...`, 'info');
    // Si el fallback DSP no aplica (huella inútil o toma perdida), el fallo se
    // propaga tal cual: no se normaliza ni se anuncia éxito. Se pasa por el
    // contexto para mantener una única entrada y permitir simular el fallo.
    if (!ctx.applyDspDenoiseToTake(st.id)) return false;
    applyNormalizeAndDcBlockToTake(ctx, 'peak', st.id);
    return true;
  } catch (err) {
    toast(`Denoise error: ${err instanceof Error ? err.message : String(err)}`, 'error');
    return false;
  }
}

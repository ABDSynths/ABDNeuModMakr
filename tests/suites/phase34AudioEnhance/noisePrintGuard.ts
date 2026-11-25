// ─────────────────────────────────────────────────────────
// Phase 34 · AI Enhance sin huella de ruido posible
// Un take sin frames no puede producir huella (ni por selección ni por suelo
// automático): applyAiEnhanceToTake debe fallar en seco, sin reescribir PCM,
// sin snapshot de deshacer y sin tocar el ajuste global de reducción.
// ─────────────────────────────────────────────────────────

import { createCoreMediaBoundary } from '../../../src/core/pipeline/coreBoundaryFacades.ts';
import { createCoreTakeDspBoundary } from '../../../src/core/pipeline/takeDspFacade.ts';
import { AudioRecorderModal } from '../../../src/ui/AudioRecorderModal.ts';

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

export async function assertAiEnhanceWithoutNoisePrint(sampleRate: number): Promise<void> {
  const recorder = new AudioRecorderModal({
    media: createCoreMediaBoundary(),
    takes: createCoreTakeDspBoundary(),
    confirm: async () => true,
  });
  // `state` es privado en la fachada; el cast solo toca el ajuste bajo prueba.
  const state = (recorder as unknown as { state: { denoiseReductionDb: number } }).state;

  const pcm = [new Float32Array(0)];
  const take = recorder.addExternalTake(
    {
      durationSec: 0,
      sampleRate,
      channels: 1,
      peakDbfs: -Infinity,
      classification: 'unknown' as const,
      classificationConfidence: 0,
      samples: pcm,
      wav: new Uint8Array(0),
    },
    'Empty Take'
  );
  assert(take.take.noiseProfile === undefined, '3. Take vacío sin huella de ruido al registrarse');

  state.denoiseReductionDb = 21;
  const applied = await recorder.applyAiEnhanceToTake(take.id);

  assert(applied === false, '3. applyAiEnhanceToTake devuelve false sin huella posible');
  assert(take.take.samples === pcm && take.take.samples[0] === pcm[0], '3. Muestras intactas (mismos buffers)');
  assert(take.history.length === 0, '3. Sin snapshot de deshacer: no hubo escritura');
  assert(take.take.wav.byteLength === 0, '3. WAV de la toma sin reescribir');
  assert(take.take.noiseProfile === undefined, '3. Sigue sin huella tras el intento fallido');
  assert(state.denoiseReductionDb === 21, `3. denoiseReductionDb intacto (${state.denoiseReductionDb} dB)`);
  console.log('  [OK] 3. AI Enhance sin huella posible: false, PCM y denoiseReductionDb intactos');
}

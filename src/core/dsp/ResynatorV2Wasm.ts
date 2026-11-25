// ─────────────────────────────────────────────────────────────
// ABDNeuModMakr — Loader del motor Resynator v2 REAL (WebAssembly).
//
// Fuente de la verdad: `AxionikExpandedSynthesizer.h` compilado con emcc
// (ver ABDAxionikVS/tools/resynator-wasm/). Este fichero NO contiene DSP:
// carga el artefacto, comprueba la ABI en voz alta y ofrece render offline.
//
// Si la versión ABI del artefacto no coincide con EXPECTED_RESYNATOR_ABI,
// se lanza un error ruidoso (rebuild: build-resynator-wasm.bat). Nunca se
// reproduce audio de una versión desconocida en silencio.
// ─────────────────────────────────────────────────────────────

export const EXPECTED_RESYNATOR_ABI = 1;

/** Pila WASM configurada en build-resynator-wasm.ps1 (`-sSTACK_SIZE=4MB`) para evitar desbordamientos JSON. */
export const RESYNATOR_WASM_STACK_BYTES = 4 * 1024 * 1024;

export interface ResynatorWasmModule {
  ccall(name: string, returnType: string | null, argTypes: string[], args: unknown[]): number | null;
  UTF8ToString(ptr: number): string;
  HEAPF32: Float32Array;
}

/** FNV-1a (32 bit) sobre bytes — compartido entre el sellado y el test. */
export function fnv1aHex(bytes: Uint8Array): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function wasmUrl(urlOverride?: string): string {
  if (urlOverride) return urlOverride;
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  const root = base.endsWith('/') ? base : `${base}/`;
  return `${root}wasm/resynator-v2-abi${EXPECTED_RESYNATOR_ABI}.js`;
}

async function verifyWasmArtifactUrl(url: string): Promise<void> {
  if (typeof fetch !== 'function' || url.startsWith('file:')) return;
  let res = await fetch(url, { method: 'HEAD' });
  if (res.status === 405) {
    res = await fetch(url, { method: 'GET' });
  }
  if (!res.ok) {
    throw new Error(
      `[resynator-wasm] artefacto no encontrado (HTTP ${res.status}) en ${url}. ` +
        'Reconstruye el artefacto con ABDAxionikVS/tools/resynator-wasm/build-resynator-wasm.bat'
    );
  }
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('text/html')) {
    throw new Error(
      `[resynator-wasm] respuesta inválida (${ct}) en ${url}: el servidor devolvió HTML en lugar del módulo JS/WASM.`
    );
  }
}

let cached: Promise<ResynatorWasmModule> | null = null;

/** Carga el motor una sola vez; comprueba ABI/Content-Type y limpia caché si falla. */
export function loadResynatorWasm(urlOverride?: string): Promise<ResynatorWasmModule> {
  if (!cached) {
    cached = (async () => {
      const url = wasmUrl(urlOverride);
      await verifyWasmArtifactUrl(url);
      let factory: unknown;
      try {
        factory = (await import(/* @vite-ignore */ url)).default;
      } catch (e) {
        throw new Error(
          `[resynator-wasm] no se pudo cargar ${url}: ${e instanceof Error ? e.message : e}. ` +
            'Reconstruye el artefacto con ABDAxionikVS/tools/resynator-wasm/build-resynator-wasm.bat'
        );
      }
      if (typeof factory !== 'function') {
        throw new Error(`[resynator-wasm] ${url} no exporta una factoría por defecto válida.`);
      }
      const mod = await (factory as () => Promise<ResynatorWasmModule>)();
      const abi = mod.ccall('resynAbiVersion', 'number', [], []) as number;
      if (abi !== EXPECTED_RESYNATOR_ABI) {
        throw new Error(
          `[resynator-wasm] ABI del artefacto (${abi}) != esperada (${EXPECTED_RESYNATOR_ABI}). ` +
            'El motor cambió sin rebuild: ejecuta build-resynator-wasm.bat y actualiza EXPECTED_RESYNATOR_ABI si el cambio es intencionado.'
        );
      }
      return mod;
    })().catch((err) => {
      cached = null;
      throw err;
    });
  }
  return cached;
}

/** Solo para tests: olvida el módulo cacheado (p.ej. para probar otro artefacto). */
export function __resetResynatorWasmForTests(): void {
  cached = null;
}

export interface ResynatorWasmRenderOptions {
  modelJson: string;
  midiNote?: number;
  velocity01?: number;
  seconds?: number;
  releaseSeconds?: number;
  sampleRate?: number;
  blockSize?: number;
  urlOverride?: string;
}

export function assertJsonDepthWithinCap(jsonText: string, maxDepth = 32): void {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < jsonText.length; i++) {
    const ch = jsonText[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{' || ch === '[') {
      if (++depth > maxDepth) {
        throw new Error(`[resynator-wasm] JSON nesting depth exceeds cap (${maxDepth})`);
      }
    } else if (ch === '}' || ch === ']') {
      if (--depth < 0) throw new Error('[resynator-wasm] Malformed JSON: unbalanced brackets');
    }
  }
}

/** Render offline con el MOTOR: noteOn -> hold -> noteOff -> release tail. */
export async function renderResynatorWasm(
  options: ResynatorWasmRenderOptions
): Promise<{ stereoL: Float32Array; stereoR: Float32Array; peak: number }> {
  assertJsonDepthWithinCap(options.modelJson, 32);
  const midi = options.midiNote ?? 69;
  const vel = options.velocity01 ?? 0.8;
  const seconds = options.seconds ?? 1;
  const releaseSec = Math.max(0, options.releaseSeconds ?? 0);
  const sampleRate = options.sampleRate ?? 44100;
  const block = options.blockSize ?? 512;
  const mod = await loadResynatorWasm(options.urlOverride);
  const lastError = (): string => {
    const ptr = mod.ccall('resynLastError', 'number', [], []) as number;
    return ptr ? mod.UTF8ToString(ptr) : 'desconocido';
  };
  if ((mod.ccall('resynCreate', 'number', ['number'], [sampleRate]) as number) !== 1) {
    throw new Error(`[resynator-wasm] resynCreate falló: ${lastError()}`);
  }
  const utf8ByteLen = new TextEncoder().encode(options.modelJson).byteLength;
  if ((mod.ccall('resynLoadModel', 'number', ['string', 'number'], [options.modelJson, utf8ByteLen]) as number) !== 1) {
    throw new Error(`[resynator-wasm] el motor rechazó el modelo: ${lastError()}`);
  }
  const holdFrames = Math.max(1, Math.floor(sampleRate * seconds));
  const releaseFrames = releaseSec > 0 ? Math.floor(sampleRate * releaseSec) : 0;
  const stereoL = new Float32Array(holdFrames + releaseFrames);
  const stereoR = new Float32Array(holdFrames + releaseFrames);
  let peak = 0;
  const renderSpan = (startOffset: number, frameCount: number): void => {
    for (let done = 0; done < frameCount; done += block) {
      const n = Math.min(block, frameCount - done);
      const ptr = mod.ccall('resynRenderBlock', 'number', ['number'], [n]) as number;
      if (!ptr) throw new Error(`[resynator-wasm] resynRenderBlock devolvió null: ${lastError()}`);
      const start = ptr / 4;
      for (let i = 0; i < n; i++) {
        const l = mod.HEAPF32[start + i * 2];
        const r = mod.HEAPF32[start + i * 2 + 1];
        if (!Number.isFinite(l) || !Number.isFinite(r)) {
          throw new Error('[resynator-wasm] muestra no finita del motor.');
        }
        stereoL[startOffset + done + i] = l;
        stereoR[startOffset + done + i] = r;
        const a = Math.abs(l) > Math.abs(r) ? Math.abs(l) : Math.abs(r);
        if (a > peak) peak = a;
      }
    }
  };
  mod.ccall('resynNoteOn', null, ['number', 'number'], [midi, vel]);
  renderSpan(0, holdFrames);
  mod.ccall('resynNoteOff', null, ['number'], [midi]);
  if (releaseFrames > 0) renderSpan(holdFrames, releaseFrames);
  return { stereoL, stereoR, peak };
}

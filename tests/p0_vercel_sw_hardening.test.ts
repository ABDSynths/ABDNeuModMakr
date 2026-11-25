// P0.6 (PORT-2) Vercel SPA Rewrite & Service Worker MIME/WASM Hardening Suite
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

interface VercelJsonShape {
  rewrites?: Array<{ source: string; destination: string }>;
  headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
}

function normCacheKey(req: string | { url: string }): string {
  const raw = typeof req === 'string' ? req : req.url;
  return raw.startsWith('http') ? new URL(raw).pathname : raw;
}

function createSwHarness() {
  const cacheMap = new Map<string, Response>();
  const listeners = new Map<string, (ev: unknown) => void>();
  let fetchHandler: (req: { url: string }) => Promise<Response> = async () =>
    new Response('not mocked', { status: 500, headers: { 'Content-Type': 'text/plain' } });

  const cacheObj = {
    put: async (req: string | { url: string }, res: Response): Promise<void> => {
      cacheMap.set(normCacheKey(req), res);
    },
    addAll: async (): Promise<void> => undefined,
  };

  const sandbox: Record<string, unknown> = {
    location: { origin: 'https://app.example' },
    addEventListener: (name: string, fn: (ev: unknown) => void) => listeners.set(name, fn),
    skipWaiting: () => Promise.resolve(),
    clients: { claim: () => Promise.resolve() },
    caches: {
      open: async () => cacheObj,
      match: async (req: string | { url: string }) => cacheMap.get(normCacheKey(req)),
      keys: async () => ['abdsynths-nmm-v1.2.0'],
      delete: async () => true,
    },
    fetch: (req: { url: string }) => fetchHandler(req),
    URL,
    Response,
    Headers,
    console: { warn: () => undefined, log: () => undefined, error: () => undefined },
  };
  sandbox['self'] = sandbox;

  const swSource = readFileSync(path.join(REPO_ROOT, 'public/sw.js'), 'utf8');
  vm.runInNewContext(swSource, sandbox, { filename: 'public/sw.js' });

  async function dispatchFetch(
    pathname: string,
    opts: { method?: string; mode?: string } = {}
  ): Promise<{ handled: boolean; response?: Response }> {
    const fn = listeners.get('fetch');
    assert.ok(fn, 'Service worker did not register fetch handler');
    let responded: Promise<Response> | undefined;
    const req = {
      url: `https://app.example${pathname}`,
      method: opts.method ?? 'GET',
      mode: opts.mode ?? 'cors',
    };
    fn({ request: req, respondWith: (p: Promise<Response>) => { responded = Promise.resolve(p); } });
    if (!responded) return { handled: false };
    const res = await responded;
    await new Promise((r) => setTimeout(r, 10));
    return { handled: true, response: res };
  }

  return {
    cacheMap,
    setFetch: (fn: (req: { url: string }) => Promise<Response>) => { fetchHandler = fn; },
    dispatchFetch,
  };
}

function runCheck1VercelRewriteExclusions(): void {
  const vercel = JSON.parse(readFileSync(path.join(REPO_ROOT, 'vercel.json'), 'utf8')) as VercelJsonShape;
  const rewrite = vercel.rewrites?.[0];
  assert.ok(rewrite && rewrite.destination === '/index.html');
  const re = new RegExp(`^${rewrite.source}$`);

  for (const spaRoute of ['/', '/editor', '/models/042', '/assets-guide', '/wasm-help']) {
    assert.equal(re.test(spaRoute), true, `Expected SPA rewrite for ${spaRoute}`);
  }
  for (const assetRoute of [
    '/assets/index-abc.js', '/assets/style-123.css', '/assets/missing.webp',
    '/wasm/resynator-v2-abi1.js', '/wasm/resynator-v2-abi.json', '/wasm/missing.wasm',
    '/favicon.svg', '/manifest.webmanifest', '/sw.js',
  ]) {
    assert.equal(re.test(assetRoute), false, `SPA rewrite must exclude ${assetRoute}`);
  }

  const headerSources = (vercel.headers ?? []).map((h) => h.source);
  assert.ok(headerSources.includes('/wasm/(.*)') && headerSources.includes('/assets/(.*)'));
  const allHeaders = vercel.headers?.find((h) => h.source === '/(.*)')?.headers ?? [];
  assert.ok(allHeaders.some((h) => h.key === 'X-Content-Type-Options' && h.value === 'nosniff'));
  console.log('  [OK] P0.6.1 vercel.json excludes static/WASM/PWA assets from SPA rewrite');
}

async function runCheck2SwMimeCacheRejection(): Promise<void> {
  const sw = createSwHarness();
  const htmlCases = [
    '/assets/missing.js', '/assets/missing.css', '/wasm/resynator-v2-abi1.js',
    '/wasm/resynator-v2-abi.json', '/wasm/core.wasm', '/favicon.svg', '/manifest.webmanifest',
  ];
  for (const p of htmlCases) {
    sw.setFetch(async () => new Response('<html>404</html>', { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
    const res = await sw.dispatchFetch(p);
    assert.equal(res.handled, true, p);
    assert.equal(sw.cacheMap.has(p), false, `HTML-masked response must not be cached for ${p}`);
  }

  sw.setFetch(async () => new Response('Not Found', { status: 404, headers: { 'Content-Type': 'application/javascript' } }));
  await sw.dispatchFetch('/assets/notfound.js');
  assert.equal(sw.cacheMap.has('/assets/notfound.js'), false);

  const validCases: Array<[string, string, string]> = [
    ['/assets/app.js', 'application/javascript; charset=utf-8', 'console.log(1)'],
    ['/assets/app.css', 'text/css; charset=utf-8', 'body{}'],
    ['/wasm/core.wasm', 'application/wasm', 'wasm-bytes'],
    ['/wasm/abi.json', 'application/json', '{"abi":1}'],
    ['/favicon.svg', 'image/svg+xml', '<svg></svg>'],
    ['/manifest.webmanifest', 'application/manifest+json', '{"name":"NMM"}'],
  ];
  for (const [p, mime, body] of validCases) {
    sw.setFetch(async () => new Response(body, { status: 200, headers: { 'Content-Type': mime } }));
    const res = await sw.dispatchFetch(p);
    assert.equal(res.handled, true, p);
    assert.equal(sw.cacheMap.has(p), true, `Expected valid ${mime} asset to cache for ${p}`);
  }
  console.log('  [OK] P0.6.2 sw.js rejects HTML/404 cache poisoning and caches valid asset MIMEs');
}

async function runCheck3WasmNetworkFirstAndSelfHeal(): Promise<void> {
  const sw = createSwHarness();
  sw.cacheMap.set('/wasm/resynator-v2-abi1.js', new Response('v1', { status: 200, headers: { 'Content-Type': 'application/javascript' } }));
  sw.setFetch(async () => new Response('v2', { status: 200, headers: { 'Content-Type': 'application/javascript' } }));
  const fresh = await sw.dispatchFetch('/wasm/resynator-v2-abi1.js');
  assert.equal(await fresh.response?.text(), 'v2');
  assert.equal(await sw.cacheMap.get('/wasm/resynator-v2-abi1.js')?.clone().text(), 'v2');

  sw.setFetch(async () => { throw new Error('offline'); });
  const offlineWasm = await sw.dispatchFetch('/wasm/resynator-v2-abi1.js');
  assert.equal(await offlineWasm.response?.text(), 'v2');

  sw.cacheMap.set('/wasm/poison.wasm', new Response('<html>bad</html>', { status: 200, headers: { 'Content-Type': 'text/html' } }));
  const poisonWasm = await sw.dispatchFetch('/wasm/poison.wasm');
  assert.equal(poisonWasm.response?.status, 503);

  sw.cacheMap.set('/assets/poison.js', new Response('<html>bad</html>', { status: 200, headers: { 'Content-Type': 'text/html' } }));
  sw.setFetch(async () => new Response('good-js', { status: 200, headers: { 'Content-Type': 'application/javascript' } }));
  const healedAsset = await sw.dispatchFetch('/assets/poison.js');
  assert.equal(await healedAsset.response?.text(), 'good-js');

  const swSelf = await sw.dispatchFetch('/sw.js');
  assert.equal(swSelf.handled, false);
  console.log('  [OK] P0.6.3 sw.js serves /wasm/* Network-First, heals poisoned cache & bypasses /sw.js');
}

function runCheck4LineLimits(): void {
  const swSrc = readFileSync(path.join(REPO_ROOT, 'public/sw.js'), 'utf8');
  assert.equal(swSrc.includes('abdsynths-nmm-v1.2.0'), false, 'CACHE_NAME must be bumped from v1.2.0');
  for (const rel of ['public/sw.js', 'tests/p0_vercel_sw_hardening.test.ts', 'tests/run_all.ts']) {
    const lines = readFileSync(path.join(REPO_ROOT, rel), 'utf8').split(/\r?\n/).length;
    assert.ok(lines < 200, `${rel} exceeded 200 lines (${lines})`);
  }
  console.log('  [OK] P0.6.4 CACHE_NAME bumped and all touched/new files < 200 lines');
}

async function main(): Promise<void> {
  console.log('=== P0.6 Vercel & Service Worker Hardening Suite ===');
  runCheck1VercelRewriteExclusions();
  await runCheck2SwMimeCacheRejection();
  await runCheck3WasmNetworkFirstAndSelfHeal();
  runCheck4LineLimits();
  console.log('=== ALL P0.6 VERCEL & SW HARDENING CHECKS PASSED ===');
}

await main();

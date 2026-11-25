// Live bridge attack suite (spawns the python bridge when available).
import { assert, fetchWithTimeout } from './kit.ts';





export async function testBridgeLiveAttacks(): Promise<void> {
  const { spawn, execFileSync } = await import('node:child_process');
  try {
    execFileSync('python', ['--version'], { stdio: 'ignore' });
  } catch {
    console.log('[SKIP] 15. sin python en PATH');
    return;
  }
  const port = 17862;
  const testBridgeToken = 'rt-test-bridge-token-0123456789abcdef';
  const child = spawn('python', ['bridge/server.py', '--port', String(port)], {
    stdio: 'ignore',
    detached: true,
    env: { ...process.env, ABD_BRIDGE_TOKEN: testBridgeToken },
  });
  const kill = (): void => {
    try {
      process.kill(-(child.pid as number), 'SIGKILL');
    } catch {
      try {
        child.kill('SIGKILL');
      } catch {
        // noop
      }
    }
  };
  const post = async (
    path: string,
    body: unknown,
    origin?: string,
    includeToken = true
  ): Promise<number> => {
    const res = await fetchWithTimeout(`http://127.0.0.1:${port}${path}`, {
      method: 'POST',
      headers: {
        // text/plain = "simple request": SIN preflight (el caso CSRF real).
        'Content-Type': 'text/plain;charset=UTF-8',
        ...(origin ? { Origin: origin } : {}),
        ...(includeToken ? { 'X-Bridge-Token': testBridgeToken } : {}),
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
    await res.text().catch(() => '');
    return res.status;
  };
  try {
    let healthy = false;
    for (let i = 0; i < 75; i++) {
      try {
        const h = await fetchWithTimeout(`http://127.0.0.1:${port}/api/health`, {}, 1000);
        if (h.ok) {
          healthy = true;
          break;
        }
      } catch {
        // arrancando
      }
      await new Promise((r) => setTimeout(r, 200));
    }
    assert.ok(healthy, 'el bridge de pruebas debe arrancar');

    // 15a. Escritura ciega CSRF (text/plain, sin preflight, Origin ajeno) → 403.
    const csrf = await post(
      '/api/fs/save_axionik_model',
      { slug: 'pwned', library_path: 'AxionikDB', files: [{ path: 'x.json', content: '{}' }] },
      'https://evil.example'
    );
    assert.equal(csrf, 403, 'CSRF ciego debe dar 403');

    // 15b. Traversal en rel_path (sin Origin, atacante local/red): la entrada
    // maligna se ignora y el fichero NO aparece fuera de la librería.
    const { existsSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const probeName = `rt_pwned_${Date.now()}.txt`;
    await post('/api/fs/save_axionik_model', {
      slug: 'okslug',
      library_path: 'AxionikDB',
      files: [{ path: `../../${probeName}`, content: 'x' }],
    });
    assert.equal(existsSync(resolve('..', probeName)), false, 'traversal no debe escribir fuera');
    assert.equal(existsSync(resolve('AxionikDB', probeName)), false, 'traversal no debe escribir dentro');

    // 15c. Slug con traversal → 400.
    const badSlug = await post('/api/fs/save_axionik_model', {
      slug: '../../evil',
      library_path: 'AxionikDB',
      files: [],
    });
    assert.equal(badSlug, 400, 'slug con .. debe dar 400');

    // 15d. URL de descarga de host no allowlistado → 400 antes de tocar red (no SSRF).
    // (No se prueba /models/download con URL válida: descargaría GB de verdad.)
    const badUrl = await post('/api/models/url', { model_id: 'htdemucs', url: 'https://evil.example/x.bin' });
    assert.equal(badUrl, 400, 'URL de descarga ajena debe dar 400');

    // 15e. Endpoint inexistente → 404 con CORS estricto (no refleja Origin ajeno).
    const res404 = await fetchWithTimeout(`http://127.0.0.1:${port}/api/nope`, {
      headers: { Origin: 'https://evil.example', 'X-Bridge-Token': testBridgeToken },
    });
    await res404.text().catch(() => '');
    assert.equal(res404.status, 404);
    assert.notEqual(res404.headers.get('access-control-allow-origin'), 'https://evil.example');

    // 15f. Verificación de require_auth incondicional:
    // Petición POST sin token → 401
    const noTokenPost = await post(
      '/api/fs/save_axionik_model',
      { slug: 'ok', library_path: 'AxionikDB', files: [] },
      undefined,
      false
    );
    assert.equal(noTokenPost, 401, 'POST sin token debe dar 401');

    // Petición GET sensible sin token → 401
    const noTokenGet = await fetchWithTimeout(`http://127.0.0.1:${port}/api/fs/scan?dir=.`, {}, 1000);
    assert.equal(noTokenGet.status, 401, 'GET sin token debe dar 401');

    console.log('[PASS] 15. ataques vivos bloqueados (CSRF/traversal/slug/URL/404/token)');
  } finally {
    kill();
  }
}

// Live bridge attack suite (spawns the python bridge when available).
import { assert, fetchWithTimeout } from './kit.ts';





export async function testBridgeLiveGuards(): Promise<void> {
  const { spawn, execFileSync } = await import('node:child_process');
  try {
    execFileSync('python', ['--version'], { stdio: 'ignore' });
  } catch {
    console.log('[SKIP] 12. sin python en PATH — guards del bridge no verificados en vivo');
    return;
  }
  const port = 17861;
  const child = spawn('python', ['bridge/server.py', '--port', String(port)], {
    stdio: 'ignore',
    detached: true,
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
  try {
    // Espera al /api/health (máx ~15 s).
    let healthy = false;
    for (let i = 0; i < 75; i++) {
      try {
        const h = await fetchWithTimeout(`http://127.0.0.1:${port}/api/health`, {}, 1000);
        if (h.ok) {
          healthy = true;
          break;
        }
      } catch {
        // aún arrancando
      }
      await new Promise((r) => setTimeout(r, 200));
    }
    assert.ok(healthy, 'el bridge de pruebas debe arrancar');

    // 12a. POST con Origin ajeno → 403 (anti-CSRF), sin queja del token.
    const evil = await fetchWithTimeout(`http://127.0.0.1:${port}/api/models/url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
      body: '{}',
    });
    assert.equal(evil.status, 403, 'Origin ajeno debe dar 403');

    // 12b. Mismo POST sin Origin (curl/herramienta local) → NO 403.
    const local = await fetchWithTimeout(`http://127.0.0.1:${port}/api/models/url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.notEqual(local.status, 403, 'sin Origin no hay 403');

    // 12c. Cabecera gigante → 413 inmediato sin leer el cuerpo.
    const status413 = await new Promise<number>((resolve, reject) => {
      import('node:net').then(({ default: net }) => {
        const sock = net.connect(port, '127.0.0.1', () => {
          sock.write(
            `POST /api/models/url HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\n` +
              'Content-Length: 200000000\r\nOrigin: http://localhost:8388\r\nConnection: close\r\n\r\n'
          );
        });
        let head = '';
        const timer = setTimeout(() => {
          sock.destroy();
          reject(new Error('sin respuesta 413 a tiempo'));
        }, 8000);
        sock.on('data', (chunk: Buffer) => {
          head += chunk.toString('latin1');
          const m = head.match(/HTTP\/\d(?:\.\d)?\s+(\d+)/);
          if (m) {
            clearTimeout(timer);
            sock.destroy();
            resolve(Number(m[1]));
          }
        });
        sock.on('error', (e: Error) => {
          clearTimeout(timer);
          reject(e);
        });
      }).catch(reject);
    });
    assert.equal(status413, 413, 'cuerpo >150MB debe dar 413');

    // 12d. Preflight OPTIONS anuncia X-Bridge-Token (si no, el token opt-in no viaja).
    const pre = await fetchWithTimeout(`http://127.0.0.1:${port}/api/models/url`, {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:8388', 'Access-Control-Request-Headers': 'X-Bridge-Token' },
    });
    const allowHeaders = (pre.headers.get('access-control-allow-headers') || '').toLowerCase();
    assert.ok(allowHeaders.includes('x-bridge-token'), 'preflight debe anunciar X-Bridge-Token');
    console.log('[PASS] 12. bridge en vivo: 403 CSRF + 413 body-cap + preflight token');
  } finally {
    kill();
  }
}

// Security hardening blocks: Part5, Part6.
import { assert, buildCafFile, buildSf2File, concatBytes, fetchWithTimeout, u32le } from './kit.ts';
import { assertGateThrows } from './gates.ts';





// ── Parte 5 (red-team 2026-11-06, ola 2): diálogo nativo como CSRF. ──
// `/api/fs/browse_folder` abre un diálogo del SO en el escritorio del usuario.
// Por GET simple (`<img src="http://127.0.0.1:7860/api/fs/browse_folder">`)
// una web hostil lo dispara SIN CORS y SIN preflight: es un efecto lateral
// remoto. Debe exigir el mismo token que el resto de /fs/*.

export async function runSecurityTestsPart5(): Promise<void> {
  console.log('=== Security Hardening Suite (part 5: native dialog CSRF) ===');
  const { spawn, execFileSync } = await import('node:child_process');
  try {
    execFileSync('python', ['--version'], { stdio: 'ignore' });
  } catch {
    console.log('[SKIP] 17. sin python en PATH');
    return;
  }
  const port = 17863;
  const child = spawn('python', ['bridge/server.py', '--port', String(port)], {
    stdio: 'ignore',
    detached: true,
    env: { ...process.env, ABD_BRIDGE_TOKEN: 'redteam-token', PYTHONIOENCODING: 'utf-8' },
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
    assert.ok(healthy, 'el bridge con token debe arrancar');

    // 17a. GET sin token (el vector real: <img src>) → 401, el diálogo NO se abre.
    const getNoToken = await fetchWithTimeout(
      `http://127.0.0.1:${port}/api/fs/browse_folder`,
      { headers: { Origin: 'https://evil.example' } },
      5000
    );
    await getNoToken.text().catch(() => '');
    assert.equal(getNoToken.status, 401, 'GET browse_folder sin token debe dar 401');

    // 17b. POST sin token → 401.
    const postNoToken = await fetchWithTimeout(
      `http://127.0.0.1:${port}/api/fs/browse_folder`,
      { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: '{}' },
      5000
    );
    await postNoToken.text().catch(() => '');
    assert.equal(postNoToken.status, 401, 'POST browse_folder sin token debe dar 401');

    // 17c. Token equivocado → 401.
    const wrongToken = await fetchWithTimeout(
      `http://127.0.0.1:${port}/api/fs/browse_folder`,
      { headers: { 'X-Bridge-Token': 'nope' } },
      5000
    );
    await wrongToken.text().catch(() => '');
    assert.equal(wrongToken.status, 401, 'token inválido debe dar 401');

    // 17d. Sin regresión: otra ruta de escritura protegida sigue dando 401 igual.
    const otherNoToken = await fetchWithTimeout(
      `http://127.0.0.1:${port}/api/fs/save_axionik_model`,
      { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: '{}' },
      5000
    );
    await otherNoToken.text().catch(() => '');
    assert.equal(otherNoToken.status, 401, 'otras rutas /fs/* siguen protegidas');
    console.log('[PASS] 17. diálogo nativo protegido por token (GET y POST sin bypass)');
  } finally {
    kill();
  }
}

export async function runSecurityTestsPart6(): Promise<void> {
  console.log('=== Security Hardening Suite (part 6: audio decoders) ===');
  const { decodeCaf, decodeWav, APP_MAX_AUDIO_CHANNELS } = await import('../../../src/core/dsp/WavDecoder.ts');
  const { importSf2PresetToNativeCapped } = await import('../../../src/formats/Sf2Parser.ts');

  // 19a. Bomba SF2: 344 bytes que declaran smpl=1 GB + end=100M frames
  // (pre-fix medido: RSS 83→656 MB). La compuerta la rechaza en ~1 ms.
  const sf2Bomb = buildSf2File(0x40000000, 8, 100_000_000);
  assert.ok(sf2Bomb.byteLength < 1024, 'la bomba SF2 debe caber en 1 KB');
  assertGateThrows(
    () => importSf2PresetToNativeCapped(sf2Bomb.buffer as ArrayBuffer, 0),
    'SF2: smpl size out of bounds',
    'SF2 mentiroso debe rechazarse por cabecera'
  );
  console.log('[PASS] 19a. bomba SF2 (344 B → 100M frames) rechazada sin asignar');

  // 19b. Solo `smpl` miente (shdr legítimo pequeño) → también se rechaza.
  const sf2SmplLiar = buildSf2File(0x40000000, 8, 4);
  assert.throws(
    () => importSf2PresetToNativeCapped(sf2SmplLiar.buffer as ArrayBuffer, 0),
    /smpl size/,
    'smpl declarado > bytes reales debe rechazarse'
  );
  console.log('[PASS] 19b. SF2 con smpl mentiroso rechazado');

  // 19c. SF2 legítimo (mismo camino de código) importa sin romperse.
  const sf2Legit = buildSf2File(8, 8, 4);
  const legitRes = importSf2PresetToNativeCapped(sf2Legit.buffer as ArrayBuffer, 0);
  assert.ok(legitRes.audioFiles.length >= 1, 'SF2 legítimo debe producir audio');
  console.log('[PASS] 19c. SF2 legítimo intacto por el mismo camino');

  // 19d. Bomba CAF: 168 bytes, framesPerPacket=20M ⇒ 500M frames predichos
  // (pre-fix: intento de reserva de GB + RangeError garantizado).
  const cafBomb = buildCafFile(20_000_000, 2, 100);
  assert.throws(
    () => decodeCaf(cafBomb.buffer as ArrayBuffer),
    /frames-per-packet|declared frames/,
    'CAF con multiplicador absurdo debe rechazarse'
  );
  console.log('[PASS] 19d. bomba CAF (168 B → 500M frames) rechazada por cabecera');

  // 19e. CAF con 4 G canales (bucle de millones de `push`) → rechazado.
  const cafChBomb = buildCafFile(64, 0xffffffff, 100);
  assert.throws(
    () => decodeCaf(cafChBomb.buffer as ArrayBuffer),
    /channel count/,
    'CAF con canales absurdos debe rechazarse'
  );
  assert.equal(APP_MAX_AUDIO_CHANNELS, 32, 'tope documentado 32 canales');
  console.log('[PASS] 19e. CAF con canales mentirosos rechazado');

  // 19f. Controles legítimos: CAF mínimo y WAV PCM16 mínimo decodifican.
  const cafLegit = decodeCaf(buildCafFile(1, 1, 16).buffer as ArrayBuffer);
  assert.equal(cafLegit.numSamples, 8, 'CAF legítimo (16 B mono 16-bit → 8 frames)');
  const fmt = new Uint8Array(16);
  const fv = new DataView(fmt.buffer);
  fv.setUint16(0, 1, true);
  fv.setUint16(2, 1, true);
  fv.setUint32(4, 44100, true);
  fv.setUint32(8, 88200, true);
  fv.setUint16(12, 2, true);
  fv.setUint16(14, 16, true);
  const wavLegit = decodeWav(
    concatBytes([
      new TextEncoder().encode('RIFF'), u32le(44), new TextEncoder().encode('WAVE'),
      new TextEncoder().encode('fmt '), u32le(16), fmt,
      new TextEncoder().encode('data'), u32le(16), new Uint8Array(16),
    ]).buffer as ArrayBuffer
  );
  assert.equal(wavLegit.numSamples, 8, 'WAV legítimo intacto tras la compuerta');
  console.log('[PASS] 19f. CAF/WAV legítimos decodifican igual que antes');
}

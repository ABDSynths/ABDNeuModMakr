// Security hardening blocks: Part2, Part3.
import { assert, createZipArchive, extractTimeCapsuleFromFiles, fetchWithTimeout, isSafeSublibraryName, parseSessionJson, safeErrorSnippet, sanitizeImportedProcessConfig, sessionWithSourceUrl, validateAiBridgeEndpoint, validateSourceUrl } from './kit.ts';
import { testBridgeLiveAttacks } from './bridgeAttacks.ts';
import { testBridgeLiveGuards } from './bridgeGuards.ts';





export async function runSecurityTestsPart2(): Promise<void> {
  console.log('=== Security Hardening Suite (part 2) ===');

  // 7. validateSourceUrl: solo http(s)
  assert.equal(validateSourceUrl('f', 'https://example.com/x.sf2'), 'https://example.com/x.sf2');
  assert.equal(validateSourceUrl('f', undefined), undefined);
  for (const bad of [
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'ftp://example.com/x',
    'file:///etc/passwd',
    'https://example.com/' + 'a'.repeat(600),
  ]) {
    assert.throws(() => validateSourceUrl('f', bad), /http|only|chars/, `sourceUrl debe rechazarse: ${String(bad).slice(0, 40)}`);
  }
  console.log('[PASS] 7. validateSourceUrl solo http(s)');

  // 8. Sesión con sourceUrl malicioso se rechaza (stored-XSS vía <a href>)
  assert.throws(() => parseSessionJson(sessionWithSourceUrl('javascript:alert(1)')), /sourceUrl/);
  const okParsed = parseSessionJson(sessionWithSourceUrl('https://example.com/bank.sf2')) as {
    processConfig?: { extendedMetadata?: { sourceUrl?: string } };
  };
  assert.equal(okParsed.processConfig?.extendedMetadata?.sourceUrl, 'https://example.com/bank.sf2');
  console.log('[PASS] 8. sourceUrl en sesión validado');

  // 9. Nombres de sublibrería: charset del servidor o nada
  assert.equal(isSafeSublibraryName('Default'), true);
  assert.equal(isSafeSublibraryName('mis bancos-1'), true);
  for (const bad of ['../../evil', '..', '', 'a'.repeat(65), '/abs', 'C:\\win', 'nul\0byte', 'con<>']) {
    assert.equal(isSafeSublibraryName(bad), false, `sublibrería debe rechazarse: ${bad}`);
  }
  console.log('[PASS] 9. isSafeSublibraryName');

  // 10. fetchWithTimeout: éxito rápido + aborto ante cuelgue
  const okRes = await fetchWithTimeout('data:text/plain,hello', {}, 5000);
  assert.equal(await okRes.text(), 'hello');
  const realFetch = globalThis.fetch;
  try {
    // Stub colgado que SÍ respeta AbortSignal (como un fetch real ante abort).
    (globalThis as Record<string, unknown>).fetch = (_url: unknown, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        const signal = init?.signal as AbortSignal | undefined;
        const onAbort = (): void => {
          reject(signal?.reason ?? new Error('aborted'));
        };
        if (signal?.aborted) {
          onAbort();
          return;
        }
        signal?.addEventListener('abort', onAbort, { once: true });
      });
    await assert.rejects(() => fetchWithTimeout('https://example.com/hang', {}, 20), /timed out/);
  } finally {
    globalThis.fetch = realFetch;
  }
  const longSnippet = await safeErrorSnippet({ text: async () => 'E'.repeat(1000) } as Response);
  assert.ok(longSnippet.length <= 301 && longSnippet.endsWith('…'), 'error largo se trunca');
  console.log('[PASS] 10. fetchWithTimeout + safeErrorSnippet');

  // 11. Cover del ZIP: solo bytes WebP reales se adoptan (S6.4)
  const badZip = createZipArchive([{ path: '05_extended_model/cover.webp', data: new Uint8Array([1, 2, 3, 4]) }]);
  const badOut = await extractTimeCapsuleFromFiles([{ name: 'evil.nmpack', data: badZip }]);
  assert.equal(badOut.coverWebpBytes, null, 'cover falso no se adopta');
  // WebP mínimo real (VP8X 64×64 generado por la app): la magia sola ya no
  // basta desde S6.7n (un RIFF sin chunks de imagen no es decodificable).
  const riffWebp = new Uint8Array([82, 73, 70, 70, 44, 0, 0, 0, 87, 69, 66, 80, 86, 80, 56, 88, 10, 0, 0, 0, 0, 0, 0, 0, 63, 0, 0, 63, 0, 0, 86, 80, 56, 76, 14, 0, 0, 0, 47, 0, 0, 0, 0, 7, 16, 17, 17, 136, 136, 254, 7, 0]);
  const goodZip = createZipArchive([{ path: '05_extended_model/cover.webp', data: riffWebp }]);
  const goodOut = await extractTimeCapsuleFromFiles([{ name: 'good.nmpack', data: goodZip }]);
  assert.ok(goodOut.coverWebpBytes && goodOut.coverWebpBytes.byteLength === riffWebp.byteLength, 'cover WebP real se adopta');
  console.log('[PASS] 11. cover.webp revalidado (S6.4)');

  // 12. Bridge en vivo: 403 ante Origin ajeno, 413 ante cuerpo gigante, preflight con token
  await testBridgeLiveGuards();

  console.log('=== ALL SECURITY TESTS (PART 2) PASSED ===');
}

// ── Parte 3 (red-team 2026-11-06): SSRF IPv6, contrabando en manifest, ataques vivos. ──

export async function runSecurityTestsPart3(): Promise<void> {
  console.log('=== Security Hardening Suite (part 3: red team) ===');

  // 13. SSRF vía IPv6: ::ffff:<privada>, link-local, ULA y :: bloqueados en ambas fronteras.
  const { validateBridgeUrl: validateBridge } = await import('../../../src/core/bridge/BridgeClient.ts');
  for (const bad of [
    'http://[::ffff:10.0.0.1]/api/enhance',
    'http://[::ffff:192.168.1.1]/x',
    'http://[::ffff:169.254.169.254]/latest/meta-data/',
    'http://[::ffff:172.16.0.1]/x',
    'http://[::ffff:8.8.8.8]/x', // mapeado público: fail-closed, usar IPv4/hostname
    'http://[fe80::1]/x',
    'http://[fc00::1]/x',
    'http://[fd00::1]/x',
    'http://[::]/x',
  ]) {
    assert.throws(() => validateAiBridgeEndpoint(bad), /blocked/, `SSRF IPv6 debe bloquearse: ${bad}`);
    assert.throws(() => validateBridge(bad), /blocked/, `bridge URL IPv6 debe bloquearse: ${bad}`);
  }
  // Loopback y público legítimo siguen pasando.
  assert.equal(validateAiBridgeEndpoint('http://[::1]:7860/api/enhance'), 'http://[::1]:7860/api/enhance');
  assert.equal(validateBridge('http://[::1]:7860/'), 'http://[::1]:7860');
  assert.equal(validateAiBridgeEndpoint('https://api.ejemplo.com/enhance'), 'https://api.ejemplo.com/enhance');
  // Decimales/hex/octal ya los normaliza WHATWG a 127.0.0.1 → loopback permitido (no SSRF).
  assert.equal(validateAiBridgeEndpoint('http://2130706433/x'), 'http://2130706433/x');
  // `user@host`: credenciales en la URL bloqueadas (paridad con validateBridgeUrl).
  assert.throws(() => validateAiBridgeEndpoint('http://evil.com@127.0.0.1/x'), /credentials/);
  console.log('[PASS] 13. SSRF IPv6 bloqueado, loopback/público intactos');

  // 14. Contrabando en manifest.json: endpoint SSRF + cover falso neutralizados al importar.
  const evilManifestConfig = {
    modelName: 'Evil',
    targetFormat: 'dual',
    complexity: 8,
    parameterSet: 0,
    masterWaveConfig: {
      promotionMethod: 'ai-bridge',
      channelLayout: 'stereo',
      targetSampleRate: 96000,
      targetBitDepth: 24,
      minLoopDurationSec: 4,
      enableBandwidthExtension: false,
      enableDenoiseGate: false,
      aiBridgeEndpoint: 'http://169.254.169.254/latest/meta-data/',
    },
    coverArtwork: {
      webpDataUrl: 'data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+',
      byteLength: 10,
      width: 512,
      height: 512,
      originalName: 'cover.webp',
      updatedAt: 'now',
    },
  };
  const clean = sanitizeImportedProcessConfig(evilManifestConfig, 7) as Record<string, unknown>;
  const cleanMw = clean.masterWaveConfig as Record<string, unknown> | undefined;
  assert.ok(
    !cleanMw || (cleanMw.aiBridgeEndpoint as string) !== 'http://169.254.169.254/latest/meta-data/',
    'el endpoint SSRF del manifest no debe sobrevivir'
  );
  assert.ok(
    !clean.coverArtwork ||
      !String((clean.coverArtwork as Record<string, unknown>).webpDataUrl ?? '').startsWith('data:image/svg'),
    'el cover falso del manifest no debe sobrevivir'
  );
  // Manifest legítimo pasa intacto.
  const goodManifestConfig = {
    modelName: 'Bueno',
    targetFormat: 'dual',
    complexity: 5,
    parameterSet: 3,
    masterWaveConfig: {
      ...(evilManifestConfig.masterWaveConfig as object),
      aiBridgeEndpoint: 'http://127.0.0.1:7860/api/enhance',
    },
  };
  const good = sanitizeImportedProcessConfig(goodManifestConfig, 7) as Record<string, unknown>;
  assert.equal((good.masterWaveConfig as Record<string, unknown>).aiBridgeEndpoint, 'http://127.0.0.1:7860/api/enhance');
  assert.equal(good.complexity, 5);
  console.log('[PASS] 14. manifest malicioso neutralizado, legítimo intacto');

  // 15. Ataques vivos al bridge: traversal, slug, download ajeno, CSRF sin preflight.
  await testBridgeLiveAttacks();

  console.log('=== ALL SECURITY TESTS (PART 3) PASSED ===');
}

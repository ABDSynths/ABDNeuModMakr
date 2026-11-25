// Session fixtures shared by the security suites.

export function baseSession(): Record<string, unknown> {
  return {
    id: 'sess1',
    name: 't',
    zones: [{ id: 'z1', lowKey: 0, rootKey: 60, highKey: 127 }],
    processConfig: { modelNumber: 1, modelName: 'M', complexity: 8, parameterSet: 0, targetFormat: 'dual' },
  };
}

// ── Parte 2 (auditoría 2026-11-06): sourceUrl, sublibraries, timeouts, cover, bridge. ──

export function sessionWithSourceUrl(sourceUrl: unknown): string {
  return JSON.stringify({
    session: {
      ...baseSession(),
      processConfig: {
        ...(baseSession().processConfig as object),
        extendedMetadata: { sourceUrl },
      },
    },
  });
}

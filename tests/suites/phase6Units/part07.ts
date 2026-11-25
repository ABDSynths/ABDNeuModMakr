// ── Phase 6 suite / part07 — 7. importHandlers.loadSampleFileIntoZone ──

import assert from 'node:assert/strict';
import { createInitialSession } from '../../../src/core/sessionFactory.ts';
import { ImportHandlers, type ImportContext } from '../../../src/app/importHandlers.ts';
import type { CoreService } from '../../../src/core/CoreService.ts';

export async function runPart07() {
  // ── 7. importHandlers.loadSampleFileIntoZone ────────────
  {
    const makeFile = (name: string) =>
      ({ name, arrayBuffer: async () => new Uint8Array([0, 1, 2, 3]).buffer }) as unknown as File;

    async function runCase(opts: {
      slot: 'low' | 'high';
      existingSampleLow: string | null;
      workingMode?: 'classic' | 'extended';
      lowVelocity: number;
    }) {
      const session = createInitialSession('T');
      session.zones[0].sampleLow = opts.existingSampleLow;
      if (opts.workingMode) session.processConfig.workingMode = opts.workingMode;
      let captured: Record<string, unknown> | null = null;
      let refreshed = 0;
      const logs: string[] = [];
      const coreMock = {
        registerSampleBuffer: (_n: string) => ({
          formatTag: 'wav',
          sampleRate: 44100,
          bitsPerSample: 16,
          numChannels: 1,
          durationSec: 1.0,
          instrument: { lowVelocity: opts.lowVelocity },
        }),
        updateZone: async (_id: string, changes: Record<string, unknown>) => {
          captured = changes;
        },
        getSession: () => session,
      } as unknown as CoreService;
      const handlers = new ImportHandlers({
        core: coreMock,
        session,
        selectedZoneId: session.zones[0].id,
        log: (m: string) => logs.push(m),
        refresh: () => refreshed++,
        bank: {},
        neuronDb: {},
      } as unknown as ImportContext);
      await handlers.loadSampleFileIntoZone(session.zones[0].id, opts.slot, makeFile('Piano_C3.wav'));
      return { captured, refreshed, logs };
    }

    // High slot with no sampleLow falls back to Low Vel
    const a = await runCase({ slot: 'high', existingSampleLow: null, lowVelocity: 80 });
    assert.deepEqual(a.captured, { sampleLow: 'Piano_C3.wav' });
    assert.equal(a.refreshed, 1);
    assert.ok(a.logs[0].includes('Low Vel'));

    // Classic mode forces velSplit 64 even when the WAV suggests 80
    const b = await runCase({ slot: 'high', existingSampleLow: 'a.wav', lowVelocity: 80 });
    assert.deepEqual(b.captured, { sampleHigh: 'Piano_C3.wav', velSplit: 64 });

    // Extended mode adopts the instrument lowVelocity
    const c = await runCase({
      slot: 'high',
      existingSampleLow: 'a.wav',
      workingMode: 'extended',
      lowVelocity: 80,
    });
    assert.deepEqual(c.captured, { sampleHigh: 'Piano_C3.wav', velSplit: 80 });

    // Empty drop list is a no-op
    const noop = new ImportHandlers({} as never);
    await noop.handleDroppedFiles({ length: 0 } as unknown as never);
  }
  console.log('[PASS] 7. importHandlers slot fallback + classic/extended velSplit');
}

// ── Phase 6 suite / part08 — 8. menuActions ──

import assert from 'node:assert/strict';
import { createInitialSession } from '../../../src/core/sessionFactory.ts';
import { MenuActions, type MenuContext } from '../../../src/app/menuActions.ts';
import type { Session } from '../../../src/core/types.ts';

export async function runPart08() {
  // ── 8. menuActions ──────────────────────────────────────
  {
    const logs: string[] = [];
    let refreshed = 0;
    const telemetry = { addLog: (m: string) => logs.push(m) };
    const mkCtx = (core: unknown, session: Session | null): MenuContext =>
      ({
        core,
        imports: {},
        shell: {
          getNavbar: () => ({}),
          getInspector: () => ({}),
          getSpectralView: () => ({}),
          getTelemetry: () => telemetry,
          getBank: () => ({}),
        },
        session,
        selectedZoneId: null,
        themes: ['a', 'b'],
        themeIndex: 0,
        log: (m: string) => logs.push(m),
        refresh: () => refreshed++,
        getActiveZone: () => null,
        getActiveZoneIndex: () => 0,
        handleStartProcess: async () => {},
        toggleSpectralPanel: () => {},
      }) as unknown as MenuContext;

    // onNewSession wires session + selection + log + refresh
    {
      logs.length = 0;
      refreshed = 0;
      const s2 = createInitialSession('Init Model');
      const ctx = mkCtx({ newSession: async () => s2 }, null);
      const menus = new MenuActions(ctx);
      await menus.buildNavbarHandlers().onNewSession();
      assert.equal(ctx.session, s2);
      assert.equal(ctx.selectedZoneId, s2.zones[0].id);
      assert.ok(logs.some((l) => l.includes('Init Model')));
      assert.equal(refreshed, 1);
    }

    // onClearZones delegates to resetZonesToSingle
    {
      logs.length = 0;
      refreshed = 0;
      const s3 = createInitialSession('Cleared');
      const ctx = mkCtx({ resetZonesToSingle: () => s3 }, null);
      new MenuActions(ctx).buildNavbarHandlers().onClearZones();
      assert.equal(ctx.session, s3);
      assert.equal(refreshed, 1);
    }

    // performUndo no-ops when history is empty
    {
      logs.length = 0;
      refreshed = 0;
      let undoCalls = 0;
      const ctx = mkCtx(
        {
          getHistoryState: () => ({ canUndo: false, canRedo: false }),
          undo: () => {
            undoCalls++;
            return null;
          },
        },
        createInitialSession('U')
      );
      new MenuActions(ctx).performUndo();
      assert.equal(undoCalls, 0);
      assert.equal(logs.length, 0);
      assert.equal(refreshed, 0);
    }

    // performUndo restores + falls back selection to zone[0]
    {
      logs.length = 0;
      refreshed = 0;
      const s4 = createInitialSession('Restored');
      const ctx = mkCtx(
        {
          getHistoryState: () => ({ canUndo: true, undoLabel: 'X' }),
          undo: () => s4,
        },
        createInitialSession('Before')
      );
      ctx.selectedZoneId = 'gone';
      new MenuActions(ctx).performUndo();
      assert.equal(ctx.session, s4);
      assert.equal(ctx.selectedZoneId, s4.zones[0].id);
      assert.ok(logs.some((l) => l === 'Undo: X'));
      assert.equal(refreshed, 1);
    }

    // performRedo restores symmetrically
    {
      logs.length = 0;
      refreshed = 0;
      const s5 = createInitialSession('Redone');
      const ctx = mkCtx(
        {
          getHistoryState: () => ({ canRedo: true, redoLabel: 'Y' }),
          redo: () => s5,
        },
        createInitialSession('Before')
      );
      new MenuActions(ctx).performRedo();
      assert.equal(ctx.session, s5);
      assert.ok(logs.some((l) => l === 'Redo: Y'));
      assert.equal(refreshed, 1);
    }
    // Drawers are mutually exclusive: opening Bank closes Telemetry and vice versa
    {
      const mkDrawer = (open: boolean) => {
        const d = {
          visible: open,
          isVisible: () => d.visible,
          toggle: () => { d.visible = !d.visible; },
          open: () => { d.visible = true; },
          close: () => { d.visible = false; },
        };
        return d;
      };
      const telemetryDrawer = mkDrawer(false);
      const bankDrawer = mkDrawer(true); // bank auto-opened by folder import
      const ctx = mkCtx({}, createInitialSession('D'));
      (ctx.shell as unknown as { getTelemetry: () => unknown }).getTelemetry = () => telemetryDrawer;
      (ctx.shell as unknown as { getBank: () => unknown }).getBank = () => bankDrawer;
      const handlers = new MenuActions(ctx).buildNavbarHandlers();

      // GAP pill click always surfaces the audit, moving Bank aside
      handlers.onOpenAudit!();
      assert.equal(telemetryDrawer.visible, true);
      assert.equal(bankDrawer.visible, false);

      // Toggling Bank open hides Telemetry
      (ctx.core as unknown as { loadBank: () => Promise<unknown> }).loadBank = async () => ({ models: [], presets: [] });
      (bankDrawer as unknown as { setBank: (b: unknown) => void }).setBank = () => {};
      await handlers.onToggleBank();
      assert.equal(bankDrawer.visible, true);
      assert.equal(telemetryDrawer.visible, false);
    }
  }
  console.log('[PASS] 8. menuActions navbar handlers + undo/redo fallback + drawer exclusivity');
}

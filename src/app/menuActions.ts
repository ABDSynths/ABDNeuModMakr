// ─────────────────────────────────────────────────────────
// MenuActions — orquestador (Oleada 2H)
//
// El estado del shell viaja en `MenuContext`; la lógica vive en `./actions/`
// (sesión, exportación, AxionikDB, handlers de navbar y atajos). Este fichero
// conserva la API pública de siempre: `new MenuActions(ctx)` y sus métodos.
// ─────────────────────────────────────────────────────────

import type { NavbarHandlers } from '../ui/Navbar';
import { saveToAxionikDb, saveToAxionikDbAs } from './actions/axionikDbOps.ts';
import { handleGlobalKeydown } from './actions/keyboardShortcuts.ts';
import type { MenuActionOps, MenuContext } from './actions/menuTypes.ts';
import { exportModel, exportModelAs, exportZoneAiff } from './actions/modelExportOps.ts';
import { buildNavbarHandlers } from './actions/navbarHandlers.ts';
import { saveSession, saveSessionAs } from './actions/sessionFileOps.ts';

export type { MenuContext, MenuShell } from './actions/menuTypes.ts';

export class MenuActions implements MenuActionOps {
  private ctx: MenuContext;

  constructor(ctx: MenuContext) {
    this.ctx = ctx;
  }

  saveSession(): Promise<void> {
    return saveSession(this.ctx);
  }

  saveSessionAs(): Promise<void> {
    return saveSessionAs(this.ctx);
  }

  exportModel(): Promise<void> {
    return exportModel(this.ctx);
  }

  exportModelAs(): Promise<void> {
    return exportModelAs(this.ctx);
  }

  exportZoneAiff(): void {
    exportZoneAiff(this.ctx);
  }

  saveToAxionikDb(): Promise<void> {
    return saveToAxionikDb(this.ctx);
  }

  saveToAxionikDbAs(): Promise<void> {
    return saveToAxionikDbAs(this.ctx);
  }

  buildNavbarHandlers(): NavbarHandlers {
    return buildNavbarHandlers(this.ctx, this);
  }

  bindUnsavedChangesGuard(): void {
    // Session state is continuously auto-persisted to localStorage on every
    // edit via WebAudioPipeline.saveSessionToStorage(). Do not block page
    // reloads or HMR with a native browser beforeunload confirmation modal.
  }

  performUndo(): void {
    this.applyHistoryStep('undo');
  }

  performRedo(): void {
    this.applyHistoryStep('redo');
  }

  /** Undo y redo comparten todo salvo la direccion y la etiqueta del historial. */
  private applyHistoryStep(direction: 'undo' | 'redo'): void {
    const state = this.ctx.core.getHistoryState();
    if (direction === 'undo' ? !state.canUndo : !state.canRedo) return;
    const label = direction === 'undo' ? state.undoLabel : state.redoLabel;
    const restored = direction === 'undo' ? this.ctx.core.undo() : this.ctx.core.redo();
    if (!restored) return;
    this.ctx.session = restored;
    if (!restored.zones.some((z) => z.id === this.ctx.selectedZoneId)) {
      this.ctx.selectedZoneId = restored.zones[0]?.id || null;
    }
    this.ctx.shell.getTelemetry().addLog(`${direction === 'undo' ? 'Undo' : 'Redo'}: ${label}`);
    this.ctx.refresh();
  }

  bindKeyboardShortcuts(): void {
    window.addEventListener('keydown', (e: KeyboardEvent) => this.handleGlobalKeydown(e));
  }

  public handleGlobalKeydown(e: KeyboardEvent): void {
    handleGlobalKeydown(this.ctx, this, e);
  }
}

// ─────────────────────────────────────────────────────────
// MenuActions — contratos del shell (Oleada 2H)
//
// `MenuContext` es el estado mutable del shell; `MenuActionOps` es la vista
// mínima de `MenuActions` que necesitan los handlers de la navbar y el teclado,
// de modo que los módulos de menú no importan la clase (sin ciclos).
// ─────────────────────────────────────────────────────────

import type { CoreService, Session } from '../../core';
import type { AppNavbar } from '../../ui/Navbar';
import type { ZoneInspector } from '../../ui/ZoneInspector';
import type { SpectralView } from '../../ui/SpectralView';
import type { TelemetryDrawer } from '../../ui/TelemetryDrawer';
import type { BankDrawer } from '../../ui/BankDrawer';
import type { ImportHandlers } from '../importHandlers';
import type { CopilotShell } from '@abdsynths/shared/components/copilot';

export interface MenuShell {
  getNavbar(): AppNavbar;
  getInspector(): ZoneInspector;
  getSpectralView(): SpectralView;
  getTelemetry(): TelemetryDrawer;
  getBank(): BankDrawer;
  getCopilot?(): CopilotShell | null;
}

export interface MenuContext {
  core: CoreService;
  imports: ImportHandlers;
  shell: MenuShell;
  session: Session | null;
  selectedZoneId: string | null;
  themes: readonly string[];
  themeIndex: number;
  log(msg: string): void;
  refresh(): void;
  getActiveZone(): import('../../core').Zone | null;
  getActiveZoneIndex(): number;
  handleStartProcess(): Promise<void>;
  toggleSpectralPanel(): void;
  openSettingsModal?: (tab?: import('../../ui/Navbar').SettingsModalTab) => void;
  openAiEngineModal?: () => void;
  openBridgeModal?: () => void;
  toggleAiAssistance?: () => void;
  selectThemeFamily?: (family: string) => void;
  cycleThemeFamily?: () => void;
  setThemeMode?: (mode: 'light' | 'dark') => void;
  toggleThemeMode?: () => void;
  openBatchModal?: () => void;
  openMusicianWizard?: () => void;
  openModelConfig?: (tab?: import('../../ui/ModelConfigModal').ModelConfigTab) => void;
  openAiCoverGenerator?: () => void;
  openAudioChopper?: () => void;
  openAudioRecorder?: () => void;
  openLoopEditor?: () => void;
  autoLoopAllZones?: () => void;
  openRawSamplerExport?: (initialFormat?: import('../../core/export/rawSamplerTypes').RawSamplerFormat) => void;
  openExportDestinationModal?: () => void;
  openUniversalImportModal?: () => void;
  openConfigHealthModal?: () => void;
}

/** Operaciones de `MenuActions` que invocan los handlers de navbar y atajos. */
export interface MenuActionOps {
  saveSession(): Promise<void>;
  saveSessionAs(): Promise<void>;
  exportModel(): Promise<void>;
  exportModelAs(): Promise<void>;
  exportZoneAiff(): void;
  saveToAxionikDb(): Promise<void>;
  saveToAxionikDbAs(): Promise<void>;
  performUndo(): void;
  performRedo(): void;
}

export type { NavbarHandlers } from '../../ui/Navbar';

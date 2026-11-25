import type { AppLocale } from '../../core/i18n';
import type { TargetFormat, WorkingMode } from '../../core/types';
import type { SettingsModalTab } from '../settings/types';

export type { SettingsModalTab };

export interface NavbarHandlers {
  onNewSession: () => void;
  onOpenSession: () => void;
  onSaveSession: () => void;
  onSaveSessionAs?: () => void;
  onSaveToAxionikDb?: () => void;
  onSaveToAxionikDbAs?: () => void;
  onImportSamples: () => void;
  onUniversalSmartImport?: () => void;
  onImportSampler?: () => void;
  onImportFolder: () => void;
  onImportByName: () => void;
  onImportModelFolder: () => void;
  onImportModel: () => void;
  onConfigureNeuronDbFolder?: () => void;
  onExportModel: () => void;
  onExportModelAs?: () => void;
  onExportSampler?: () => void;
  onOpenExportDestination?: () => void;
  onExportZoneAiff: () => void;
  onInstallPwa?: () => void;
  onOpenAiEngineModal?: () => void;
  onOpenSettingsModal?: (tab?: SettingsModalTab) => void;
  onOpenConfigHealthModal?: () => void;
  onToggleAiAssistance?: () => void;
  onOpenBridgeModal?: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onAddZone: () => void;
  onRemoveZone: () => void;
  onClearZones: () => void;
  onAutoRepairCoverage: () => void;
  onStartProcess: () => void;
  onValidateCoverage: () => void;
  onSetTargetFormat: (format: TargetFormat) => void;
  onSetWorkingMode?: (mode: WorkingMode) => void;
  onToggleZoneDrawer: () => void;
  onToggleSpectral: () => void;
  onToggleBank: () => void;
  onOpenBatchModal?: () => void;
  onOpenMusicianWizard?: () => void;
  onOpenModelConfig?: () => void;
  onOpenAiCoverGenerator?: () => void;
  onOpenAudioChopper?: () => void;
  onOpenAudioRecorder?: () => void;
  onOpenLoopEditor?: () => void;
  onAutoLoopAllZones?: () => void;
  onToggleLogs: () => void;
  onToggleCopilot?: () => void;
  /** Coverage-pill click: always surfaces the audit (never toggles it closed). Optional for backward compat. */
  onOpenAudit?: () => void;
  onSelectTheme: (theme: string) => void;
  onToggleTheme: () => void;
  onSelectThemeFamily?: (family: string) => void;
  onSetThemeMode?: (mode: 'light' | 'dark') => void;
  onToggleThemeMode?: () => void;
  /**
   * Notificación opcional, sin consumidores: el cambio de idioma no depende de
   * ella. `AppNavbar.setLocale`/`toggleLocale` llaman directamente a
   * `setAppLocale`, igual que las píldoras ES/EN de la pestaña General.
   */
  onSetLocale?: (locale: AppLocale) => void;
  /** Notificación opcional del toggle; el cambio real lo hace `toggleLocale()`. */
  onToggleLocale?: () => void;
}

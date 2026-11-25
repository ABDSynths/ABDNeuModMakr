import { tApp, type AppLocale } from '../../core/i18n';
import { toast } from '../notify';
import type { NavbarHandlers } from './types';

export interface NavbarDispatchHooks {
  setLocale: (locale: AppLocale) => void;
  toggleLocale: () => void;
  showDocModal: (mode: 'manual' | 'specs') => void;
}

export function dispatchNavbarMenuAction(
  handlers: NavbarHandlers,
  hooks: NavbarDispatchHooks,
  action: string,
  value?: unknown
): void {
  switch (action) {
    case 'newSession': handlers.onNewSession(); break;
    case 'openSession': handlers.onOpenSession(); break;
    case 'saveSession': handlers.onSaveSession(); break;
    case 'saveSessionAs': handlers.onSaveSessionAs?.(); break;
    case 'importSamples': handlers.onImportSamples(); break;
    case 'importSampler': handlers.onImportSampler?.(); break;
    case 'importFolder': handlers.onImportFolder(); break;
    case 'importByName': handlers.onImportByName(); break;
    case 'importModelFolder': handlers.onImportModelFolder(); break;
    case 'configureNeuronDbFolder': handlers.onConfigureNeuronDbFolder?.(); break;
    case 'importModel': handlers.onImportModel(); break;
    case 'saveToAxionikDb': handlers.onSaveToAxionikDb?.(); break;
    case 'saveToAxionikDbAs': handlers.onSaveToAxionikDbAs?.(); break;
    case 'exportModel': handlers.onExportModel(); break;
    case 'exportModelAs': handlers.onExportModelAs?.(); break;
    case 'exportZoneAiff': handlers.onExportZoneAiff(); break;
    case 'exportSampler': handlers.onExportSampler?.(); break;
    case 'openExportDestination': handlers.onOpenExportDestination?.(); break;
    case 'undo': handlers.onUndo(); break;
    case 'redo': handlers.onRedo(); break;
    case 'addZone': handlers.onAddZone(); break;
    case 'removeZone': handlers.onRemoveZone(); break;
    case 'clearZones': handlers.onClearZones(); break;
    case 'autoRepairCoverage': handlers.onAutoRepairCoverage(); break;
    case 'startProcess': handlers.onStartProcess(); break;
    case 'openBatchModal': handlers.onOpenBatchModal?.(); break;
    case 'openMusicianWizard': handlers.onOpenMusicianWizard?.(); break;
    case 'validateCoverage': handlers.onValidateCoverage(); break;
    case 'setTargetFormat':
      if (value === 'dual' || value === 'legacy-neuron' || value === 'modern-neural') {
        handlers.onSetTargetFormat(value);
      }
      break;
    case 'setWorkingMode':
      if (value === 'classic' || value === 'extended') handlers.onSetWorkingMode?.(value);
      break;
    case 'toggleZoneDrawer': handlers.onToggleZoneDrawer(); break;
    case 'toggleSpectral': handlers.onToggleSpectral(); break;
    case 'toggleBank': handlers.onToggleBank(); break;
    case 'toggleCopilot':
      if (handlers.onToggleCopilot) handlers.onToggleCopilot();
      else handlers.onToggleLogs();
      break;
    case 'toggleLogs': handlers.onToggleLogs(); break;
    case 'selectTheme':
      if (typeof value === 'string' && value.length > 0) handlers.onSelectTheme(value);
      break;
    case 'toggleTheme': handlers.onToggleTheme(); break;
    case 'selectThemeFamily':
      if (typeof value === 'string' && value.length > 0) handlers.onSelectThemeFamily?.(value);
      break;
    case 'setThemeMode':
      if (value === 'light' || value === 'dark') handlers.onSetThemeMode?.(value);
      break;
    case 'toggleThemeMode': handlers.onToggleThemeMode?.(); break;
    case 'setLocale':
      if (value === 'es' || value === 'en') {
        hooks.setLocale(value);
        toast(tApp('settings.langChangedToast'), 'info');
      }
      break;
    case 'toggleLocale': hooks.toggleLocale(); break;
    case 'openSettingsModal':
      if (handlers.onOpenSettingsModal) handlers.onOpenSettingsModal('general');
      else handlers.onOpenAiEngineModal?.();
      break;
    case 'openAiEngineModal':
      if (handlers.onOpenSettingsModal) handlers.onOpenSettingsModal('web');
      else handlers.onOpenAiEngineModal?.();
      break;
    case 'openBridgeModal':
      if (handlers.onOpenSettingsModal) handlers.onOpenSettingsModal('bridge');
      else handlers.onOpenBridgeModal?.();
      break;
    case 'universalSmartImport': handlers.onUniversalSmartImport?.(); break;
    case 'openConfigHealth': handlers.onOpenConfigHealthModal?.(); break;
    case 'manual': hooks.showDocModal('manual'); break;
    case 'specs': hooks.showDocModal('specs'); break;
    case 'installPwa': handlers.onInstallPwa?.(); break;
    case 'openModelConfig': handlers.onOpenModelConfig?.(); break;
    case 'openAiCoverGenerator': handlers.onOpenAiCoverGenerator?.(); break;
    case 'openAudioChopper': handlers.onOpenAudioChopper?.(); break;
    case 'openAudioRecorder': handlers.onOpenAudioRecorder?.(); break;
    case 'openLoopEditor': handlers.onOpenLoopEditor?.(); break;
    case 'autoLoopAllZones': handlers.onAutoLoopAllZones?.(); break;
  }
}

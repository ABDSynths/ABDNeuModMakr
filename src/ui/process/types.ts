import type { ParameterSetInfo, ProcessConfig, Zone } from '../../core/types';
import type { ModelConfigTab } from '../ModelConfigModal';

export interface ProcessPanelHandlers {
  onConfigChange: (config: ProcessConfig) => void;
  onStartProcess: () => void;
  onOpenMusicianWizard?: () => void;
  onOpenModelConfig?: (tab?: ModelConfigTab) => void;
  onOpenExportDestination?: () => void;
  onOpenAiCoverGenerator?: () => void;
  onOpenAiEngineModal?: () => void;
  onSelectCoverImage?: (file: File) => void;
  onRemoveCoverImage?: () => void;
  onToggleCollapse?: (isCollapsed: boolean) => void;
}

export interface ProcessValidationState {
  errors: string[];
  zones: Zone[];
}

/** Estado completo que consumen las vistas puras del panel. */
export interface ProcessPanelState {
  currentConfig: ProcessConfig;
  parameterSets: ParameterSetInfo[];
  coverageErrors: string[];
  zones: Zone[];
  isConvertingCover: boolean;
  isCollapsed: boolean;
}

export interface SufficientDataStatus {
  canGenerate: boolean;
  notice: string;
  tooltip: string;
}

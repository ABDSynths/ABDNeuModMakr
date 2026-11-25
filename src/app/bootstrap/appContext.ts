// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Shared Bootstrap Context Contract for App
// ─────────────────────────────────────────────────────────

import type { CopilotShell } from '@abdsynths/shared/components/copilot';
import type { SamplerArticulationEngine } from '@abdsynths/shared/formats/sampler';
import type {
  CoreService,
  PipelineChecklistSelection,
  ProcessConfig,
  Session,
  SublibraryInfo,
  Zone,
} from '../../core';
import type { AxionikDbModelEntry } from '../../core/bridge/BridgeClient';
import type { AiCoverGeneratorModal } from '../../ui/AiCoverGeneratorModal';
import type { AudioChopperModal } from '../../ui/AudioChopperModal';
import type { AudioRecorderModal } from '../../ui/AudioRecorderModal.ts';
import type { BankDrawer } from '../../ui/BankDrawer';
import type { BatchProcessorModal } from '../../ui/BatchProcessorModal';
import type { ConfigHealthModal } from '../../ui/ConfigHealthModal';
import type { ExportDestinationModal } from '../../ui/ExportDestinationModal';
import type { KeyboardStrip } from '../../ui/KeyboardStrip';
import type { LoopEditorModal } from '../../ui/LoopEditorModal';
import type { ModelConfigModal } from '../../ui/ModelConfigModal';
import type { MusicianWizardModal } from '../../ui/MusicianWizardModal';
import type { AppNavbar } from '../../ui/Navbar';
import type { ProcessModal } from '../../ui/ProcessModal';
import type { ProcessPanel } from '../../ui/ProcessPanel';
import type { RawSamplerExportModal } from '../../ui/RawSamplerExportModal';
import type { SettingsModal } from '../../ui/SettingsModal';
import type { SpectralView } from '../../ui/SpectralView';
import type { TelemetryDrawer } from '../../ui/TelemetryDrawer';
import type { UniversalImportModal } from '../../ui/UniversalImportModal';
import type { ZoneInspector } from '../../ui/ZoneInspector';
import type { ZoneRibbon } from '../../ui/ZoneRibbon';
import type { ImportHandlers } from '../importHandlers';
import type { MenuActions } from '../menuActions';
import type { ThemeController } from './themeController';

export type {
  AiCoverGeneratorModal,
  AppNavbar,
  AudioChopperModal,
  AudioRecorderModal,
  BankDrawer,
  BatchProcessorModal,
  ConfigHealthModal,
  CopilotShell,
  ExportDestinationModal,
  KeyboardStrip,
  LoopEditorModal,
  ModelConfigModal,
  MusicianWizardModal,
  ProcessModal,
  ProcessPanel,
  RawSamplerExportModal,
  SettingsModal,
  SpectralView,
  TelemetryDrawer,
  UniversalImportModal,
  ZoneInspector,
  ZoneRibbon,
};

export interface AppContext {
  readonly core: CoreService;
  readonly articulationEngine: SamplerArticulationEngine;
  readonly theme: ThemeController;

  session: Session | null;
  selectedZoneId: string | null;
  axionikModels: AxionikDbModelEntry[];
  sublibraries: SublibraryInfo[];
  isSpectralVisible: boolean;

  navbar: AppNavbar;
  ribbon: ZoneRibbon;
  inspector: ZoneInspector;
  spectralView: SpectralView;
  processPanel: ProcessPanel;
  keyboard: KeyboardStrip;
  processModal: ProcessModal;
  telemetryDrawer: TelemetryDrawer;
  copilotShell: CopilotShell;
  bankDrawer: BankDrawer;
  settingsModal: SettingsModal;
  batchModal: BatchProcessorModal;
  modelConfigModal: ModelConfigModal;
  aiCoverModal: AiCoverGeneratorModal;
  audioChopperModal: AudioChopperModal;
  audioRecorderModal: AudioRecorderModal;
  loopEditorModal: LoopEditorModal;
  rawSamplerExportModal: RawSamplerExportModal;
  exportDestinationModal: ExportDestinationModal;
  universalImportModal: UniversalImportModal;
  musicianWizardModal: MusicianWizardModal;
  configHealthModal: ConfigHealthModal;
  imports: ImportHandlers;
  menus: MenuActions;

  getActiveZone(): Zone | null;
  getActiveZoneIndex(): number;
  refreshUI(): void;
  updateSpectralView(activeZone: Zone | null): void;
  toggleSpectralPanel(): void;
  refreshAxionikModels(): Promise<void>;
  handleCoverImageUpload(file: File): Promise<void>;
  handleStartProcess(): Promise<void>;
  executeSingleModelProcess(
    config: ProcessConfig,
    options: {
      forceReanalyzeImported: boolean;
      checklist: PipelineChecklistSelection;
    }
  ): Promise<void>;
  handleToggleAiAssistance(): void;
  openAudioChopper(): Promise<void>;
  openLoopEditor(): void;
  handleAutoLoopAllZones(): Promise<number>;
}

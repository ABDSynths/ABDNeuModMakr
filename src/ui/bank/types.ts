// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — BankDrawer Types, State, Host & Label Helpers
// ─────────────────────────────────────────────────────────

import { classifyBankCategory } from '@abdsynths/shared/components/bank/bankCategories.js';
import type { createBankShell } from '@abdsynths/shared/components/bank/bankShell.js';
import type { NeuronDbEvaluation } from '@abdsynths/shared/formats/neuron';
import type { AxionikDbModelEntry } from '../../core/bridge/BridgeClient.ts';
import { getAppLocale, tApp } from '../../core/i18n.ts';
import type { BankSummary, SublibraryInfo } from '../../core/types.ts';
import { ICONS } from '../icons.ts';

export interface NeuronDbModelEntry {
  slot: number;
  folderName?: string;
  name: string;
  zoneCount: number | null;
  lowKey: number | null;
  highKey: number | null;
  sourceCount: number | null;
  parameterSet: number | null;
  complexity: number | null;
  stickModes: number | null;
  modelPath?: string;
  loadedMeta?: boolean;
}

const STICK_TABLE = [4, 8, 8, 12, 16, 20, 32, 32, 48, 64];

export function stickModesToComplexity(modes: number): number {
  const idx = STICK_TABLE.indexOf(modes);
  return idx >= 0 ? idx + 1 : Math.max(1, Math.min(10, Math.round(modes / 6.4)));
}

export type BankTab = 'models' | 'presets' | 'library' | 'axionik';
export type AxionikSortMode = 'ordinal' | 'name' | 'date';
export type BankDrawerShell = ReturnType<typeof createBankShell>;

export interface BankDrawerOptions {
  /** Tabs rendered by the drawer. Default `['models', 'presets']`. */
  visibleTabs?: BankTab[];
}

export interface BankDrawerHandlers {
  onSelectModel: (slot: number) => void;
  onExportModel: (slot: number) => void;
  onClearModels?: () => void;
  onConfigureNeuronDbFolder?: () => void;
  onSelectPreset?: (slot: number, name: string, modelIndex: number) => void;
  onRequestLibrary?: () => NeuronDbModelEntry[];
  onPickLibrary?: (slot: number) => void;
  onRefreshLibrary?: () => Promise<{ models: number; presets: number } | null>;
  onRequestAxionik?: () => AxionikDbModelEntry[];
  onPickAxionik?: (slug: string) => void;
  onDuplicateAxionik?: (slug: string) => void;
  onConfigureAxionikDbFolder?: () => void;
  onRefreshAxionik?: () => Promise<number | null>;
  onRequestSublibraries?: () => Promise<SublibraryInfo[]> | SublibraryInfo[];
  onCreateSublibrary?: (name: string, description?: string) => Promise<void>;
  onDeleteSublibrary?: (name: string) => Promise<void>;
  onMoveAxionikModel?: (slug: string, targetSublibrary: string) => Promise<void>;
  onReorderSublibrary?: (sublibrary: string, orderedSlugs: string[]) => Promise<void>;
}

export interface BankCardBindingHandlers {
  onCardClick: (slot: number) => void;
  onCardDblClick: (slot: number) => void;
  onAction: (info: { slot: number; action: string }) => void;
}

export interface BankDrawerState {
  isOpen: boolean;
  currentBank: BankSummary | null;
  dbEvaluation: NeuronDbEvaluation | null;
  activeTab: BankTab;
  readonly visibleTabs: BankTab[];
  filterQuery: string;
  selectedSlot: number | null;
  selectedPresetSlot: number | null;
  selectedLibrarySlot: number | null;
  selectedModelCategory: number | 'all';
  selectedLibraryCategory: string;
  selectedAxionikSlug: string | null;
  selectedAxionikCategory: string;
  selectedAxionikSublibrary: string;
  axionikSortMode: AxionikSortMode;
}

export interface BankDrawerHost {
  readonly state: BankDrawerState;
  readonly handlers: BankDrawerHandlers;
  getShell(): BankDrawerShell | null;
  setChipsUnbind(fn: (() => void) | null): void;
  renderActiveTab(): void;
  renderChips(): void;
  updateCounters(): void;
  updateFooterSelection(): void;
  bindCards(handlers: BankCardBindingHandlers): void;
  setSelectedSlot(slot: number | null): void;
  setSelectedLibrary(slot: number | null): void;
  setSelectedPreset(presetSlot: number | null): void;
  servePreset(presetSlot: number, name: string, modelIndex: number): void;
  refreshBank(): void;
  confirmClearModels(): void;
  close(): void;
}

export function getBankTabLabel(id: BankTab): string {
  if (id === 'models') return tApp('bankDrawer.tabGenerated');
  if (id === 'library') return tApp('bankDrawer.tabClassic');
  if (id === 'axionik') return tApp('bankDrawer.tabAdvanced');
  return getAppLocale() === 'es' ? 'PRESETS DE SONIDO' : 'SOUND PRESETS';
}

export function createInitialBankDrawerState(visibleTabs: BankTab[]): BankDrawerState {
  return {
    isOpen: false,
    currentBank: null,
    dbEvaluation: null,
    activeTab: visibleTabs.includes('models') ? 'models' : (visibleTabs[0] ?? 'models'),
    visibleTabs,
    filterQuery: '',
    selectedSlot: null,
    selectedPresetSlot: null,
    selectedLibrarySlot: null,
    selectedModelCategory: 'all',
    selectedLibraryCategory: 'all',
    selectedAxionikSlug: null,
    selectedAxionikCategory: 'all',
    selectedAxionikSublibrary: 'all',
    axionikSortMode: 'ordinal',
  };
}

export function getPresetCategoryInfo(
  category: string
): { icon: string; catClass: string; paramId: number } {
  const { catClass, paramId } = classifyBankCategory(category);
  return {
    icon: ICONS[`param${paramId}` as keyof typeof ICONS] || ICONS.param0,
    catClass,
    paramId,
  };
}

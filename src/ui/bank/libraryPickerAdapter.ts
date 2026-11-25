// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Library Picker Adapter (unifies NeuronDB scanning into BankDrawer)
// ─────────────────────────────────────────────────────────

import type { BankDrawer } from '../BankDrawer.ts';
import type { NeuronDbModelEntry } from './types.ts';

export interface LibraryPickerPort {
  open(
    initialEntries: NeuronDbModelEntry[],
    onPick: (slot: number) => void,
    onCancel?: () => void
  ): void;
  beginBackgroundScan(): void;
  isAborted(): boolean;
  updateEntry(entry: NeuronDbModelEntry): void;
  setScanProgress(done: number, total: number): void;
}

export function createLibraryPickerAdapter(drawer: BankDrawer): LibraryPickerPort {
  let aborted = false;
  let entriesRef: NeuronDbModelEntry[] = [];

  return {
    open(initialEntries, onPick, onCancel) {
      void onPick;
      void onCancel;
      aborted = false;
      entriesRef = initialEntries;
      drawer.openLibraryTab();
    },
    beginBackgroundScan() {
      aborted = false;
    },
    isAborted() {
      return aborted;
    },
    updateEntry(entry) {
      const idx = entriesRef.findIndex((e) => e.slot === entry.slot);
      if (idx >= 0) entriesRef[idx] = entry;
      drawer.refreshLibraryView();
    },
    setScanProgress(done, total) {
      if (done === total || done % 25 === 0) {
        drawer.refreshLibraryView();
      }
    },
  };
}

export interface BankCategoryPaletteEntry {
  slot: number;
  catClass: string;
  name: string;
  hex: string;
  darkHex: string;
}

export interface CanonicalMusicLiteral {
  en: string;
  es: string;
}

export interface CanonicalCategoryEntry {
  id: number;
  icon: string;
  neuron: string;
  music: CanonicalMusicLiteral;
  short: string;
}

export declare const CATEGORY_32_PALETTE: BankCategoryPaletteEntry[];
export declare function getCategoryColorSlot(category: string): number;
export declare function setCategoryColorSlot(category: string, slot: number): void;
export declare function getExtendedGroupColorSlot(groupName: string): number;

/** Tabla canónica única 0..9: IDs inmutables de Hartmann Neuron + multiliteral. */
export declare const CATEGORY_0_9: readonly CanonicalCategoryEntry[];

export declare const STANDARD_CATEGORY_NAMES: string[];
export declare const BANK_CATEGORY_LABELS: {
  en: Record<number, string>;
  es: Record<number, string>;
};

export declare function getCategoryLiteral(
  paramId: number,
  flavor?: 'music' | 'neuron' | 'short',
  locale?: 'en' | 'es'
): string;

export declare function getBankCategoryLabel(
  paramId: number,
  locale?: string,
  flavor?: 'music' | 'neuron' | 'short'
): string;

export declare function classifyBankCategory(category: string): {
  catClass: string;
  paramId: number;
};

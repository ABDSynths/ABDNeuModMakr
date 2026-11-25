// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Hartmann Neuron Taxonomy & Name Helpers
// ─────────────────────────────────────────────────────────

export const HARTMANN_CATEGORIES: readonly string[] = [
  'Piano / Keys',
  'Organ / Harmonium',
  'Strings / Bowed',
  'Brass / Horns',
  'Woodwinds / Reeds',
  'Guitars / Plucked',
  'Bass (Acoustic & Synth)',
  'Synth / Pads / Leads',
  'Drums / Percussion',
  'Sound FX / Natural / Scapes',
] as const;

export function getHartmannCategory(categoryId: number): string {
  const idx = Math.floor(categoryId);
  if (idx >= 0 && idx < HARTMANN_CATEGORIES.length) {
    return HARTMANN_CATEGORIES[idx];
  }
  return HARTMANN_CATEGORIES[7]; // Default to Synth / Pads / Leads
}

export function resolveHartmannCategory(input?: string | number): { id: number; name: string } {
  if (typeof input === 'number' && Number.isFinite(input)) {
    const clamped = Math.max(0, Math.min(HARTMANN_CATEGORIES.length - 1, Math.floor(input)));
    return { id: clamped, name: HARTMANN_CATEGORIES[clamped] };
  }
  if (typeof input === 'string') {
    const trimmed = input.trim().toLowerCase();
    const foundIdx = HARTMANN_CATEGORIES.findIndex((c) =>
      c.toLowerCase().includes(trimmed) || trimmed.includes(c.toLowerCase().slice(0, 4))
    );
    if (foundIdx >= 0) {
      return { id: foundIdx, name: HARTMANN_CATEGORIES[foundIdx] };
    }
  }
  return { id: 7, name: HARTMANN_CATEGORIES[7] };
}

/**
 * Bank names in ABD structured rompler must NEVER contain underscores.
 */
export function sanitizeBankName(raw: string): string {
  const cleaned = raw.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned.length > 0 ? cleaned : 'ABD Bank';
}

/**
 * Bank ID must be lower snake_case alphanumeric.
 */
export function sanitizeBankId(raw: string): string {
  const norm = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return norm.length > 0 ? norm : 'abd_bank';
}

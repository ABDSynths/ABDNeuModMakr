import { isRecord } from './constantsAndGuards.ts';

export type SessionMigrationNote = 'ai-stages-6-8-defaulted' | 'unified-surface-defaulted';

const migrationOutbox: SessionMigrationNote[] = [];

function pushMigrationNotes(notes: SessionMigrationNote[]): void {
  for (const n of notes) {
    if (!migrationOutbox.includes(n)) migrationOutbox.push(n);
  }
}

/**
 * Pure detector (never throws): reports which Fase-44 fields were absent
 * in the raw payload and therefore defaulted by validation.
 */
export function detectSessionMigrationNotes(raw: unknown): SessionMigrationNote[] {
  if (!isRecord(raw)) return [];
  const body: unknown = 'session' in raw && raw['session'] !== undefined ? raw['session'] : raw;
  if (!isRecord(body)) return [];
  const cfg = body['processConfig'];
  if (!isRecord(cfg)) return ['ai-stages-6-8-defaulted', 'unified-surface-defaulted'];
  const notes: SessionMigrationNote[] = [];
  const ai = cfg['aiConfig'];
  if (
    !isRecord(ai) ||
    ai['pitchAndSlicer'] === undefined ||
    ai['deEsser'] === undefined ||
    ai['coverArtwork'] === undefined
  ) {
    notes.push('ai-stages-6-8-defaulted');
  }
  if (!isRecord(cfg['unifiedSurfaceConfig'])) {
    notes.push('unified-surface-defaulted');
  }
  return notes;
}

/** Internal: stash migration notes for later one-shot UI consumption. */
export function noteSessionMigration(raw: unknown): void {
  pushMigrationNotes(detectSessionMigrationNotes(raw));
}

/**
 * One-shot read for the UI layer (toast/log once): returns the pending
 * migration notes and clears the outbox.
 */
export function consumeMigrationNotes(): SessionMigrationNote[] {
  return migrationOutbox.splice(0, migrationOutbox.length);
}

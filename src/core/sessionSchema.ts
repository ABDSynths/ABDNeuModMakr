// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Session JSON Schema Validation (P0.2)
// Orquestador + barrel público sobre `./schema/*` (P2.3 Oleada 2A)
// ─────────────────────────────────────────────────────────

import type { Session } from './types.ts';
import { sanitizeArticulation } from './schema/articulationSanitizer.ts';
import {
  fieldError,
  isRecord,
  MAX_SESSION_NAME_LENGTH,
  MAX_ZONE_COUNT,
  SESSION_MAGIC,
  validateIdField,
} from './schema/constantsAndGuards.ts';
import { validateProcessConfig } from './schema/processConfigValidator.ts';
import { sanitizeSfzIntrospection } from './schema/sfzSanitizer.ts';
import { validateExtendedRegions, validateZone } from './schema/zoneAndRegionValidators.ts';

export {
  ID_PATTERN,
  MAX_CUSTOM_ATTRIBUTE_COUNT,
  MAX_ENDPOINT_LENGTH,
  MAX_EXTENDED_REGION_COUNT,
  MAX_ID_LENGTH,
  MAX_MODEL_NAME_LEGACY,
  MAX_MODEL_NAME_MODERN,
  MAX_ORIGINAL_NAME_LENGTH,
  MAX_SAMPLE_NAME_LENGTH,
  MAX_SESSION_NAME_LENGTH,
  MAX_TAG_COUNT,
  MAX_WEBP_BYTES,
  MAX_WEBP_DATA_URL_LENGTH,
  MAX_ZONE_COUNT,
  SAMPLE_NAME_PATTERN,
  SESSION_MAGIC,
  SESSION_SCHEMA_VERSION,
  isSafeSampleName,
  validateAiBridgeEndpoint,
  validateIdField,
  validateSourceUrl,
  validateWebpDataUrl,
} from './schema/constantsAndGuards.ts';
export { sanitizeArticulation } from './schema/articulationSanitizer.ts';
export { sanitizeSfzIntrospection } from './schema/sfzSanitizer.ts';
export {
  sanitizeImportedProcessConfig,
  validateProcessConfig,
} from './schema/processConfigValidator.ts';
export {
  consumeMigrationNotes,
  detectSessionMigrationNotes,
  noteSessionMigration,
  type SessionMigrationNote,
} from './schema/migrationNotes.ts';

/**
 * Validates an already-parsed session payload (envelope or bare session)
 * and returns a normalized live `Session`.
 */
export function validateSessionPayload(payload: unknown): Session {
  if (!isRecord(payload)) {
    throw new Error('Invalid session JSON: root must be an object');
  }
  if ('magic' in payload && payload['magic'] !== undefined && payload['magic'] !== SESSION_MAGIC) {
    throw new Error(
      `Invalid session JSON: unrecognized magic '${String(payload['magic'])}' (expected '${SESSION_MAGIC}')`
    );
  }
  const body: unknown =
    'session' in payload && payload['session'] !== undefined ? payload['session'] : payload;
  if (!isRecord(body)) {
    throw new Error('Invalid session JSON: missing session object');
  }

  const zonesRaw = body['zones'];
  if (!Array.isArray(zonesRaw) || zonesRaw.length === 0) {
    throw new Error('Invalid session JSON: missing zones array');
  }
  if (zonesRaw.length > MAX_ZONE_COUNT) {
    throw new Error(`Invalid session JSON: too many zones (${zonesRaw.length}, max ${MAX_ZONE_COUNT})`);
  }
  const zones = zonesRaw.map((z, i) => validateZone(z, i));

  const idRaw = body['id'];
  const nameRaw = body['name'] ?? body['sessionName'];
  const createdRaw = body['createdAt'];
  const now = new Date().toISOString();

  const extendedRegions = validateExtendedRegions(body['extendedRegions']);
  const articulation = sanitizeArticulation(body['articulation']);
  const sfzIntrospection = sanitizeSfzIntrospection(body['sfzIntrospection']);

  const detectedRaw = body['detectedInstrumentCategory'];
  const detectedInstrumentCategory =
    typeof detectedRaw === 'string' && detectedRaw.trim().length > 0
      ? (() => {
          const t = detectedRaw.trim();
          if (t.length > MAX_SESSION_NAME_LENGTH) {
            throw fieldError('detectedInstrumentCategory', `must be 1..${MAX_SESSION_NAME_LENGTH}`);
          }
          return t;
        })()
      : undefined;

  const processConfig = validateProcessConfig(body['processConfig']);
  const resolvedName =
    typeof nameRaw === 'string' && nameRaw.trim().length > 0
      ? nameRaw.trim()
      : processConfig.modelName || 'Imported Session';
  if (resolvedName.length > MAX_SESSION_NAME_LENGTH) {
    throw fieldError('name', `must be 1..${MAX_SESSION_NAME_LENGTH}`);
  }
  if (/[<>]/.test(resolvedName)) {
    throw fieldError('name', 'must not contain < or >');
  }

  return {
    id: typeof idRaw === 'string' && idRaw.length > 0 ? validateIdField('id', idRaw, () => `session_${Date.now()}`) : `session_${Date.now()}`,
    name: resolvedName,
    zones,
    ...(extendedRegions ? { extendedRegions } : {}),
    ...(articulation ? { articulation } : {}),
    ...(sfzIntrospection ? { sfzIntrospection } : {}),
    ...(detectedInstrumentCategory ? { detectedInstrumentCategory } : {}),
    processConfig,
    dirty: false,
    createdAt: typeof createdRaw === 'string' ? createdRaw : now,
    modifiedAt: now,
  };
}

/**
 * Parses session JSON text and returns a normalized live `Session`.
 */
export function parseSessionJson(jsonText: string): Session {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText) as unknown;
  } catch {
    throw new Error('Invalid session JSON: malformed JSON text');
  }
  return validateSessionPayload(parsed);
}

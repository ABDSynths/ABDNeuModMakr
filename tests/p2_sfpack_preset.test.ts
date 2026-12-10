// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — SFPack preset fixture: byte-exact reconstruction
// t_preset_enc.sfpack is an encrypted archive with 1 region; its .ref.sf2
// is the original binary's own extraction.
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { decompressSfPack, parseSfPackHeader } from '../vendor/@abdsynths/shared/Code/SamplerFormats/sfpack/sfpackDecoder.ts';
import { parseUniversalSamplerCapped } from '../src/core/import/rawSamplerParsers.ts';
import {
  SF_PACK_PASSWORD_MAX_ATTEMPTS,
  withSfPackPassword,
  type SfPackPasswordPrompt,
} from '../src/ui/import/sfPackPassword.ts';

const FIXTURES = path.join('tests', 'fixtures', 'sfpack');
const PASSWORD = 'Mu\u00f1oz-\u00ff-2026-clave';

console.log('=== Starting SFPack preset fixture tests ===');

const archive = new Uint8Array(fs.readFileSync(path.join(FIXTURES, 't_preset_enc.sfpack')));
const reference = new Uint8Array(fs.readFileSync(path.join(FIXTURES, 't_preset_enc.ref.sf2')));

const header = parseSfPackHeader(archive.buffer);
assert.ok((header.flags & 0x0004) !== 0, 'preset fixture must be password protected');
assert.throws(() => decompressSfPack(archive.buffer), /password required/);
assert.throws(() => decompressSfPack(archive.buffer, 'not-the-password'), /wrong password/);

const sf2 = decompressSfPack(archive.buffer, PASSWORD);
assert.equal(sf2.length, reference.length, 'decoded length must match the reference');
assert.deepEqual(Buffer.from(sf2), Buffer.from(reference), 'preset rebuild must match the extraction byte for byte');

console.log(`[OK] t_preset_enc.sfpack -> ${sf2.length} bytes, byte identical to the extraction`);
// ── Flujo de contraseña: reintento, cancelación y estados de error ──
// El motor real juzga cada respuesta; el prompt está sustituido para poder
// probar la secuencia exacta de intentos sin DOM.
const buffer = archive.buffer.slice(0) as ArrayBuffer;
const parseWith = (password?: string) =>
  parseUniversalSamplerCapped('t_preset_enc.sfpack', buffer, undefined, undefined, undefined, password);

function scriptedAsk(answers: Array<string | null>) {
  const prompts: SfPackPasswordPrompt[] = [];
  return {
    prompts,
    ask: async (prompt: SfPackPasswordPrompt): Promise<string | null> => {
      prompts.push({ ...prompt });
      return answers[prompts.length - 1] ?? null;
    },
  };
}

// 9. Contraseña inválida primero, válida después: se reintenta y no se cancela.
const invalid = scriptedAsk(['not-the-password', PASSWORD]);
const seen: Array<string | undefined> = [];
const recovered = await withSfPackPassword(async (password) => {
  seen.push(password);
  return parseWith(password);
}, { ask: invalid.ask });
if (!recovered.ok) assert.fail(`valid password must recover the flow (${recovered.reason})`);
assert.equal(recovered.value.format, 'sf2');
assert.deepEqual(seen, [undefined, 'not-the-password', PASSWORD]);
assert.deepEqual(invalid.prompts, [
  { attempt: 0, wrongPassword: false },
  { attempt: 1, wrongPassword: true },
]);
console.log('[OK] 9. invalid password re-prompts with the wrong-password state, then unlocks');

// 10. Una respuesta vacía es un intento más, no un Cancelar encubierto.
const empty = scriptedAsk(['', PASSWORD]);
const afterEmpty = await withSfPackPassword(async (password) => parseWith(password), { ask: empty.ask });
if (!afterEmpty.ok) assert.fail(`empty answer must be retried (${afterEmpty.reason})`);
assert.equal(empty.prompts.length, 2, 'empty answer must prompt again');
assert.equal(empty.prompts[1].wrongPassword, true);
console.log('[OK] 10. empty password is retried instead of cancelling');

// 11. Cancelar (null) para el flujo con un aviso claro y sin reintentos.
let cancelledNotices = 0;
const cancelled = await withSfPackPassword(async () => parseWith(undefined), {
  ask: async () => null,
  notifyCancelled: () => {
    cancelledNotices++;
  },
  notifyExhausted: () => assert.fail('cancel must not report exhaustion'),
});
assert.deepEqual(cancelled, { ok: false, reason: 'cancelled' });
assert.equal(cancelledNotices, 1);
console.log('[OK] 11. cancel stops the import with its own error state');

// 12. Agotar los intentos: todas las respuestas se prueban y luego se para.
const alwaysWrong = scriptedAsk(
  Array.from({ length: SF_PACK_PASSWORD_MAX_ATTEMPTS }, () => 'still-wrong')
);
const attempts: Array<string | undefined> = [];
let exhaustedNotices = 0;
const exhausted = await withSfPackPassword(async (password) => {
  attempts.push(password);
  return parseWith(password);
}, {
  ask: alwaysWrong.ask,
  notifyCancelled: () => assert.fail('cancel must not fire'),
  notifyExhausted: () => {
    exhaustedNotices++;
  },
});
assert.deepEqual(exhausted, { ok: false, reason: 'attempts-exhausted' });
assert.equal(alwaysWrong.prompts.length, SF_PACK_PASSWORD_MAX_ATTEMPTS);
assert.equal(attempts.length, SF_PACK_PASSWORD_MAX_ATTEMPTS + 1);
assert.equal(exhaustedNotices, 1);
console.log(`[OK] 12. ${SF_PACK_PASSWORD_MAX_ATTEMPTS} wrong answers exhaust the flow`);

// 13. Cualquier error ajeno a la contraseña se propaga sin pedir nada.
await assert.rejects(
  withSfPackPassword(
    async () => {
      throw new Error('decoder exploded');
    },
    { ask: async () => assert.fail('non-password errors must not prompt') }
  ),
  /decoder exploded/
);
console.log('[OK] 13. non-password errors propagate unchanged');

console.log('=== All SFPack preset fixture tests passed ===');
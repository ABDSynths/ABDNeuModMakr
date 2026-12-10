#!/usr/bin/env node
// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Clean HEAD gate
//
// Exporta HEAD con `git archive` a un directorio temporal FUERA del repo y
// repite allí `npm ci` + `npm run test:types:all` + `npm run build`. Así un
// import a un fichero que solo existe en el worktree (sin versionar) falla en el
// gate en vez de compilar en local y romper un clon limpio: la copia exportada no
// lleva nada que el commit no lleve, ni siquiera `node_modules`. El build solo
// compila `src/`; el typecheck de `tsconfig.tests.json` cubre además `tests/` y
// `cli/`, donde un import huérfano también rompe un clon limpio.
//
// Uso: npm run check:head          (o `node scripts/check-clean-head.mjs`)
//      npm run check:head -- --keep   deja el temporal para inspeccionarlo
// ─────────────────────────────────────────────────────────

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KEEP = process.argv.includes('--keep') || process.env.ABD_CLEAN_HEAD_KEEP === '1';
const MAX_LISTED = 12;

let tmp = '';

/**
 * Entorno sin los ajustes que el proceso padre exporta como variables npm.
 * Un `allow-scripts` en el npmrc del usuario llega aquí como
 * `npm_config_allow_scripts` y npm 11 lo veta en instalaciones de proyecto
 * (EALLOWSCRIPTS). El gate mide el export, no la config de esta máquina.
 */
function cleanEnv() {
  const env = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (!/^npm_config_allow_scripts$/i.test(key)) env[key] = value;
  }
  return env;
}

/** Ejecuta heredando stdio y devuelve el código de salida. */
function run(command, args, cwd, shell = false, env = process.env) {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit', shell, env });
  if (result.error) throw new Error(`${command} could not start: ${result.error.message}`);
  return result.status ?? 1;
}

/** Ejecuta capturando stdout; vacío si falla (solo para mensajes de ayuda). */
function capture(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8' });
  return result.status === 0 ? (result.stdout ?? '') : '';
}

/** `npm` sin shell cuando npm deja su CLI en `npm_execpath` (evita citar rutas). */
function npm(args, cwd) {
  const env = cleanEnv();
  const cli = env.npm_execpath ?? '';
  if (/\.(?:c|m)?js$/i.test(cli)) return run(process.execPath, [cli, ...args], cwd, false, env);
  const shell = process.platform === 'win32';
  return run(shell ? 'npm.cmd' : 'npm', args, cwd, shell, env);
}

function fail(message) {
  console.error(`[check-clean-head] FAIL: ${message}`);
  const worktreeOnly = capture('git', ['ls-files', '--others', '--exclude-standard'], root)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (worktreeOnly.length > 0) {
    console.error('  Present in this worktree but NOT in HEAD (an untracked file cannot mask the gate):');
    for (const file of worktreeOnly.slice(0, MAX_LISTED)) console.error(`    ${file}`);
    if (worktreeOnly.length > MAX_LISTED) console.error(`    ... and ${worktreeOnly.length - MAX_LISTED} more`);
    console.error('  If a tracked file imports one of them, commit it or drop the import.');
  }
  return 1;
}

function check() {
  const started = Date.now();
  if (spawnSync('git', ['rev-parse', '--verify', '--quiet', 'HEAD'], { cwd: root, stdio: 'ignore' }).status !== 0) {
    return fail('there is no HEAD commit to export.');
  }

  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'abdnmm-head-'));
  const checkout = path.join(tmp, 'checkout');

  // El tar de Git Bash lee `C:\...` como `host:ruta`, así que el archivo y la
  // extracción usan nombres relativos al temporal (nunca rutas absolutas).
  console.log('[check-clean-head] 1/4 exporting HEAD with git archive...');
  const archiveFd = fs.openSync(path.join(tmp, 'head.tar'), 'w');
  const archive = spawnSync('git', ['archive', '--format=tar', 'HEAD'], {
    cwd: root,
    stdio: ['ignore', archiveFd, 'inherit'],
  });
  fs.closeSync(archiveFd);
  if (archive.error) throw new Error(`git could not start: ${archive.error.message}`);
  if (archive.status !== 0) return fail('git archive HEAD failed.');

  fs.mkdirSync(checkout);
  if (run('tar', ['-xf', 'head.tar', '-C', 'checkout'], tmp) !== 0) {
    return fail('extracting the HEAD archive failed.');
  }

  for (const required of ['package.json', 'package-lock.json']) {
    if (!fs.existsSync(path.join(checkout, required))) {
      return fail(`HEAD does not carry ${required}, so npm ci cannot run on a pristine export.`);
    }
  }

  // Un `allow-scripts` en el npmrc del usuario (o un `--userconfig` heredado)
  // hace que npm 11 rechace cualquier instalación de proyecto (EALLOWSCRIPTS).
  // El gate mide el export, no esta máquina: entorno limpio + npmrc vacío.
  const cleanNpmrc = path.join(tmp, 'npmrc');
  fs.writeFileSync(cleanNpmrc, '', 'utf8');
  console.log('[check-clean-head] 2/4 npm ci in the pristine export...');
  if (npm(['ci', '--userconfig', cleanNpmrc], checkout) !== 0) {
    return fail('npm ci failed on a pristine HEAD export (an install input such as vendor/ is not committed).');
  }

  console.log('[check-clean-head] 3/4 npm run test:types:all in the pristine export...');
  if (npm(['run', 'test:types:all'], checkout) !== 0) {
    return fail('the typecheck failed on a pristine HEAD export (a file imported by tests/ or cli/ is not committed).');
  }

  console.log('[check-clean-head] 4/4 npm run build in the pristine export...');
  if (npm(['run', 'build'], checkout) !== 0) {
    return fail('the build failed on a pristine HEAD export (a file imported by tracked code is not committed).');
  }

  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`[check-clean-head] OK: HEAD alone installs, typechecks and builds (git archive + npm ci + test:types:all + build, ${seconds}s).`);
  return 0;
}

let exitCode = 1;
try {
  exitCode = check();
} catch (error) {
  console.error(`[check-clean-head] FAIL: ${error instanceof Error ? error.message : String(error)}`);
  exitCode = 1;
} finally {
  if (tmp) {
    if (KEEP) console.error(`[check-clean-head] kept the pristine export at ${tmp}`);
    else {
      try {
        fs.rmSync(tmp, { recursive: true, force: true });
      } catch (error) {
        console.error(`[check-clean-head] could not remove ${tmp}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }
}
process.exit(exitCode);

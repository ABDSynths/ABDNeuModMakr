import { spawn, type ChildProcess } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

export interface TestResult {
  file: string;
  passed: boolean;
  durationMs: number;
  logPath: string;
  timedOut: boolean;
}

/** Techo por suite: una suite colgada no puede ocultar al resto de la bateria. */
const DEFAULT_SUITE_TIMEOUT_MS = 180_000;
export const SUITE_TIMEOUT_MS =
  Number(process.env.ABD_SUITE_TIMEOUT_MS) > 0
    ? Number(process.env.ABD_SUITE_TIMEOUT_MS)
    : DEFAULT_SUITE_TIMEOUT_MS;

/** Suite de tiempos: solo corre con el presupuesto habilitado. */
export const PERF_SUITE = 'security_perf_opt_in.test.ts';

/**
 * Entorno del proceso hijo. La suite de tiempos corre en toda la bateria
 * (`ABD_SECURITY_PERF=1`); un valor explicito manda tal cual, de modo que `0`
 * la desactiva tambien dentro de `verify`. Ninguna otra suite la recibe.
 */
export function suiteEnv(
  file: string,
  bridgeToken: string,
  base: NodeJS.ProcessEnv = process.env
): NodeJS.ProcessEnv {
  return {
    ...base,
    PYTHONDONTWRITEBYTECODE: '1',
    ...(bridgeToken ? { ABD_BRIDGE_TOKEN: bridgeToken } : {}),
    ...(file === PERF_SUITE && !base.ABD_SECURITY_PERF ? { ABD_SECURITY_PERF: '1' } : {}),
  };
}

const LOG_DIR = path.join(os.tmpdir(), 'abdneumodmakr-tests');

/** Mata el arbol completo: taskkill /T en Windows y el grupo POSIX fuera de el. */
function killTree(proc: ChildProcess): void {
  if (!proc.pid) return;
  if (process.platform === 'win32') {
    spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    return;
  }
  try {
    process.kill(-proc.pid, 'SIGKILL');
  } catch {
    proc.kill('SIGKILL');
  }
}

/** Ultimas lineas del log de una suite, para reportar el timeout sin volcar todo. */
export function logTail(logPath: string): string {
  return fs.readFileSync(logPath, 'utf8').split(/\r?\n/).slice(-20).join('\n');
}

/**
 * Ejecuta una suite con su propio techo. El stdout/stderr se replica en vivo y
 * se guarda en un log por suite; al expirar se mata el arbol y se resuelve como
 * fallo, de modo que el runner pueda seguir con la siguiente.
 */
export function runSuite(baseDir: string, file: string, bridgeToken: string): Promise<TestResult> {
  const filePath = path.join(baseDir, file);
  const command = process.platform === 'win32' ? 'cmd.exe' : 'npx';
  const args = process.platform === 'win32' ? ['/c', 'npx', 'tsx', filePath] : ['tsx', filePath];
  const startTime = Date.now();
  const logPath = path.join(LOG_DIR, `${file.replace(/[\\/]/g, '__')}.log`);
  fs.mkdirSync(LOG_DIR, { recursive: true });

  return new Promise((resolve) => {
    const log = fs.createWriteStream(logPath);
    const proc = spawn(command, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: process.platform !== 'win32',
      env: suiteEnv(file, bridgeToken),
    });
    let timedOut = false;
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (passed: boolean): void => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      log.end();
      resolve({ file, passed, durationMs: Date.now() - startTime, logPath, timedOut });
    };
    timer = setTimeout(() => {
      timedOut = true;
      killTree(proc);
      const force = setTimeout(() => finish(false), 2_000);
      force.unref();
    }, SUITE_TIMEOUT_MS);
    proc.stdout?.on('data', (chunk: Buffer) => { process.stdout.write(chunk); log.write(chunk); });
    proc.stderr?.on('data', (chunk: Buffer) => { process.stderr.write(chunk); log.write(chunk); });
    proc.on('error', (err) => {
      console.error(`Failed to spawn ${command}: ${err.message}`);
      finish(false);
    });
    proc.on('close', (code) => finish(code === 0 && !timedOut));
  });
}

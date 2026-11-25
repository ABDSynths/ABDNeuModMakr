// Guard determinista del opt-in de tiempos: `verify` ejecuta la suite de
// seguridad con presupuesto (ABD_SECURITY_PERF=1) porque `suiteEnv` se lo pasa
// al proceso hijo; un valor explicito manda, asi que `0` la desactiva tambien
// dentro de `verify`. Aqui se fija la decision y el cableado del spawn, sin
// lanzar ningun proceso hijo ni depender del reloj.
import assert from 'node:assert/strict';
import { PERF_SUITE, suiteEnv } from './support/suiteRunner.ts';
import { read, stripComments } from './support/sourceScan.ts';

const RUNNER = 'tests/support/suiteRunner.ts';
const runner = stripComments(read(RUNNER));
const perfEnv = (base: NodeJS.ProcessEnv): NodeJS.ProcessEnv => suiteEnv(PERF_SUITE, '', base);

// 1. Sin valor previo la bateria la ejecuta: es lo que hace `verify`.
assert.equal(perfEnv({}).ABD_SECURITY_PERF, '1', `verify must run ${PERF_SUITE}: suiteEnv must inject ABD_SECURITY_PERF=1`);
assert.equal(
  perfEnv({ ABD_SECURITY_PERF: '' }).ABD_SECURITY_PERF,
  '1',
  'an empty value counts as unset, not as an opt-out'
);

// 2. Un valor explicito manda: 0 la desactiva dentro de `verify`.
assert.equal(
  perfEnv({ ABD_SECURITY_PERF: '0' }).ABD_SECURITY_PERF,
  '0',
  'suiteEnv must never override an explicit ABD_SECURITY_PERF=0'
);
assert.equal(
  perfEnv({ ABD_SECURITY_PERF: '1' }).ABD_SECURITY_PERF,
  '1',
  'an explicit ABD_SECURITY_PERF=1 is preserved, not rewritten'
);

// 3. Solo esa suite recibe la variable, y el resto del entorno no se toca.
const other = suiteEnv('security_hardening.test.ts', '', { PATH: '/bin' });
assert.equal(Object.hasOwn(other, 'ABD_SECURITY_PERF'), false, 'the timing budget stays opt-in for every other suite');
assert.equal(other.PATH, '/bin', 'suiteEnv must pass the parent environment through');
assert.equal(suiteEnv(PERF_SUITE, 'tok', {}).ABD_BRIDGE_TOKEN, 'tok', 'the bridge token must survive the env helper');
assert.equal(
  Object.hasOwn(suiteEnv(PERF_SUITE, '', {}), 'ABD_BRIDGE_TOKEN'),
  false,
  'no empty bridge token in the child environment'
);

// 4. Cableado: el spawn usa el helper y la variable no se decide en otro sitio.
assert.match(runner, /env:\s*suiteEnv\(file, bridgeToken\)/, 'runSuite must spawn with env: suiteEnv(file, bridgeToken)');
assert.doesNotMatch(
  runner.replace(/export function suiteEnv\([\s\S]*?\n}\n/, ''),
  /ABD_SECURITY_PERF/,
  'ABD_SECURITY_PERF must be decided only inside suiteEnv, never hardcoded next to the spawn'
);

// 5. Y la suite sigue saltandose con cualquier valor que no sea 1 (incluido 0).
const optIn = stripComments(read(`tests/${PERF_SUITE}`));
assert.match(
  optIn,
  /if \(process\.env\.ABD_SECURITY_PERF !== '1'\)/,
  `tests/${PERF_SUITE} must keep skipping unless ABD_SECURITY_PERF is exactly 1`
);

console.log('=== Suite runner opt-in: ABD_SECURITY_PERF=1 injected for the timing suite, explicit 0 respected ===');

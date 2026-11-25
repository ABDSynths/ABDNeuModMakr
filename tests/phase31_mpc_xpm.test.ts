// ABDNeuModMakr — Fase 31: Akai MPC .xpm / .xpn import & export
// Los tests viven en `tests/suites/phase31MpcXpm/` (kit + corpus + fixtures +
// 7 parciales, todos < 200 L); este entry conserva el banner, el orden original
// y el resumen final (`n/m passed[, k skipped]`) con exit 1 si algo falla.
import { summarize } from './suites/phase31MpcXpm/kit.ts';
import { runPart01 } from './suites/phase31MpcXpm/part01.ts';
import { runPart02 } from './suites/phase31MpcXpm/part02.ts';
import { runPart03 } from './suites/phase31MpcXpm/part03.ts';
import { runPart04 } from './suites/phase31MpcXpm/part04.ts';
import { runPart05 } from './suites/phase31MpcXpm/part05.ts';
import { runPart06 } from './suites/phase31MpcXpm/part06.ts';
import { runPart07 } from './suites/phase31MpcXpm/part07.ts';

async function main(): Promise<void> {
  console.log('\nFase 31 — Akai MPC .xpm / .xpn');

  await runPart01();
  await runPart02();
  await runPart03();
  await runPart04();
  await runPart05();
  const exportedXpn = await runPart06();
  await runPart07(exportedXpn);

  summarize();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

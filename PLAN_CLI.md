# Plan Maestro de Implementación: CLI Headless (`nmm`) y Empaquetador Canónico `.abdbank` (Fase P4.1–P4.4)

> **Proyecto:** `ABDNeuModMakr` (`v1.2.0+`)  
> **Referencia de Ecosistema:** `ABDAudioLab_Cli` (`docs/ROADMAP_CLI_AND_MCP.md` + `docs/cli_reference.md`) y Contrato Rompler `ABDMCX0X` (`abd_structured_rompler` v1.0.0)  
> **Objetivo:** Implementar un CLI profesional de estándar industrial (`nmm` / `abdneumodmakr`) para **inspección, conversión universal entre 50+ formatos de sampler/audio/Neuron y creación/validación de bancos `.abdbank`**, reutilizando al 100% los motores propios del repositorio y dejando el despachador declarativo listo para conectar el **Servidor MCP (`--mcp`, Fase P4.5)** sin refactorización.

---

## 0. Instrucciones Operativas para el Modelo Ejecutor (Leer Primero)

Este documento está diseñado para ejecutarse de principio a fin **sin ambigüedades ni decisiones abiertas**. Sigue este protocolo estricto:

1. **Orden secuencial obligatorio:** Ejecuta las fases en orden estricto (`Fase 1` -> `Fase 2` -> ... -> `Fase 7`). **Nunca** avances a la siguiente fase hasta que el comando de verificación de la fase actual termine con `exit code 0`.
2. **Progreso visible:** Al terminar cada sub-tarea, marca su casilla `[ ]` -> `[x]` en este mismo archivo `PLAN_CLI.md` para dejar trazabilidad exacta en caso de cambio de turno o de modelo.
3. **Cero invención / Cero duplicación:** No reescribas parsers WAV, AIFF, FLAC, CAF, SF2, SFZ, Kontakt, MPC, EXS24, ZIP ni DSP que ya existen en `src/` y `@abdsynths/shared`. Usa **exactamente** los puntos de entrada acotados (*capped*) listados en la **Sección 5.1**.
4. **Cero dependencias externas nuevas en `package.json`:** Usa exclusivamente APIs nativas de Node.js (`node:util` `parseArgs` y `styleText`, `node:fs/promises`, `node:path`, `node:crypto`), `tsx` (ya instalado) y `esbuild` (ya presente en `node_modules`) para el bundle rápido del CLI.

---

## 1. Reglas Inquebrantables del Repositorio (Guardas Automáticas de `npm run verify`)

Antes de crear o editar cualquier archivo, ten presentes las **10 invariantes automáticas** que ejecuta `npm run verify`. Violar cualquiera de ellas romperá la suite:

| # | Guarda / Script | Qué comprueba exactamente | Cómo cumplirla siempre |
|---|---|---|---|
| **G1** | `npm run test:types` (`tsconfig.json`) | Compila **solo `src/`** con `"types": ["vite/client"]` (**SIN `@types/node`**). | **PROHIBIDO** importar `node:fs`, `node:path`, `process`, `Buffer` o `url` dentro de `src/**`. Todo `src/**` debe ser TypeScript 100% puro y agnóstico al runtime. Todo acceso a disco/consola/proceso vive en `cli/**` y `bin/**`. |
| **G2** | `npm run test:types:all` (`tsconfig.tests.json`) + `tests/p2_ci_typecheck_gate.test.ts` | Verifica que `.github/workflows/ci.yml` tenga **un único** paso de typecheck (`npm run test:types:all`) y que `tsconfig.tests.json` extienda `./tsconfig.json` e incluya `src` y `tests`. | En `tsconfig.tests.json`, cambia `"include": ["src", "tests"]` a `"include": ["src", "cli", "tests"]`. **NO** modifiques `.github/workflows/ci.yml` ni añadas otro script `test:types:*` en CI. |
| **G3** | `erasableSyntaxOnly: true` (`tsconfig.json`) | TypeScript 6.0 prohíbe sintaxis con emisión runtime propia. | **PROHIBIDO** usar `enum`, `namespace` o propiedades de parámetro en constructores (`constructor(private x: number)`). Usa uniones literales (`type X = 'a' | 'b'`), arrays `as const` y propiedades explícitas en clases. |
| **G4** | Techo modular `< 200` líneas (`p2_tests_size_guard`, `p2_live_table_sync`, oleadas P2) | Ningún fichero nuevo `.ts` en `src/`, `cli/` ni ningún `tests/**/*.test.ts` puede llegar a **200 líneas** (`lineCount` sin contar salto final). Cero ficheros `>= 500` L en `src/`. | Mantén **todos** los archivos nuevos en `src/`, `cli/` y `tests/` por debajo de **180 líneas**. Si un módulo crece, divídelo por responsabilidad antes de llegar a 180 líneas. |
| **G5** | `tests/p2_barrels_contract.test.ts` | Escanea `src/` buscando barrels (`export *` / re-exports de 2+ módulos de una carpeta). Si un barrel en `src/` no está registrado en `BARRELS`, falla. | Al crear `src/core/abdbank.ts` como barrel de `src/core/abdbank/*`, regístralo en `BARRELS` dentro de `tests/p2_barrels_contract.test.ts` con **una línea de re-export por módulo** (y declara en `private` cualquier submódulo interno no re-exportado). Los archivos bajo `cli/` están fuera de `src/` y no requieren registro ahí. |
| **G6** | `tests/p2_hygiene_tokens.test.ts` + `scripts/security-grep.mjs` | Cero `: any` / `as any` / `any[]`, cero `@ts-ignore`, cero `eval`/`new Function`, **cero emojis ni glifos Unicode** (`[\u2600-\u27BF\uFE0F]` o pares subrogados) en código, cero archivos `.log` o carpeta `.tmp` en la raíz. | Usa tipado estricto (`unknown` + type guards), cero emojis también en toda la salida del CLI (usa etiquetas ASCII limpias `[OK]`, `[WARN]`, `[ERROR]`, `[INFO]`, `->`), y añade `'cli'` a `TARGETS[0].dirs` en `scripts/security-grep.mjs`. |
| **G7** | `scripts/check-dist-assets.mjs` + `tests/portability_contract.test.ts` | Falla si aparece cualquier ruta local (`C:\Users\...`, `D:\desarrollos\...`, `/Users/...`, `/home/...`) en `src/`, `index.html`, `bridge/` o `dist/`. | Usa exclusivamente rutas relativas en ejemplos de ayuda, comentarios y tests (`./banks/Piano.sf2`, `./out/Studio.abdbank`). |
| **G8** | `scripts/i18n-inventory.mjs --check` | Escanea `src/**/*.ts` buscando literales en propiedades UI (`label:`, `text:`, `caption:`, `message:`, `hint:`, `emptyText:`, `confirmText:`, `cancelText:`). Si cambia el inventario y no coincide con `DOCS/I18N_STRING_INVENTORY.md`, falla. | En `src/core/abdbank/*` usa nombres de propiedad de dominio (`summary`, `detail`, `reason`, `issueCode`, `titleText` -> evita `label:`/`message:`/`text:`/`hint:`). Si aun así `npm run check:i18n` detecta cambios legítimos en `src/`, ejecuta `node scripts/i18n-inventory.mjs` para sincronizar `DOCS/I18N_STRING_INVENTORY.md`. |
| **G9** | `tests/p2_tests_size_guard.test.ts` (`TESTS_LINE_BUDGET`) | Comprueba igualdad **EXACTA** (`assert.equal(testLines, TESTS_LINE_BUDGET)`) sobre la suma total de líneas de todos los `.ts` dentro de `tests/`, y prohíbe `*.test.ts` dentro de `tests/suites/**`. | Pon los entrypoints `tests/cli_*.test.ts` (`< 180` L) en `tests/` y sus partes auxiliares en `tests/suites/cli/*.ts` (`< 180` L, extensión `.ts`, **nunca** `.test.ts`). Al terminar de escribir/editar tests, ejecuta `npx tsx tests/p2_tests_size_guard.test.ts`, lee el número exacto reportado y actualiza **solo** la constante `TESTS_LINE_BUDGET` (jamás toques `ALLOWANCE` ni `LEGACY_ROW_BUDGET`). |
| **G10** | Trampa de `Buffer.buffer` compartido en Node.js | En Node.js, `fs.readFile` devuelve un `Buffer` que para archivos pequeños (`< 4 KB`) comparte un `ArrayBuffer` interno de 8 KB con `byteOffset > 0`. Pasar `buf.buffer` directo a `new DataView(buffer)` lee basura desde el offset `0` del pool y corrompe cabeceras RIFF/SF2/ZIP. | En `cli/intake/fsUtils.ts`, convierte **siempre** todo `Buffer`/`Uint8Array` leído de disco con `toExactArrayBuffer(bytes)` (`const copy = new Uint8Array(bytes.byteLength); copy.set(bytes); return copy.buffer;`). **Prohibido** usar `.buffer` crudo de un `Buffer` de Node. |

---

## 2. Arquitectura del CLI y Convergencia con Futuro MCP (`P4.5`)

Siguiendo la regla de **Cero Duplicación y Fuente Única Declarativa** probada en `ABDAudioLab_Cli`:

```mermaid
flowchart LR
    Shared["@abdsynths/shared + src/formats/* (Capped Parsers & Exporters)"] --> Core["src/core/* + src/core/abdbank/* (100% Pure TS, Zero Node APIs)"]
    Core --> Intake["cli/intake/* + cli/export/* (Node FS Safe Adapters + Sibling/Include Resolution)"]
    Schema["cli/schema/* (Declarative Command & Flag Registry SSOT)"] --> Args["cli/args.ts + cli/render/help.ts (Parser, Levenshtein Hints, Help, Completions, --schema)"]
    Schema --> Dispatch["cli/dispatcher.ts (JSON-Serializable Request -> Structured CliResult + ExitCode)"]
    Intake --> Dispatch
    Args --> Main["cli/main.ts + bin/nmm.mjs + nmm.bat (Terminal stdout/stderr)"]
    Main --> Dispatch
    Dispatch -.->|"Fase P4.5 (Listo sin refactor)"| Mcp["Futuro --mcp (JSON-RPC 2.0 stdio tools/list & tools/call)"]
```

### 2.1 Mejores Prácticas de Mercado Aplicadas al CLI
1. **Separación estricta `stdout` vs `stderr` (Pipeline-safe):**
   - `stdout`: recibe **únicamente** el resultado final solicitado (tabla/resumen humano por defecto, o JSON válido con `--json` / `--output-format json|pretty`, o Markdown con `--output-format markdown`, o esquema con `--schema`, o script de autocompletado). Así `nmm inspect bank.sf2 --json | jq .` jamás se contamina con logs intermedios.
   - `stderr`: recibe mensajes de progreso (`[1/4] Parsing...`), advertencias (`[WARN]`) y errores (`[ERROR]`), suprimibles los de progreso con `-q, --quiet`.
2. **Colores ANSI inteligentes y Cero Emojis:**
   - Usa `styleText` de `node:util` condicionado a una función `shouldUseColor(stream, flags)`: desactiva color automáticamente si se pasa `--no-color`, existe la variable de entorno `NO_COLOR`, `TERM === 'dumb'` o `!stream.isTTY` (salvo `FORCE_COLOR=1`).
3. **Descubribilidad y Ergonomía:**
   - Invocación sin argumentos (`nmm`): imprime Guía de Inicio Rápido compacta (versión, subcomandos esenciales y 5 ejemplos reales copiables) y devuelve código `0`.
   - Ayuda jerárquica: `nmm --help`, `nmm <cmd> --help`, `nmm help <cmd>`, `nmm bank --help`, `nmm bank build --help`.
   - **Sugerencias ante errores tipográficos (*Did you mean?*):** distancia de edición de Levenshtein (`<= 2`) cuando el usuario escribe mal un comando (`convet` -> `convert`), un flag (`--formt` -> `--output-format` / `--to`) o un ID de formato (`dsprest` -> `dspreset`).
   - **Inferencia inteligente de formato destino:** en `nmm convert Piano.sf2 -o ./out/Piano.abdbank`, si `--to` se omite y `-o` termina en una extensión unívoca conocida (`.abdbank`, `.sf2`, `.sfz`, `.dspreset`, `.nki`, `.xpm`, `.xpn`, `.dls`, `.xrni`, `.pti`, `.nmmodel`, `.wav`, `.aif`, `.flac`, `.abdsmpl.zip`), infiere `--to` automáticamente.
   - **Protección contra sobrescritura accidental:** ningún comando pisa un archivo existente en disco salvo que el usuario pase `-f, --overwrite`. Con `--dry-run` ejecuta toda la ingesta, DSP y validación preflight mostrando qué archivos y tamaños escribiría sin tocar el disco.
4. **Códigos de Salida Deterministas (Estándar CI/CD alineado con `ABDAudioLab_Cli`):**

| Código | Constante | Significado | Cuándo se devuelve |
|---|---|---|---|
| `0` | `EXIT_OK` | Éxito completo | Operación completada sin errores (o lote `batch` con `--allow-partial`). |
| `1` | `EXIT_RUNTIME_ERROR` | Error de E/S o ejecución | Archivo de entrada inexistente, binario/audio corrupto, destino ya existe sin `--overwrite`, fallo de escritura. |
| `2` | `EXIT_USAGE_ERROR` | Error de sintaxis o dominio | Subcomando o flag desconocido, falta argumento requerido, formato desconocido, valor fuera de rango, JSON de `--manifest`/`--recipe` malformado. |
| `3` | `EXIT_GATE_FAILED` | Fallo de Preflight / Contrato | `--fail-on warning` o `--fail-on incompatibility` disparado, parche cifrado con DRM (p. ej. Kontakt monolito protegido), o `bank validate` detecta incumplimientos del contrato `.abdbank`. |

---

## 3. Especificación Canónica de `.abdbank` (`abd_structured_rompler` v1.0.0)

> **ATENCIÓN CRÍTICA:** El escritor básico actual `AbdRomplerWriter.ts` en `vendor/@abdsynths/shared` tiene limitaciones respecto al contrato real consumido por `ABDMCX0X` (`McxAbdbankParser.ts` + loader C++ + `abdbank_contract.py`). Nuestro módulo `src/core/abdbank/` debe cumplir **el 100% del contrato canónico v1.0.0** y usarse tanto desde `nmm bank build` como cuando `nmm convert --to abdbank` exporta uno o múltiples instrumentos.

### 3.1 Reglas Obligatorias del Contenedor y `manifest.json`
1. **ZIP sin compresión (`ZIP_STORED`, método `0`):** Usa `createZipArchive(entries)` de `@abdsynths/shared/formats/neuron` (emite método `0`).
2. **`manifest.json` SIEMPRE como primera entrada del ZIP (`entries[0]`):** Permite a los hosts (`fetchAbdbankManifestSlice`) leer el catálogo por streaming de los primeros KB sin descargar cientos de MB de muestras.
3. **Serialización JSON COMPACTA (`JSON.stringify(manifest)` SIN espacios ni saltos de línea):** El escáner nativo C++ legacy busca literalmente la subcadena `{"id":` en cada descriptor de `wavePool`. Por tanto:
   - Serializa `manifest.json` con `JSON.stringify(manifest)` (compacto, nunca `JSON.stringify(manifest, null, 2)`).
   - En cada objeto de `wavePool[]`, la propiedad **`id` DEBE ser la primera clave insertada** (`{ id, name, sourceKind: 'pcm_zone', ... }`).
4. **Identidad en raíz del manifiesto:**
   - `"schemaVersion": "1.0.0"`
   - `"formatId": "abd_structured_rompler"`
   - `"bankId"`: string `snake_case` no vacío (`^[a-z0-9]+(?:_[a-z0-9]+)*$`), derivado de `--bank-id` o de `bankName`/nombre de archivo.
   - `"bankName"`: nombre legible para humanos **SIN guiones bajos (`_`)** (reemplazar `_` por espacio y colapsar espacios, máx. 120 caracteres). **Un `_` en `bankName` es rechazado por el validador contractual.**
   - `"author"` (por defecto `"ABDSynths"`), `"description"` (opcional), `"targetHardwareFamily"` (por defecto `"Roland MC-303 / JV Series Clean-Room Compatible"`), `"coverWebpDataUrl"` (opcional, validada `<= 600_000` chars y cabecera `<= 2048` px con `isSafeCoverDataUrl`; si se aporta portada en archivo `.webp`/`.png`/`.jpg`, embébela además como entrada `cover.webp` o imagen en `ZIP_STORED`).
5. **Entradas de `wavePool[]` y Deduplicación de Audio:**
   - Ruta de audio dentro del ZIP: `samples/w_0000.wav`, `samples/w_0001.wav`, ... (WAV RIFF PCM16 por defecto o PCM24 según `--resolution`).
   - **Deduplicación automática:** calcula hash SHA-256 (o FNV-1a 64-bit en puro TS sobre bytes del WAV + `rootKey` + `loopStartFrame` + `loopEndFrame` + `playMode`) para que si 30 presets de un `.sf2` o carpeta comparten la misma muestra PCM, solo se guarde **una vez** en `samples/` y en `wavePool[]`.
   - Campos obligatorios por onda: `id` (`"w_0000"`), `name` (legible sin extensión), `sourceKind: "pcm_zone"`, `stereo: boolean`, `assetUriLeft: "samples/w_0000.wav"`, `assetUriRight` (igual a `assetUriLeft` si `stereo === true`, omitido si mono), `playMode: "forward" | "pingpong" | "oneshot"`, `rootKey` (`0..127`), `fineTuneCents`, `loopStartFrame`, `loopEndFrame`.
6. **Taxonomía Hartmann Neuron `0..9` obligatoria en `tones[]` y `drumKits[]`:**
   Cada elemento de `tones[]` y `drumKits[]` DEBE incluir `"categoryId"` (entero `0..9`) y `"category"` con la etiqueta canónica exacta:
   - `0`: `"Default Set / Synth & Leads"`
   - `1`: `"Stringed / Bowed / Strings & Ensemble"`
   - `2`: `"Plucked & Bells / Bells & Mallets"`
   - `3`: `"Plucked & Picked / Bass & Plucked"`
   - `4`: `"Carpet Shop / Warm Pads & Choirs"`
   - `5`: `"Piano etc. / Keys, Pianos & Organs"`
   - `6`: `"Woodwinds / Winds & Brass"`
   - `7`: `"Extreme Pads / Motion Pads & Atmos"`
   - `8`: `"Loop Factory / Drums, Perc & Loops"` (por defecto para kits rítmicos)
   - `9`: `"Multipurpose / SFX, Drones & Exp."` (por defecto para kits FX/SFX)
7. **Estructura de `tones[]` (Instrumentos Cromáticos):**
   - `id`: `"tone_001"`, `"tone_002"`, ...
   - `name`: nombre limpio sin `_`, `subBank?: string`, `categoryId: 0..9`, `category: string`, `structureMode: "parallel"` (o valor válido de `McxStructureMode`), `outputCharacter: "hd_studio" | "rompler_16bit_32k" | "sampler_12bit"`.
   - `partials`: `1..4` objetos `McxPartialConfig` (`slot: 1 | 2 | 3 | 4`, `enabled: true`, `sourceKind: "pcm_zone"`, `waveId` no vacío apuntando a `wavePool`, `velLo`, `velHi`, `levelDb`, `pan`, `coarseSemitones`, `fineCents`, `filterModel`, `cutoffHz`, `resonance`, y `ampEnv4T4L` mapeado desde `articulation.ampEnv` si existe).
   - *Nota multi-zona:* Todas las muestras únicas de las regiones del instrumento se registran en `wavePool[]` (para que sigan disponibles en el selector de ondas del Rompler), y los hasta 4 parciales del `McxTonePatch` seleccionan de forma determinista las capas de velocidad / regiones centrales más representativas del instrumento (p. ej. alrededor de C4=60 o distribuidas uniformemente por el rango de notas/velocidades). Si el instrumento original tenía `> 4` zonas cromáticas, añade un aviso informativo en el reporte (`INFO_ROMPLER_4PARTIAL_SUMMARY`).
8. **Estructura de `drumKits[]` (Kits de Batería / Percusión):**
   - Se genera un `McxDrumKitPatch` cuando el preset es de batería (banco MIDI `128` en SF2, `keyMappingMode === 'drum'`, categoría `Drums` / `8`, o flag `--drum-kit`).
   - `id`: `"kit_001"`, ..., `name`, `subBank?`, `categoryId` (`8` o `9`), `category`, `drumMapMode` (`"gm_standard"` o `"roland_gs_mc"`).
   - **REGLA CRÍTICA en `slots[]`:** Cada slot DEBE incluir **AMBAS** propiedades `"waveId": wid` **Y** `"toneId": wid` con el mismo ID de `wavePool`, además de `midiNote` (`0..127`, priorizando el rango GM `35..81` cuando las muestras entrantes no traen nota asignada), `name` descriptivo del golpe, `muteGroup`, `level` (`Math.pow(10, volumeDb / 20)`), `pan` (`pan / 50`), `cutoffHzOverride`, `triggerMode` (`"one_shot"` o `"gated"`).

---

## 4. Superficie Completa de Comandos y Flags del CLI (`nmm`)

### 4.1 Formas de Lanzamiento Soportadas
1. **Script Windows directo en raíz:** `.\nmm.bat <comando> [opciones]` (invoca el bundle rápido `dist-cli/nmm.mjs` si existe, o `node_modules\.bin\tsx.cmd cli/main.ts` en desarrollo).
2. **Binario Node ESM (`package.json` `"bin"`):** `node ./bin/nmm.mjs <comando>` (o `npx nmm <comando>` / `npm link` -> `nmm` y `abdneumodmakr`).
3. **Script NPM de desarrollo:** `npm run cli -- <comando> [opciones]`.
4. **Bundle precompilado ultrarrápido (< 50 ms arranque):** `npm run build:cli` genera `dist-cli/nmm.mjs` con `esbuild` (`platform: 'node'`, `format: 'esm'`, `target: 'node20'`). Añade `dist-cli/` a `.gitignore`.

### 4.2 Opciones Globales (Disponibles en todos los comandos)
- `-h, --help`: Muestra ayuda contextual del comando actual (o ayuda general si no hay comando).
- `-v, --version`: Muestra versión del paquete, motor Node y modo de ejecución.
- `--output-format <summary|pretty|json|markdown>`: Formato de salida en `stdout` (por defecto `summary`).
- `--json`: Atajo equivalente a `--output-format pretty` (emite JSON indentado válido en `stdout`).
- `--report-out <ruta>`: Guarda además el informe estructurado en disco (creando carpetas padre si no existen).
- `-q, --quiet`: Silencia logs de progreso e informativos en `stderr` (solo emite errores).
- `--no-color`: Desactiva colores ANSI.

### 4.3 Subcomandos Detallados

#### 1) `nmm formats` (y flag raíz `nmm --list-formats`)
Lista todos los formatos soportados de lectura y escritura, agrupados por familia (`abdbank`, `neuron`, `sampler`, `vintage_disk`, `audio`).
- Flags: `--direction <in|out|all>` (defecto `all`), `--family <all|bank|neuron|sampler|vintage|audio>`, `--search <texto>`.

#### 2) `nmm inspect <input>`
Inspecciona sin modificar cualquier archivo, contenedor multi-programa, imagen ISO/disco vintage, `.sf2`, `.sfz`, `.abdbank`, Cápsula del Tiempo `.zip`, carpeta `.model` o carpeta de muestras.
- Flags:
  - `-p, --program <id|index|nombre>`: Inspecciona en detalle un preset/programa/modelo concreto dentro de un contenedor multi-instrumento.
  - `--check-target <formato>`: Ejecuta además `analyzeRawSamplerPreflight` simulando la exportación hacia `<formato>`.
  - `--working-mode <classic|extended>`: Modo de evaluación para el preflight de entrada (defecto `extended`).

#### 3) `nmm convert <input...>`
Convierte uno o varios archivos/carpetas de entrada hacia uno o múltiples formatos de salida usando las funciones nativas del proyecto.
- Flags de destino y selección:
  - `-t, --to <fmt[,fmt...]>`: Uno o varios formatos destino separados por coma (repetible). Soporta:
    - los **49 `RawSamplerFormat`** (`abdbank`, `abdsmpl`, `sf2`, `sfz`, `dspreset`, `nki`, `vstpreset`, `multisample`, `mpc_xpm`, `mpc_xpn`, `ableton_adv`, `exs24`, `tal_sampler`, `tx16wx`, `korg_kmp`, `korg_modern`, `dls`, `akai_disk`, `emu_disk`, `roland_disk`, `ensoniq_disk`, `yamaha_disk`, `music1010`, `deluge`, `renoise`, `bliss`, `polyend_pti`, `waldorf_qpat`, `opxy`, `tonverk`, `disting_ex`, `prophet_x`, `isla_s2400`, `third_wave`, `zencore`, `akai_akp`, `mpc_classic`, `kurzweil`, `casio_fz`, `yamaha_ysfc`, `synclavier`, `fairlight_cmi`, `akai_mesa`, `reason_nnxt`, `directwave`, `soundbox`, `omnisphere`, `ni_maschine`, `neuron_bank`, `sample_chain`),
    - destinos **Hartmann / Axionik**: `time_capsule` (alias `capsule`), `neuron_model` (alias `model`), `nmmodel` (alias `neuronikmodel`), `axionikdb`,
    - destinos **Audio Puro**: `wav`, `aiff`, `flac`.
    - *(Si se omite `--to`, se infiere de la extensión de `--out`; si tampoco es deducible, devuelve código `2` con sugerencia clara).*
  - `-o, --out <archivo-o-carpeta>`: Ruta de salida (archivo directo si es 1 entrada -> 1 archivo; carpeta si hay múltiples entradas, múltiples `--to`, `--all-programs` con `--split-programs` o `--unpack`). Si se omite, escribe junto al archivo de entrada cambiando la extensión (sin pisar salvo `--overwrite`).
  - `-p, --program <id|index|nombre>`: Selecciona un programa concreto en contenedores multi-preset.
  - `--all-programs`: Procesa todos los presets/programas del contenedor. *(Comportamiento inteligente: si `--to abdbank` y NO se pasa `--split-programs`, empaqueta TODOS los programas del contenedor en un único `.abdbank` multi-instrumento deduplicado; en otros formatos o con `--split-programs`, genera un archivo por programa en la carpeta `--out`).*
  - `--split-programs`: Fuerza un archivo individual por cada programa incluso cuando `--to abdbank`.
  - `--unpack`: Si el exportador produce un paquete `.zip` con carpeta `Samples/` (como `sfz`, `dspreset`, `nki`, `exs24`, `time_capsule`, `neuron_model`), lo extrae directamente como estructura de directorios en `--out`.
  - `-f, --overwrite`: Permite sobrescribir archivos existentes.
  - `--dry-run`: Simula toda la conversión y preflight sin escribir en disco.
- Flags de Audio, DSP Nativo y Metadatos:
  - `--sample-rate <original|44100|48000|96000>` (defecto `original`)
  - `--resolution <original|pcm16|pcm24>` (defecto `original`)
  - `--normalize <none|0db|minus_0_3db>` (defecto `none`)
  - `--working-mode <classic|extended>` (defecto `extended`, salvo `neuron_model` que usa `classic`)
  - `--auto-loop`: Calcula puntos de bucle sin clics (`computeBatchAutoLoopForZones`) en zonas sin loop.
  - `--auto-slice`: Trocea audio continuo antes de mapear (`AudioSlicerEngine` vía `core.slicer.sliceAudioBuffer`).
  - `--slice-mode <drum|chromatic>` (defecto `drum`) y `--bpm <30..300>` (defecto `120`).
  - `--auto-pitch`: Detecta nota raíz F0 y Parameter Set `0..9` (`autoDetectZonePitchAndParameterSet`).
  - `--repair-coverage`: Extiende zonas para cubrir `0..127` sin huecos (`autoRepairCoverage`).
  - `--trim-silence` y `--dc-block`: Acondiciona muestras con `core.takes` (`trimSilence`, `dcBlock`).
  - `--name <str>`, `--author <str>`, `--vendor <str>`, `--license <str>`, `--description <str>`, `--parameter-set <0..9>`, `--complexity <1..10>`, `--slot <0..511>`, `--sublibrary <str>`.
  - `--fail-on <none|incompatibility|warning>` (defecto `incompatibility`; con `warning` devuelve código `3` si hay advertencias de preflight).

#### 4) `nmm bank <build|validate|inspect|extract>`
Gestión especializada de bancos `.abdbank` (`abd_structured_rompler` v1.0.0):
- **`nmm bank build [inputs...] -o <salida.abdbank>`**:
  - Acepta múltiples archivos/carpetas heterogéneas (`.sf2`, `.sfz`, `.dspreset`, `.xpm`, `.xpn`, `.dls`, `.iso`, `.model`, Cápsulas `.zip`, otros `.abdbank` para fusionarlos, o carpetas de `.wav`/`.flac`/`.aif`) **o** `--recipe <receta.json>`.
  - Flags específicos: `--recipe <json>`, `--bank-id <id>`, `--bank-name "<Nombre>"`, `--author "<Autor>"`, `--description "<Texto>"`, `--sub-bank "<SubBanco>"`, `--cover <imagen.webp|png>`, `--drum-kit` (fuerza modo kit), `--chromatic` (fuerza modo cromático), `--drum-map <gm_standard|roland_gs_mc|yamaha_xg_xs|korg_ai2_n5|hardware_native|proprietary_custom>`, `--output-character <hd_studio|rompler_16bit_32k|sampler_12bit>`, `--sample-rate`, `--resolution`, `--normalize`, `--auto-loop`, `--overwrite`, `--dry-run`.
  - Ejecuta siempre `validateAbdbankArchive` en memoria antes de escribir en disco.
- **`nmm bank validate <archivo.abdbank...>`**:
  - Audita el cumplimiento estricto de todas las reglas de la Sección 3.1. Devuelve `0` si todos los bancos son válidos o `3` si alguno incumple el contrato, detallando cada desviación.
- **`nmm bank inspect <archivo.abdbank>`**:
  - Muestra resumen de cabecera, portada, tabla de `tones[]`, tabla de `drumKits[]`, estadísticas de `wavePool[]` (muestras, canales, loops, duración total, tamaño en bytes) y estado de validación contractual.
- **`nmm bank extract <archivo.abdbank> -o <carpeta>`**:
  - Extrae los tonos y kits del `.abdbank` hacia el formato indicado con `--to <sfz|dspreset|wav|sf2|...>` (defecto `sfz` desempaquetado o `wav` si solo se piden ondas con `--waves-only`), filtrable con `-p, --program <id|nombre>`.

#### 5) `nmm batch`
Procesamiento desatendido reproducible para CI/CD y librerías masivas (espejo de `ABDAudioLab_Cli --manifest`):
- Modo 1 (`--manifest <batch.json>`): ejecuta un array `jobs[]` donde cada job puede ser de tipo `"convert"` o `"bank-build"`, con sus opciones propias y rutas relativas al directorio del `manifest.json`.
- Modo 2 (`nmm batch <carpeta-entrada> --to <fmt> -o <out>`): escanea recursivamente la carpeta agrupando instrumentos (usando `FolderBatchExtractor` / `Sf2BatchExtractor` e ingesta universal) y los convierte en lote.
- Flags: `--manifest <json>`, `--allow-partial` (devuelve `0` aunque algún job falle, registrando el error en el informe), `--overwrite`, `--dry-run`, `--fail-on`.

#### 6) `nmm completions <powershell|bash|zsh>` y `nmm --schema`
- `completions`: imprime en `stdout` el script de autocompletado para la shell indicada generado dinámicamente desde `CLI_COMMAND_REGISTRY`.
- `--schema`: imprime en `stdout` el contrato JSON completo de comandos, subcomandos, flags, tipos, códigos de salida y formatos soportados.

---

## 5. Mapa Exacto de Módulos y Reutilización del Código Existente

### 5.1 Puntos de Entrada Existentes de Obligada Reutilización (Cero Forks)
Usa **exactamente** estos imports desde `cli/` o `src/core/`:
- **ZIP acotado y empaquetado `ZIP_STORED`:** `indexZipArchive`, `createZipArchive`, `assertZipIndexWithinCaps`, `extractZipEntryCapped`, `parseZipArchiveCapped` desde `../src/formats/ZipArchive.ts` (o ruta relativa correspondiente).
- **Audio WAV/AIFF/FLAC/CAF acotado + Resample:** `decodeWav`, `decodeAiff`, `decodeCaf`, `decodeFlac`, `transcodeAnyAudioToWavBuffer`, `encodeWavPcm16`, `encodeWavPcm24`, `encodeAiffPcm16`, `encodeFlacPcm16`, `resampleAudioChannel`, `isSupportedAudioFileName` desde `../src/core/dsp/WavDecoder.ts`.
- **REX2 / Slices acotados:** `decompressRx2Audio`, `isRx2Buffer` desde `../src/core/dsp/DwopDecompressor.ts` y `parseSliceFileCapped` desde `../src/core/dsp/SliceFileParser.ts`.
- **SoundFont 2 (`.sf2`) acotado:** `listSf2Presets`, `importSf2PresetToNativeCapped`, `assertSf2SampleBoundsSafe` desde `../src/formats/Sf2Parser.ts`.
- **SFZ (`.sfz`) acotado:** `importSfzToNativeCapped`, `assertSfzTextBoundsSafe`, `MAX_SFZ_TEXT_BYTES` desde `../src/formats/SfzParser.ts`.
- **40+ Samplers & Discos Vintage acotados:** `listZipSamplerProgramsCapped`, `parseUniversalSamplerCapped` desde `../src/core/import/rawSamplerParsers.ts`.
- **Preflight de Entrada y Adaptación Classic/Extended:** `analyzeImportPreflight`, `applyPreflightImportAdaptations` desde `../src/core/import/importPreflight.ts`, y `buildArticulationFromParsedPreset`, `buildExtendedMetadataFromParsedPreset` desde `../src/core/import/presetPropagation.ts`.
- **Hartmann Neuron / `NeuronDB` / Cápsula del Tiempo:** `isNeuronBankOrModelInput`, `listNeuronBankModels`, `parseNeuronBankOrModelToPreset` desde `../src/core/import/neuronBankImporter.ts`, y `extractTimeCapsuleFromFiles`, `buildTimeCapsuleZipArchive` desde `../src/core/timeCapsule.ts`.
- **Sesión JSON validada:** `parseSessionJson` desde `../src/core/sessionSchema.ts` (si existe como tal; verifica el nombre exacto exportado en `src/core/sessionSchema.ts` antes de importarlo — es `validateAndMigrateSession` / revisa `src/core/sessionSchema.ts` al empezar Fase 3).
- **Exportador Multi-Formato Raw (49 formatos) y Preflight de Salida:** `exportRawSamplerLibrary` desde `../src/core/export/RawSamplerExporter.ts`, `analyzeRawSamplerPreflight`, `extractUniformSamplerRegions`, `SAMPLER_FORMAT_METADATA` desde `../src/core/export/rawSamplerPreflight.ts`, y tipos `RawSamplerFormat`, `RawExportOptions` desde `../src/core/export/rawSamplerTypes.ts`.
- **Pipeline Completo (DSP, AutoLoop, Slicer, Pitch, Modelos Neuron):** `WebAudioPipeline` desde `../src/core/WebAudioPipeline.ts` (**recuerda llamar siempre a `pipeline.dispose()` en un bloque `finally`**) y `computeBatchAutoLoopForZones` desde `../src/core/dsp/LoopEditorTools.ts`.
- **Validación de Portadas Seguras:** `isSafeCoverDataUrl` desde `../src/core/bankService.ts`.

### 5.2 Nuevos Archivos a Crear (Todos estrictamente `< 180` líneas)

#### Capa A — Dominio Puro `.abdbank` en `src/core/abdbank/` (0 imports de Node, registrado en `tests/p2_barrels_contract.test.ts`):
1. `src/core/abdbank/types.ts` (`~110 L`): Tipos `AbdbankManifestV1`, `AbdbankToneEntry`, `AbdbankDrumKitEntry`, `AbdbankDrumSlotEntry` (con `waveId` **y** `toneId`), `AbdbankInstrumentSource`, `AbdbankBuildOptions`, `AbdbankBuildResult`, `AbdbankValidationIssue`, `AbdbankValidationReport`, `AbdbankInspectSummary`.
2. `src/core/abdbank/taxonomy.ts` (`~95 L`): `ABDBANK_CATEGORY_LABELS` (`0..9`), `classifyAbdbankCategory(name, hint, isDrum)`, `toSnakeBankId(raw)`, `toReadableBankName(raw)` (elimina `_`), `GM_DRUM_DEFAULT_NOTES`.
3. `src/core/abdbank/wavePoolDedup.ts` (`~120 L`): Clase/helper `WavePoolDeduplicator` que normaliza/re-muestrea canales (`resampleAudioChannel`), codifica WAV PCM16/PCM24, calcula huella determinista FNV-1a de 64 bits sobre PCM+SR+loop+rootKey y emite entradas únicas `samples/w_0000.wav` + `McxWaveDescriptor` con `"id"` como primera clave del objeto.
4. `src/core/abdbank/patchBuilder.ts` (`~160 L`): Convierte `AbdbankInstrumentSource` (`regions: UniformSamplerRegion[]`, `articulation?`, `isDrumKit?`, `name`, `subBank?`, `categoryHint?`) en un `AbdbankToneEntry` (seleccionando hasta 4 parciales representativos y registrando todas las ondas en el `WavePoolDeduplicator`) o en un `AbdbankDrumKitEntry` (mapeando pads con `waveId` y `toneId` idénticos).
5. `src/core/abdbank/builder.ts` (`~140 L`): `buildCanonicalAbdbank(sources, options): AbdbankBuildResult` — ensambla `manifest.json` compacto en `entries[0]`, `cover.webp` opcional en `entries[1]` (validando dimensiones `<= 2048` px), `samples/*.wav` en `ZIP_STORED` mediante `createZipArchive`, y ejecuta `validateAbdbankBytes` antes de retornar.
6. `src/core/abdbank/validator.ts` (`~155 L`): `validateAbdbankBytes(bytes: Uint8Array): AbdbankValidationReport` — verifica PKZIP, `method === 0` en todas las entradas, `manifest.json` en índice `0`, presencia literal de `{"id":` si `wavePool.length > 0`, `formatId`, `schemaVersion`, `bankId` snake_case, ausencia de `_` en `bankName`, `categoryId` `0..9` y `category` en tonos/kits, `partials` válidos, `waveId`+`toneId` en slots de batería y existencia real + cabecera `RIFF`/`WAVE` de cada `assetUriLeft`.
7. `src/core/abdbank/reader.ts` (`~165 L`): `inspectAbdbankBytes(bytes, filename)`, `listAbdbankPrograms(bytes)` y `parseAbdbankProgramToPreset(filename, bytes, programId?)` -> devuelve `ParsedSamplerPreset` estándar para que cualquier `.abdbank` pueda convertirse a `.sf2`, `.sfz`, `.dspreset`, `.nki`, `time_capsule`, `.model`, etc. (y también conectarse en `src/core/import/rawSampler/` para paridad con la WebUI).
8. `src/core/abdbank.ts` (`~20 L`): Barrel público con **exactamente una línea `export { ... } from './abdbank/<mod>.ts'`** por cada submódulo público, registrado en `tests/p2_barrels_contract.test.ts`.

#### Capa B — Infraestructura CLI Headless en `cli/` y `bin/` (Node.js ESM, `< 180` L por archivo):
9. `bin/nmm.mjs` (`~45 L`): Shebang `#!/usr/bin/env node`; si existe `../dist-cli/nmm.mjs` y `ABD_CLI_DEV !== '1'`, lo importa directamente; si no, lanza `tsx` sobre `../cli/main.ts` propagando argumentos y código de salida.
10. `nmm.bat` (`~30 L`): Lanzador Windows limpio en raíz (`@echo off`, usa `dist-cli\nmm.mjs` con `node` si existe, o `node_modules\.bin\tsx.cmd cli\main.ts %*`, propagando `exit /b %ERRORLEVEL%`).
11. `scripts/build-cli.mjs` (`~55 L`): Empaqueta `cli/main.ts` -> `dist-cli/nmm.mjs` usando `esbuild` (`bundle: true`, `platform: 'node'`, `format: 'esm'`, `target: 'node20'`).
12. `cli/schema/exitCodes.ts` (`~45 L`): `EXIT_OK = 0`, `EXIT_RUNTIME_ERROR = 1`, `EXIT_USAGE_ERROR = 2`, `EXIT_GATE_FAILED = 3`, clase `CliError(code, errorCode, summary, hint?)`.
13. `cli/schema/formatCatalog.ts` (`~165 L`): Registro unificado de todos los formatos de entrada y salida (`abdbank`, `time_capsule`, `neuron_model`, `nmmodel`, `axionikdb`, `wav`, `aiff`, `flac` + los 49 `RawSamplerFormat` leídos de `SAMPLER_FORMAT_METADATA`), extensiones asociadas, alias (`xpm` -> `mpc_xpm`, `capsule` -> `time_capsule`, `model` -> `neuron_model`, `aif` -> `aiff`) e inferencia `inferTargetFormatFromPath(outPath)`.
14. `cli/schema/commandRegistry.ts` (`~175 L`): Fuente única de verdad declarativa (`CLI_GLOBAL_FLAGS`, `CLI_COMMANDS`: `formats`, `inspect`, `convert`, `bank` con subcomandos `build|validate|inspect|extract`, `batch`, `completions`) con tipos, valores por defecto, `choices`, ejemplos y generador `buildCliSchemaJson()` para `--schema` y futuro MCP.
15. `cli/args.ts` (`~170 L`): Parser robusto basado en `node:util` `parseArgs` (`strict: false` + validación declarativa propia contra `CLI_COMMANDS` para emitir mensajes exactos con código `2` y sugerencias Levenshtein `suggestClosest()` ante flags, comandos o formatos mal escritos).
16. `cli/render/ansi.ts` (`~65 L`): Helpers de formato TTY (`bold`, `dim`, `cyan`, `green`, `yellow`, `red`) con `node:util` `styleText`, respetando `NO_COLOR`, `--no-color` y `isTTY`. Cero emojis.
17. `cli/render/help.ts` (`~160 L`): Renderizadores de Guía Rápida (`renderQuickStart()`), ayuda general (`renderGlobalHelp()`), ayuda por comando/subcomando (`renderCommandHelp(cmd)`) y generador de autocompletado (`renderShellCompletions('powershell' | 'bash' | 'zsh')`).
18. `cli/render/reporter.ts` (`~165 L`): Formatea cualquier `CliCommandResponse` hacia `summary` (tablas ASCII alineadas), `pretty` (JSON indentado), `json` (JSON compacto en 1 línea) o `markdown` (tablas GFM), escribiendo datos en `stdout`, logs en `stderr` y opcionalmente archivo en `--report-out`.
19. `cli/intake/fsUtils.ts` (`~135 L`): `toExactArrayBuffer(u8)` (regla G10), lectura segura con límite de tamaño (`MAX_IMPORT_FILE_BYTES`), escritura atómica/protegida con chequeo `--overwrite` y `--dry-run`, confinamiento de rutas anti-traversal (`isPathInsideRoot`) para resolver `#include` de SFZ y carpetas `Samples/` hermanas sin escapar del árbol de entrada, y desempaquetado seguro de ZIPs para `--unpack` (rechazando entradas con `..` o rutas absolutas).
20. `cli/intake/loadInput.ts` (`~175 L`): Router universal de entrada en disco -> lista de programas (`listInputPrograms(inputPath)`) y carga de uno o todos los programas como `LoadedCliInstrument` (`Session` lista en `WebAudioPipeline` + `ImportPreflightReport` + buffers de muestras), cubriendo `.abdbank`, `.sf2`, `.sfz`, `.nmsession.json`, `.model` / `NeuronDB` / Cápsulas `.zip`, los 40+ formatos de `parseUniversalSamplerCapped` (con `siblingMap` de muestras hermanas en disco) y carpetas/archivos de audio crudo o loops `.rx2`.
21. `cli/intake/dspConditioning.ts` (`~125 L`): Aplica sobre el instrumento cargado las etapas opcionales solicitadas por flags (`--trim-silence`, `--dc-block`, `--auto-slice`, `--auto-pitch`, `--repair-coverage`, `--auto-loop`) usando exclusivamente `WebAudioPipeline` (`core.takes`, `core.slicer`, `core.autoDetectZonePitchAndParameterSet`, `core.autoRepairCoverage`) y `computeBatchAutoLoopForZones`.
22. `cli/export/writeTargets.ts` (`~175 L`): Ejecuta la exportación de un `LoadedCliInstrument` hacia cualquiera de los destinos soportados (`abdbank` vía `buildCanonicalAbdbank`, los otros 48 `RawSamplerFormat` vía `exportRawSamplerLibrary`, `time_capsule` vía `buildTimeCapsuleZipArchive`, `neuron_model` / `nmmodel` vía `core.buildModelZipBytes` / JSON, `axionikdb` en carpeta local, y `wav`/`aiff`/`flac`), evaluando `--fail-on` (código `3` si dispara) y soportando `--unpack` y `--dry-run`.
23. `cli/commands/formatsCmd.ts` (`~80 L`): Implementación de `nmm formats` / `--list-formats`.
24. `cli/commands/inspectCmd.ts` (`~135 L`): Implementación de `nmm inspect <input>`.
25. `cli/commands/convertCmd.ts` (`~170 L`): Implementación de `nmm convert <input...>` (1 o N entradas, 1 o M formatos `--to`, `--program` / `--all-programs`, fusión automática en `.abdbank` cuando `--all-programs --to abdbank` sin `--split-programs`).
26. `cli/commands/bankBuildCmd.ts` (`~170 L`): Implementación de `nmm bank build` (múltiples entradas heterogéneas, fusión de `.abdbank` previos, carga de `--recipe <json>`, portada `--cover`, deduplicación de `wavePool` y validación contractual).
27. `cli/commands/bankInspectValidateExtractCmd.ts` (`~165 L`): Implementación de `nmm bank validate`, `nmm bank inspect` y `nmm bank extract`.
28. `cli/commands/batchCmd.ts` (`~160 L`): Implementación de `nmm batch --manifest <json>` y modo carpeta `nmm batch <dir> --to <fmt> -o <out>`, con soporte `--allow-partial`.
29. `cli/dispatcher.ts` (`~110 L`): Despachador puro `dispatchCliRequest(parsedArgs, ioContext)` que enruta cada comando, captura `CliError` vs errores inesperados y devuelve `{ exitCode, payload }` (diseñado para ser reutilizado directamente por el futuro servidor MCP en `P4.5`).
30. `cli/main.ts` (`~75 L`): Entrypoint ejecutable de Node; lee `process.argv.slice(2)`, gestiona señales `SIGINT`, invoca `parseCliArgv` -> `dispatchCliRequest` -> `renderOutput`, y asigna `process.exitCode` (sin `process.exit()` abrupto que corte flushes de `stdout`).

---

## 6. Plan de Ejecución Paso a Paso en 7 Fases

### Fase 1 — Dominio Puro `.abdbank` v1.0.0 Bidireccional (`src/core/abdbank/`)
- [ ] **1.1** Crear `src/core/abdbank/types.ts`, `taxonomy.ts`, `wavePoolDedup.ts`, `patchBuilder.ts`, `builder.ts`, `validator.ts` y `reader.ts` siguiendo al pie de la letra todas las reglas de la **Sección 3.1** y respetando `< 180` L por archivo, cero imports de Node y cero propiedades `label:`/`message:`/`text:`/`hint:` (reglas G1, G3, G4, G6, G8).
- [ ] **1.2** Crear el barrel `src/core/abdbank.ts` y registrarlo en `BARRELS` dentro de `tests/p2_barrels_contract.test.ts` (regla G5).
- [ ] **1.3** Conectar la lectura de `.abdbank` en `src/core/import/rawSampler/` (`listing.ts` y `parse.ts`, manteniéndolos `< 180` L): si el nombre termina en `.abdbank` (o es un ZIP cuya primera entrada `manifest.json` declara `"formatId":"abd_structured_rompler"`), delegar listado y parseo a `listAbdbankPrograms` / `parseAbdbankProgramToPreset` tras pasar `assertZipIndexWithinCaps`. Así `.abdbank` funciona también automáticamente en el `UniversalImportModal` de la WebUI (paridad Desktop/Web + CLI, cero forks).
- [ ] **Verificación de Fase 1:**
  ```powershell
  npm run test:types && npx tsx tests/p2_barrels_contract.test.ts && npm run lint:security && npm run check:i18n
  ```
  *Salida esperada:* `0` diagnósticos de TypeScript en `src/`, barrel contract `[OK]`, security grep `OK`, i18n inventory `OK`.

### Fase 2 — Configuración del Proyecto, Lanzadores y Núcleo Declarativo del CLI
- [ ] **2.1** Actualizar `tsconfig.tests.json` añadiendo `"cli"` al array `"include"`: `["src", "cli", "tests"]` (regla G2).
- [ ] **2.2** Actualizar `scripts/security-grep.mjs` añadiendo `'cli'` a `TARGETS[0].dirs` (`dirs: ['src', 'cli']`) para que la puerta de seguridad cubra todo el código del CLI (regla G6).
- [ ] **2.3** Actualizar `package.json`: añadir `"bin": { "nmm": "./bin/nmm.mjs", "abdneumodmakr": "./bin/nmm.mjs" }` y scripts `"cli": "tsx cli/main.ts"` y `"build:cli": "node scripts/build-cli.mjs"`. Añadir `dist-cli/` a `.gitignore`.
- [ ] **2.4** Crear `cli/schema/exitCodes.ts`, `cli/schema/formatCatalog.ts`, `cli/schema/commandRegistry.ts`, `cli/args.ts`, `cli/render/ansi.ts`, `cli/render/help.ts` y `cli/render/reporter.ts` (`< 180` L cada uno).
- [ ] **2.5** Implementar `cli/commands/formatsCmd.ts`, un esqueleto inicial de `cli/dispatcher.ts` y `cli/main.ts`, más `bin/nmm.mjs`, `nmm.bat` y `scripts/build-cli.mjs`.
- [ ] **Verificación de Fase 2:**
  ```powershell
  npm run test:types:all && npx tsx tests/p2_ci_typecheck_gate.test.ts && npx tsx cli/main.ts --help && npx tsx cli/main.ts --schema
  ```
  *Salida esperada:* Typecheck limpio en `src + cli + tests`, CI gate `[OK]`, ayuda en pantalla legible sin emojis y `--schema` emitiendo JSON válido en `stdout`.

### Fase 3 — Motor Headless de Ingesta Universal y Acondicionamiento DSP (`cli/intake/`)
- [ ] **3.1** Inspeccionar `src/core/sessionSchema.ts` para confirmar el nombre exacto del validador de sesiones JSON (`parseSessionJson` / `validateSession` exportado) antes de cablearlo.
- [ ] **3.2** Crear `cli/intake/fsUtils.ts` implementando `toExactArrayBuffer` (regla G10), lectura acotada, resolución segura de archivos hermanos (`Samples/`, `#include` SFZ) confinada al directorio raíz de entrada (`isPathInsideRoot`), escritura protegida con `--overwrite` / `--dry-run` y extracción segura `--unpack`.
- [ ] **3.3** Crear `cli/intake/loadInput.ts` unificando la detección, listado de programas (`listInputPrograms`) y carga a `LoadedCliInstrument` para: `.abdbank`, `.sf2`, `.sfz` (en carpeta o ZIP), `.model` / `NeuronDB.zip` / Cápsulas del Tiempo `.zip` / `.nmmodel`, `.nmsession.json`, los 40+ formatos de `parseUniversalSamplerCapped` (incluyendo `.dspreset`, `.nki`, `.xpm`, `.xpn`, `.adv`, `.exs`, `.akp`, `.krz`, `.dls`, `.iso`, `.img`, `.dsk`, `.e4b`, etc.) y archivos/carpetas de audio crudo (`.wav`, `.aif`, `.flac`, `.caf`, `.rx2`).
- [ ] **3.4** Crear `cli/intake/dspConditioning.ts` conectando `--trim-silence`, `--dc-block`, `--auto-slice`, `--auto-pitch`, `--repair-coverage` y `--auto-loop`, garantizando que toda instancia de `WebAudioPipeline` invoque `.dispose()` al terminar.
- [ ] **Verificación de Fase 3:**
  ```powershell
  npm run test:types:all && npm run lint:security
  ```
  *Salida esperada:* `0` errores de tipos y `0` violaciones de seguridad.

### Fase 4 — Comandos `inspect` y `convert` + Escritor Universal de Destinos
- [ ] **4.1** Crear `cli/export/writeTargets.ts` conectando la exportación hacia `abdbank` (vía `buildCanonicalAbdbank`), los restantes 48 `RawSamplerFormat` (vía `exportRawSamplerLibrary`), `time_capsule` (`buildTimeCapsuleZipArchive`), `neuron_model` / `nmmodel`, `axionikdb`, y audio puro (`wav`, `aiff`, `flac`), respetando `--sample-rate`, `--resolution`, `--normalize`, `--unpack`, `--dry-run`, `--overwrite` y `--fail-on` (código `3`).
- [ ] **4.2** Crear `cli/commands/inspectCmd.ts` y `cli/commands/convertCmd.ts` (incluyendo inferencia de `--to` desde la extensión de `--out`, exportación simultánea a múltiples formatos `--to sfz,abdbank`, y empaquetado unificado cuando `--all-programs --to abdbank` sin `--split-programs`). Cablearlos en `cli/dispatcher.ts`.
- [ ] **Verificación de Fase 4:**
  ```powershell
  npm run test:types:all && npx tsx cli/main.ts convert --help && npx tsx cli/main.ts formats --json
  ```
  *Salida esperada:* Ayuda detallada de `convert` con todos los flags y ejemplos; catálogo JSON completo de formatos en `stdout`.

### Fase 5 — Suite Especializada `.abdbank` (`bank`) y Procesamiento por Lotes (`batch`)
- [ ] **5.1** Crear `cli/commands/bankBuildCmd.ts` soportando tanto lista de entradas heterogéneas en línea de comandos (archivos sueltos, `.sf2` multi-preset, carpetas de instrumentos/muestras, fusión de `.abdbank` previos) como `--recipe <bank-recipe.json>`, portada `--cover`, metadatos (`--bank-id`, `--bank-name`, `--author`, `--sub-bank`, `--output-character`, `--drum-map`) y validación post-build obligatoria.
- [ ] **5.2** Crear `cli/commands/bankInspectValidateExtractCmd.ts` implementando `nmm bank validate` (código `0` válido / `3` inválido), `nmm bank inspect` y `nmm bank extract`.
- [ ] **5.3** Crear `cli/commands/batchCmd.ts` implementando `nmm batch --manifest <json>` y modo carpeta `nmm batch <dir> --to <fmt> -o <out>`, con soporte `--allow-partial` y generación de reporte consolidado. Cablear `bank` y `batch` en `cli/dispatcher.ts`.
- [ ] **Verificación de Fase 5:**
  ```powershell
  npm run test:types:all && npm run build:cli && .\nmm.bat bank --help && .\nmm.bat batch --help
  ```
  *Salida esperada:* Bundle `dist-cli/nmm.mjs` generado sin errores y `.\nmm.bat` respondiendo instantáneamente en consola.

### Fase 6 — Batería Exhaustiva de Tests Automatizados y Guardas del Repo
- [ ] **6.1** Crear módulos internos de test en `tests/suites/cli/` (todos `.ts` `< 180` L, **ningún** `.test.ts` dentro de `tests/suites/`):
  - `tests/suites/cli/kit.ts`: generador en memoria de WAVs sintéticos (senoides cromáticas C3/E3/G3 y golpes percusivos Kick/Snare/Hat), SFZ mínimo, SF2 multi-preset sintético (usando `exportRawSamplerLibrary` formato `sf2`) y directorio temporal aislado (`os.tmpdir()`) con limpieza `finally`.
  - `tests/suites/cli/abdbankContractPart.ts`: prueba `buildCanonicalAbdbank`, deduplicación `wavePool` (2 tonos compartiendo WAV -> 1 sola entrada en `wavePool`), `manifest.json` compacto en entrada `0` con `{"id":`, cero `_` en `bankName`, `waveId`+`toneId` en `drumKits[].slots[]`, detección de fallos en `validateAbdbankBytes` y round-trip completo `.abdbank` -> `parseAbdbankProgramToPreset`.
  - `tests/suites/cli/argsAndSchemaPart.ts`: prueba parser de argumentos, códigos `0` y `2`, sugerencias Levenshtein (*Did you mean?*), `--schema`, `formats`, `completions powershell|bash|zsh`, separación `stdout`/`stderr` y `--no-color`.
  - `tests/suites/cli/convertAndBankPart.ts`: prueba `inspect` y `convert` reales sobre disco temporal (`WAV folder -> sfz`, `sfz -> sf2`, `sf2 multi-preset -> abdbank` multi-tono, `abdbank -> dspreset`, `abdbank -> time_capsule`, `--to sfz,abdbank` simultáneo, `--unpack`, `--dry-run`, bloqueo sin `--overwrite` -> código `1`, `--fail-on warning` -> código `3`, `bank build` + `bank validate` + `bank inspect` + `bank extract`, y `batch --manifest` con y sin `--allow-partial`).
- [ ] **6.2** Crear los entrypoints descubiertos por `tests/run_all.ts` (todos `< 120` L):
  - `tests/cli_abdbank_contract.test.ts`
  - `tests/cli_runner_and_convert.test.ts`
  - `tests/cli_docs_sync.test.ts` (verifica automáticamente que todos los comandos y flags de `CLI_COMMANDS` estén documentados en `DOCS/CLI_REFERENCE.md`, igual que `HITO-CLI-DOC-01` en `ABDAudioLab`).
- [ ] **6.3** Ejecutar `npx tsx tests/p2_tests_size_guard.test.ts` y actualizar `TESTS_LINE_BUDGET` en `tests/p2_tests_size_guard.test.ts` al valor exacto medido (regla G9 — **sin tocar `ALLOWANCE` ni `LEGACY_ROW_BUDGET`**).
- [ ] **Verificación de Fase 6:**
  ```powershell
  npx tsx tests/cli_abdbank_contract.test.ts && npx tsx tests/cli_runner_and_convert.test.ts && npx tsx tests/p2_tests_size_guard.test.ts
  ```
  *Salida esperada:* Todas las aserciones `[PASS]` y `ALL P2.15 TESTS SIZE GUARD CHECKS PASSED`.

### Fase 7 — Documentación Técnica Viva y Verificación Final Integral (`npm run verify`)
- [ ] **7.1** Escribir `DOCS/CLI_REFERENCE.md` completo en español siguiendo la estructura de `ABDAudioLab/docs/cli_reference.md`:
  1. Instalación, compilación rápida (`npm run build:cli`) y formas de lanzamiento (`.\nmm.bat`, `npm run cli --`, `npx nmm`).
  2. Tabla de códigos de salida (`0`, `1`, `2`, `3`) y separación `stdout` / `stderr` para pipelines y CI/CD.
  3. Opciones globales e introspección (`--help`, `--version`, `--list-formats`, `--schema`, `completions`).
  4. Referencia exhaustiva y recetas prácticas de `inspect`, `convert` (conversión cruzada sampler <-> sampler, sampler -> Cápsula del Tiempo / `.model`, audio + `--auto-slice`/`--auto-loop`), `bank build|validate|inspect|extract` (incluyendo esquema JSON de `--recipe` y reglas canónicas de `.abdbank` v1.0.0) y `batch --manifest` (incluyendo esquema JSON de `jobs[]`).
  5. Matriz de formatos soportados y notas de fidelidad / limitaciones en entorno headless (p. ej. parches `.nki` cifrados con DRM, codecs con pérdida MP3/OGG sin WebAudio).
- [ ] **7.2** Actualizar `README.md` añadiendo la sección `## CLI Headless (nmm) — Conversión Universal y Creación de .abdbank` (resumen ejecutivo, comandos principales y enlace a `[DOCS/CLI_REFERENCE.md](DOCS/CLI_REFERENCE.md)` — **recuerda: cero emojis nuevos si alguna guarda lo revisa, y cero rutas locales**).
- [ ] **7.3** Actualizar `roadmap.md` (§P4: marcar `[x]` en `P4.1`, `P4.2`, `P4.3` alcance conversión/lotes y `P4.4`, dejando `[ ] P4.5` Servidor MCP `--mcp` como siguiente paso directo sobre `cli/dispatcher.ts` + `cli/schema/commandRegistry.ts`) y actualizar en `handoff.md` §0 el número vigente de suites y `TESTS_LINE_BUDGET` (**sin alterar el formato de la `Tabla viva del backlog` vigilada por `tests/p2_live_table_sync.test.ts`**).
- [ ] **7.4** Ejecutar la verificación integral obligatoria del proyecto y el build de producción:
  ```powershell
  npm run verify && npm run build && npm run build:cli
  ```
- [ ] **Verificación Final de Fase 7:**
  - `npm run verify` termina con `109/109 passed` (las 106 suites previas + las 3 nuevas suites `cli_*.test.ts`), `0` errores de TypeScript, `security-grep OK`, `check-dist-assets OK` y `i18n inventory OK`.
  - `npm run build` genera `dist/` limpio y `npm run check:assets` sigue en verde.
  - `.\nmm.bat --version` y `.\nmm.bat --help` responden con código `0`.

---

## 7. Guía Rápida de Troubleshooting para el Modelo Ejecutor

1. **Si falla `tests/p2_tests_size_guard.test.ts`:**
   - Si dice `suite(s) at or above 200 lines`: parte tu archivo `tests/cli_*.test.ts` moviendo los casos de prueba a `tests/suites/cli/<parte>.ts` (`< 180` L).
   - Si dice `tests/ grew X line(s) to N (budget M)` o `shrank`: actualiza `const TESTS_LINE_BUDGET = N;` en `tests/p2_tests_size_guard.test.ts` al número exacto `N`.
2. **Si falla `tests/p2_barrels_contract.test.ts`:**
   - Asegúrate de que `src/core/abdbank.ts` esté en `BARRELS`, que cada archivo de `src/core/abdbank/` aparezca o bien en **una sola** línea `export ... from './abdbank/<archivo>.ts'` de `src/core/abdbank.ts` o bien listado por su nombre sin extensión en el array `private` de `B('src/core/abdbank.ts', 'src/core/abdbank', [...])`.
3. **Si falla `npm run check:i18n` (`scripts/i18n-inventory.mjs --check`):**
   - Algún archivo nuevo en `src/` usó una propiedad llamada `label:`, `text:`, `message:`, `caption:` o `hint:` con un string literal. Renombra esa propiedad en `src/core/abdbank/` (p. ej. a `summary:` o `detail:`) — o si modificaste cadenas de UI intencionalmente, ejecuta `node scripts/i18n-inventory.mjs`.
4. **Si falla `tests/portability_contract.test.ts` o `npm run check:assets`:**
   - Se ha colado una ruta absoluta de máquina (`D:\...`, `C:\Users\...`, `/Users/...`, `/home/...`) en algún archivo. Sustitúyela por una ruta relativa.
5. **Si un proceso de test del CLI tarda en cerrar o queda colgado:**
   - Olvidaste llamar a `pipeline.dispose()` en el bloque `finally` de una instancia de `WebAudioPipeline`. Envuelve siempre `const pipeline = new WebAudioPipeline(); try { ... } finally { pipeline.dispose(); }`.

---

## 8. Preparación Lista para el Siguiente Hito: Servidor MCP (`P4.5`)

Al completar las Fases 1 a 7 de este plan, implementar el servidor **MCP (`nmm --mcp`)** en la siguiente iteración requerirá únicamente añadir `cli/mcp/stdioServer.ts` (~140 L):
- `tools/list` leerá directamente `buildCliSchemaJson()` desde `cli/schema/commandRegistry.ts`.
- `tools/call` invocará directamente `dispatchCliRequest()` en `cli/dispatcher.ts` devolviendo el mismo JSON tipado sin duplicar ni una línea de lógica de negocio.

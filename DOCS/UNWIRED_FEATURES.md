# Funcionalidades implementadas sin entrada de usuario

Auditoría del árbol de trabajo a 2026-11-27. Objetivo: localizar código funcional
que existe pero que el usuario no puede operar porque no está cableado a la UI, a
la CLI (`nmm`) o al servidor MCP, y anotar qué le falta a la CLI.

Es un inventario, no una propuesta de implementación. Cada hallazgo lleva su
evidencia (ruta y línea) y el punto de enganche natural.

## Resumen

| # | Capacidad | Estado | Entrada UI | Entrada CLI/MCP |
|---|---|---|---|---|
| 1 | Escritura de imagen de CD Akai S1000/S2000 (S3000 experimental) | Completa y testeada | No | No |
| 2 | Importación E-mu Emax II (`emax2Import`) | Completa y testeada | No | Sí (parse path) |
| 3 | `exportParsedSamplerPresetToSf2` | Duplicado sin uso | No | No (SF2 sí, por otra vía) |
| 4 | Comprobación de autorización del bridge (`checkBridgeUnauthorized`) | Sin usar | — | — |
| 5 | Feature gates de configuración (`isFeatureGated`) | Sin usar | — | — |
| 6 | Pestañas antiguas de Ajustes (`tabWeb`/`tabCloud`/`tabBridge`) | Resto muerto | Sustituidas | — |
| 7 | `estimateFundamentalPitchHz` (loop editor) | Sin usar | No | No |

Las capacidades 1 y 2 son las únicas que un usuario echaría en falta como
*función*; el resto es código sin uso o sustituido, que conviene borrar o cablear.

## 1. Writer de CD Akai (sin UI ni CLI)

- Implementación: `src/core/export/akaiCdWriter.ts:101` (`writeAkaiCdImage`), con
  `akaiCdLayout.ts`, `akaiCdObjects.ts` y `akaiCdTypes.ts`.
- Alcance: una partición/volumen, directorio de 126 ficheros, S1000/S2000;
  S3000 exige `experimentalS3000` (`akaiCdWriter.ts:34`) y no tiene superficie
  para activarlo.
- Tests: `tests/akai_cd_writer.test.ts` y `tests/suites/akaiCdWriter/` (round-trip
  con `AkaiS1000DiskReader` y comparación con el lector MIT). Pasa.
- Evidencia de que no está cableado: `grep -rn "writeAkaiCdImage" src cli` solo
  devuelve su propio módulo; el export de UI (`src/app/exportDestinations.ts:115`)
  y los targets de CLI (`cli/export/writeTargets.ts:51,115`) no lo mencionan.
- Enganche natural:
  - CLI: nuevo target `akai-cd` en `cli/export/writeTargets.ts` (junto a
    `abdbank`/`model`/`capsule`) + entrada en `cli/schema/formatCatalog.ts`;
    requiere muestras PCM16 mono a 22050/44100 Hz, así que hay que rechazar o
    convertir lo demás.
  - UI: añadirlo a `src/app/exportDestinations.ts` y al modal de export de sampler,
    con un selector S1000/S2000 (y S3000 tras el flag).

## 2. Importación E-mu Emax II (anunciada pero no conectada)

- Adaptador: `src/core/import/emax2Import.ts` (`buildEmax2ImportBundle:165`,
  `importEmax2Bank:249`, `buildEmax2ExternalConvertCommand:46`), apoyado en
  `src/formats/Emax2Detector.ts`. Convierte el banco a SFZ + WAV y reutiliza
  `importSfzText`, así que no introduce un segundo pipeline.
- Test: cubierto por la suite de formatos vintage, pero ningún flujo de la app
  llama al adaptador: `grep -rn "Emax2\|emax2Import" src cli` solo encuentra el
  propio adaptador y el catálogo.
- Contradicción visible: `cli/schema/formatCatalog.ts:52` declara
  `emax2_disk` con `intakeSupported: true` (`.em1/.em2/.eb2`), de modo que
  `nmm formats` promete la entrada, pero `nmm inspect`/`nmm convert` caen en el
  parser del vendor, que no la soporta, y fallan.
- Enganche natural: detectar Emax II en el camino de intake
  (`src/core/import/rawSampler/parse.ts` o el fallback del vendor) y aplicar
  `buildEmax2ImportBundle`; alternativa mínima: poner `intakeSupported: false`
  hasta cablearlo.

## 3. `exportParsedSamplerPresetToSf2` duplicado

- `src/core/export/UniversalSamplerExporter.ts` (sin seguimiento en git) exporta
  `exportParsedSamplerPresetToSf2`, referenciado solo por tests.
- El SF2 real ya se puede escribir por CLI/UI: el vendor
  `exportRawSamplerLibrary` incluye `sf2` en `RawSamplerFormat`.
- Acción: no cablearlo; unificar con el exportador del vendor o eliminarlo cuando
  se cierre el lote de sfpack al que pertenece este fichero.

## 4. Comprobación de autorización del bridge sin usar

- `src/core/bridge/bridgeTypes.ts:198` (`checkBridgeUnauthorized`) no tiene
  llamadores ni en `src/` ni en `cli/` ni en el servidor del bridge.
- Es una defensa escrita y no aplicada: si el bridge atiende peticiones fuera de
  loopback o sin token, hoy no pasa por esta comprobación.

## 5. Feature gates sin usar y apuntando a pestañas que ya no existen

- `src/core/configHealth.ts:200` (`isFeatureGated`) no tiene llamadores.
- Devuelve `targetTab: 'bridge' | 'cloud'`, pero la navegación principal del modal
  solo tiene `general | ai` (`src/ui/settings/types.ts:31`); `web/cloud/bridge/copilot`
  son subpestañas del panel unificado de IA.
- Decisión pendiente: cablearlo al panel unificado o eliminarlo.

## 6. Restos de la UI antigua de Ajustes

- `src/ui/settings/tabWeb.ts`, `tabCloud.ts`, `tabBridge.ts` (y sus satélites
  `webPresets.ts`, `bridgeModels.ts` de `src/ui/settings/`) no se importan desde
  ningún módulo; el render actual (`src/ui/settings/modal/render.ts`) monta el
  panel unificado.
- No es una funcionalidad perdida (esas pestañas siguen accesibles como
  subpestañas IA), pero sí código muerto que puede confundir al leer el modal.

## 7. `estimateFundamentalPitchHz` sin uso

- `src/core/dsp/LoopEditorTools.ts:39` no se llama desde la UI del editor de
  loops; el resto de funciones del módulo sí están cableadas.
- Si la idea era afinar el root al detectar el pitch de un loop, falta el botón.

## Lo que NO es un hallazgo (verificado)

Estos parecían huérfanos y sí están cableados:

- **PWA**: `pwaManager` se registra en `src/app/bootstrap/coreEventsAndRefresh.ts:58`
  y el prompt de instalación vive en `src/app/actions/navbarFileHandlers.ts:57`.
- **Undo del copilot**: `copilotUndoStack.pushBeforeAction` se usa en
  `src/core/ai/copilot/neuronToolsCatalog.ts` (y Ctrl+Z/Ctrl+Y en la ayuda).
- **Audición del editor de loops**: `playLoopEditorData` se invoca desde
  `auditionLoop`/`auditionRow`, enganchados a `#btn-loop-audition-play`.
- **Deck del auto-sampler**: `renderAutoSamplerDeck` llama internamente a
  `bindAutoSamplerDeckEvents` (`src/ui/recorder/deckOps.ts:58`).
- **Shims de `src/formats/*` y `src/core/export/*`**: son re-exports de una línea
  al vendor (`export * from '@abdsynths/shared/...'`); no son features propias.
- **`src/core/abdbank.ts` y `src/core/storage/neuronAsset/index.ts`**: barrels sin
  importadores; el contrato de barrels los registra, pero su API se consume por
  rutas directas (`abdbank/reader.ts`, `NeuronAssetStore.ts`).

## Lo que le falta a la CLI (`nmm`)

| Hueco | Detalle | Dónde encajaría |
|---|---|---|
| Target `akai-cd` | No se puede escribir la imagen de CD del punto 1 | `cli/export/writeTargets.ts`, `formatCatalog.ts` |
| Intake Emax II | `nmm formats` lo anuncia; `inspect`/`convert` no lo parsean | Camino de intake compartido con la UI |
| `--auto-slice` en `batch` | `convert` lo tiene; el lote no corta por grid/transientes (la UI de lote sí) | `cli/commands/batchCmd.ts`, registry |
| `--dc-block` y `--trim-silence` en `batch` | Se leen en `batchCmd.ts:60-61` pero no están declarados en el registry: funcionan, pero no salen en `--help` ni en `--schema` | `cli/schema/commandRegistry.ts` |
| Generación de carátula IA | Solo existe en UI (`AiCoverGeneratorModal`); `nmm ai` tiene `status/enhance/stems` | `cli/commands/aiCmd.ts`, `cli/ai/` |
| Paridad MCP | `nmm_*` replica la CLI, así que hereda los mismos huecos (sin akai-cd, Emax II ni carátulas) | `cli/mcp/mcpTools.ts` |

## Cómo se auditó

1. Barrido de exports de `src/` y `cli/` (`export function|const|class`) buscando
   referencias fuera del fichero que los define, separando «solo tests» de «cero
   referencias».
2. Resolución de imports relativos de `src/` + `cli/` para listar módulos que
   nadie importa (15, casi todos shims del vendor).
3. Verificación manual de cada candidato con `grep -rn` sobre `src`, `cli` y
   `tests`, y lectura del punto de enganche (registries de CLI, modales, bootstrap).
4. Comprobaciones de no-regresión tras documentar: `p2_live_table_sync`,
   `p2_barrels_contract` y `p2_tests_size_guard`.

Sin ejecución interactiva de la UI en esta auditoría: los hallazgos son estáticos
(imports, referencias y registries), no una prueba de clics.

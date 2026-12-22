# Inventario de cadenas de texto para internacionalización (i18n)

Proyecto: ABDNeuModMakr · Fecha base: 2026-11-03 · Alcance: `src/**/*.ts` (incluidos los valores de `src/core/i18n/locales/**`; se excluyen `tests/`, `vendor/` y `.d.ts`).

Este documento es solo inventario. No propone implementación.

## Cómo leer cada fila

- **Cadena**: texto actual tal como aparece en el código (se conserva `${...}` porque indica interpolación que la futura i18n deberá parametrizar con estilo ICU).
- **Idioma**: detección heurística — `es` (tildes/ñ/¿¡ o vocabulario español), `en` (vocabulario inglés), `mixto` (ambos), `sin determinar` (etiqueta corta sin marcas de idioma, p. ej. "Gate", "Mix": probablemente préstamo inglés, a decidir término a término).
- **Fichero / líneas**: dónde aparece (las líneas agregan todas las repeticiones idénticas en el mismo fichero y contexto).
- **Contexto**: `toast`, `confirmDialog`, `html` (nodo de texto en plantilla), `attr:title/aria-label/placeholder/alt`, `textContent`, `prop:label/text/...` y `locale` (valores de `src/core/i18n/locales/**`).

## Resumen

- Cadenas únicas inventariadas: **1620** (repeticiones idénticas dentro del mismo fichero fusionadas).
- Por idioma: `en`: 792 · `técnico/sin marcas`: 333 · `es`: 133 · `sin determinar`: 238 · `mixto`: 124.
- Por contexto: `toast`: 218 · `html`: 427 · `confirmDialog`: 11 · `prop:message`: 9 · `prop:label`: 101 · `locale`: 542 · `attr:title`: 236 · `textContent`: 38 · `attr:alt`: 3 · `attr:placeholder`: 8 · `attr:aria-label`: 27.
- Con interpolaciones `${...}` (requieren parámetros en i18n): **377**.
- Ficheros con más cadenas: `src/core/i18n/locales/navbar.ts` (132), `src/core/i18n/locales/zoneInspector.ts` (117), `src/core/i18n/locales/processPanel.ts` (87), `src/ui/navbar/docModal.ts` (84), `src/core/i18n/locales/terms.ts` (57), `src/ui/chopper/chopperRenderTemplate.ts` (56), `src/core/i18n/locales/spectralView.ts` (54), `src/core/i18n/locales/bankDrawer.ts` (44).

## Notas importantes para la futura i18n

1. Ya existe un glosario centralizado parcial (src/ui/preflightGate/terms.ts): `MUSICIAN_TERMS` (usado en 8 ficheros de `src/ui/`). Es el candidato natural a primer catálogo de claves.
2. Existe infraestructura i18n compartida sin usar aquí: `vendor/@abdsynths/shared/Components/I18n/i18n.js`. Decidir si se adopta o se crea catálogo propio.
3. Las cadenas `mixto` (p. ej. "RTL: … ms · Peak: … dBFS · …") mezclan etiquetas inglesas con conectores españoles; al extraer claves habrá que normalizar el idioma base por cadena completa.
4. Los toasts de diagnóstico con valores numéricos (`toFixed`) y unidades (ms, dBFS, smp) necesitan formato numérico por locale, no solo traducción.
5. Las cadenas en `DOCS/` y comentarios de código NO se inventarían (no son UI); este inventario cubre solo texto visible en la aplicación.
6. Limitaciones del extractor: heurística por regex sobre el fuente; puede haber falsos positivos (fragmentos de código con pinta de texto) y falsos negativos (cadenas construidas por concatenación o llegadas por parámetros). Revisar el fichero marcado como dudoso antes de convertirlo en clave.

## Inventario por fichero

### `src/app/actions/axionikDbOps.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 16 | toast | en | Saved to AxionikDB: ${res.slug} |
| 21, 45 | toast | técnico/sin marcas | AxionikDB error: ${msg} |
| 40 | toast | en | Saved to AxionikDB as: ${res.slug} |
### `src/app/actions/modelExportOps.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 57 | toast | en | No active zone selected to export. |
| 65 | toast | en | Exported sample: ${filename} |
| 69 | toast | en | AIFF export error: ${msg} |
### `src/app/actions/navbarFileHandlers.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 54 | toast | en | NEURON MODELmaker is already running as a standalone desktop app. |
| 60 | toast | en | NEURON MODELmaker installed on desktop! |
| 64 | toast | en | To install on your desktop, use the Install icon in your browser address bar or menu. |
### `src/app/bootstrap/appActions.ts` (8 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 24 | toast | en | AI Assistance enabled (using local DSP fallback if Companion Bridge is offline) |
| 26 | toast | en | AI Assistance enabled (Companion Bridge ready) |
| 29 | toast | en | 100% Algorithmic DSP Mode activated |
| 60 | toast | en | Could not decode sample for chopper: ${err instanceof Error ? err.message : String(err)} |
| 80 | toast | es | No hay zonas o regiones para aplicar AutoLoop. |
| 100 | toast | es | Ninguna zona tenía audio suficiente para calcular puntos de bucle. |
| 124 | toast | en | AutoLoop aplicado en ${computed.length} zona(s) (zc-snap • empalme medio ${avgQuality}%). |
| 151 | toast | en | Failed to convert cover image: ${err instanceof Error ? err.message : String(err)} |
### `src/app/bootstrap/coreEventsAndRefresh.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 24 | html | técnico/sin marcas | document.querySelector |
| 106 | toast | en | Error during processing: ${event.error} |
### `src/app/bootstrap/processExecution.ts` (6 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 24 | toast | en | Cannot start Classic Process: gaps in MIDI note coverage (${errors.length}). Enable Step #1 (Cobertura MIDI) or adjust zone boundaries. |
| 49 | confirmDialog | en | Model "${config.modelName}" comes from an already-compiled legacy .model (no original WAVs) and nothing was modified. It is ready to use or export as-is. |
| 57 | confirmDialog | en | The ${srcInfo.importedSources.length} source(s) of this model come from a legacy .model without the original WAVs. |
| 64 | confirmDialog | en | Force the lossy re-analysis (photocopy effect) at Complexity ${config.complexity}? |
| 72 | confirmDialog | en | This model comes from an already-compiled legacy .model (no original WAVs). |
| 90 | prop:message | en | Beginning spectral neural resynthesis & Resinator 2 compilation... |
### `src/app/bootstrap/wireBankAxionik.ts` (7 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 32 | toast | en | Model "${slug}" not found in AxionikDB catalog. |
| 37 | toast | en | Companion Bridge is offline. Start bridge/server.py to load models from AxionikDB. |
| 49, 101 | toast | en | Configure AxionikDB folder in Settings -> General first. |
| 76 | toast | en | Loaded "${session.name}" from AxionikDB |
| 84 | toast | en | Error loading model from AxionikDB: ${msg} |
| 107 | toast | técnico/sin marcas | Modelo duplicado en AxionikDB: ${newSlug} |
| 112 | toast | es | Error al duplicar modelo: ${String(err)} |
### `src/app/bootstrap/wireBankDrawer.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 42 | confirmDialog | en | Loading Model #${slot} replaces the current session (unsaved changes will be kept in Undo history). |
| 65 | toast | en | Loaded Model #${slot} '${ctx.session.name}' |
| 73 | toast | en | Failed to load Model #${slot}: ${msg} |
### `src/app/bootstrap/wireInspector.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 135 | toast | en | Auto-detected: MIDI ${res.descriptors.detectedMidiNote} (${res.descriptors.detectedF0Hz} Hz) • ${res.detectedCategory} (Set #${res.recommendedParameterSet}) |
| 141 | toast | en | Assign an audio sample to this zone before running Auto-Detect. |
### `src/app/bootstrap/wireInspectorExtended.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 42 | toast | en | Promoted all ${results.length} zone(s) to 24-bit / 96 kHz Master Wave |
| 57 | toast | en | Reprocessed #${prov.reprocessCount} from ${prov.primarySourceLayer} (0 Generation-Loss) |
### `src/app/bootstrap/wireModalsCore.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 47 | toast | en | Removed model cover artwork. |
| 57 | toast | en | Reprocessed from purest acoustic source (0 Generation-Loss) |
### `src/app/bootstrap/wireModalsMedia.ts` (4 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 28 | toast | en | Injected ${zones.length} sliced zones into session. |
| 40 | toast | en | Injected ${regions.length} sliced regions into session. |
| 84 | toast | en | Injected "${filename}" into active zone [${activeZone.id}]. |
| 101 | toast | en | AutoSampler MIDI: Injected ${payload.classicZones.length} zones (${payload.extendedRegions.length} regions) into session. |
### `src/app/bootstrap/wireWorkspacePanels.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 137 | toast | en | Removed model cover artwork. |
### `src/app/exportDestinations.ts` (8 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 111 | prop:label | técnico/sin marcas | SF2 |
| 112 | prop:label | técnico/sin marcas | SFZ |
| 113 | prop:label | técnico/sin marcas | Decent Sampler |
| 114 | prop:label | técnico/sin marcas | Kontakt (.nki) |
| 115 | prop:label | técnico/sin marcas | Akai MPC (.xpm) |
| 116 | prop:label | técnico/sin marcas | Logic EXS24 |
| 117 | prop:label | técnico/sin marcas | ABD Rompler (.abdbank) |
| 118 | prop:label | en | Universal (.abdsmpl.zip) |
### `src/app/import/handlers/folderPickers.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 16 | toast | en | Failed to ${prefix.toLowerCase()}: ${msg} |
### `src/app/import/handlers/sampleLoad.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 27 | toast | en | Failed to decode audio file "${file.name}": ${msg} |
### `src/app/import/handlers/sessionOpen.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 17 | confirmDialog | en | You have unsaved changes in the current session. Do you want to discard them and open another session? |
| 41 | toast | en | Failed to load session JSON: ${msg} |
### `src/app/import/mixedImport.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 82 | toast | en | Skipped ${rejected.length} unreadable file(s) before decoding — ${rejected[0]} |
| 451 | toast | en | Failed to import files: ${msg} |
### `src/app/import/triage/batch.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 57 | toast | en | Nothing batch-processable in the selection — use Universal Import (Ctrl+I) for these formats. |
| 62 | toast | en | Skipped ${remainingSkipped.length} (${kinds}): batch takes audio packs and SF2 — the rest go via Universal Import (Ctrl+I). |
### `src/app/import/triage/sf2Single.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 43 | toast | en | Failed to load "${item.name}": ${err instanceof Error ? err.message : String(err)} |
### `src/app/import/triage/sfzSingle.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 76 | toast | en | Failed to load SFZ "${item.name}": ${err instanceof Error ? err.message : String(err)} |
### `src/app/import/triage/single.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 28 | toast | en | Could not locate "${item.name}" data — import it with Universal Import (Ctrl+I). |
| 55 | toast | en | "${item.name}" (${item.formatLabel}) goes through Batch or Universal Import (Ctrl+I) — direct session load here supports audio packs and SF2. |
### `src/app/import/webkitImport.ts` (4 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 80 | toast | en | No readable model files after the import preflight. |
| 215 | toast | en | No valid audio or .model files found in the selected folder. |
| 236 | toast | en | Skipped ${rejectedAudio} unreadable audio file(s) before decoding. |
| 247 | toast | en | Failed to import folder: ${msg} |
### `src/core/abdbank/akaiS3KBank.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 36 | html | sin determinar | (v |
### `src/core/abdbank/types.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 69 | html | técnico/sin marcas | Record |
### `src/core/ai/copilot/copilotUndoStack.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 48 | prop:message | es | No hay acciones previas para deshacer |
| 52 | prop:message | sin determinar | No se ha configurado un manejador de restauracion |
| 64 | prop:message | es | Fallo al restaurar el estado anterior |
### `src/core/ai/copilot/manualKb/articlesBasics.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 87 | html | mixto | Importar Carpeta de Modelo y elige la carpeta que contiene Model.scape y Model.sphere.' : 'From Folder ( |
### `src/core/autoSampler/session/sweepOrchestrator.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 62 | prop:label | técnico/sin marcas | NoteOff |
| 90 | prop:label | técnico/sin marcas | TailEnd |
### `src/core/bankService.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 63 | html | sin determinar | b(o) * 16777216 + (b(o + 1) |
### `src/core/bridge/BridgeClient.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 212 | prop:message | en | Bridge unreachable |
### `src/core/dsp/audioSlicer/SlicerDrumAndMidi.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 14 | prop:label | en | Bass Drum 1 (36 C1) |
### `src/core/dsp/AudioSlicerEngine.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 238 | html | técnico/sin marcas | Math.abs(mf - ab) |
| 351 | html | técnico/sin marcas | Math.abs(b - frame) |
### `src/core/i18n/locales/bankDrawer.ts` (44 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 9 | locale | en | NEURONDB & AXIONIKDB BANK |
| 10 | locale | en | Export / Restore Full Time Capsule Project Bundle (.nrnproj.zip) |
| 11 | locale | en | Export NDB |
| 12 | locale | en | Export complete NeuronDB directory structure as .ZIP |
| 13 | locale | en | Import Folder/SYS |
| 14 | locale | en | Import a NeuronDB folder, .NRN/.AXK model, or .SYX file into the bank |
| 15 | locale | en | Clear custom user models from browser storage |
| 16 | locale | en | Close Bank Drawer |
| 18 | locale | en | GENERATED MODELS |
| 19 | locale | en | NEURONDB (CLASSIC) |
| 20 | locale | técnico/sin marcas | AXIONIKDB (ADVANCED) |
| 21 | locale | técnico/sin marcas | All |
| 22 | locale | en | Zone |
| 23 | locale | en | Zones |
| 24 | locale | técnico/sin marcas | Sounds |
| 25 | locale | en | Load |
| 26 | locale | en | Load this model into the active workspace |
| 27 | locale | en | Time Capsule |
| 28 | locale | en | Download Time Capsule (.nrnproj.zip) with source samples & configuration |
| 29 | locale | en | Export compiled model (.ZIP) |
| 30 | locale | en | Delete model from bank |
| 31 | locale | en | No models match the current filter or search query. |
| 35 | locale | técnico/sin marcas | BANCO NEURONDB Y AXIONIKDB |
| 36 | locale | es | Exportar / Restaurar Cápsula del Tiempo Completa (.nrnproj.zip) |
| 37 | locale | técnico/sin marcas | Exportar NDB |
| 38 | locale | es | Exportar estructura completa de directorio NeuronDB como .ZIP |
| 39 | locale | técnico/sin marcas | Importar Carpeta/SYS |
| 40 | locale | es | Importar una carpeta NeuronDB, modelo .NRN/.AXK o archivo .SYX al banco |
| 41 | locale | es | Borrar modelos de usuario personalizados del almacenamiento del navegador |
| 42 | locale | es | Cerrar Cajón del Banco |
| 44 | locale | en | MODELOS GENERADOS |
| 45 | locale | es | NEURONDB (CLÁSICO) |
| 46 | locale | técnico/sin marcas | AXIONIKDB (AVANZADO) |
| 47 | locale | es | Todos |
| 48 | locale | técnico/sin marcas | Zona |
| 49 | locale | técnico/sin marcas | Zonas |
| 50 | locale | técnico/sin marcas | Sonidos |
| 51 | locale | es | Cargar |
| 52 | locale | es | Cargar este modelo en el espacio de trabajo activo |
| 53 | locale | es | Cápsula del Tiempo |
| 54 | locale | es | Descargar Cápsula del Tiempo (.nrnproj.zip) con muestras originales y configuración |
| 55 | locale | sin determinar | Exportar modelo compilado (.ZIP) |
| 56 | locale | es | Eliminar modelo del banco |
| 57 | locale | es | Ningún modelo coincide con el filtro o búsqueda actual. |
### `src/core/i18n/locales/navbar.ts` (132 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 9 | locale | en | File |
| 10 | locale | en | Edit |
| 11 | locale | en | Model |
| 12 | locale | técnico/sin marcas | View |
| 13 | locale | técnico/sin marcas | Help |
| 14 | locale | en | Import Audio / Sampler Bank... |
| 15 | locale | técnico/sin marcas | Record Audio / MIDI AutoSampler... |
| 16 | locale | en | AutoSlicer / Audio Chopper... |
| 17 | locale | en | Batch Multi-Model Creator... |
| 18 | locale | en | Export Model (.ZIP) |
| 19 | locale | en | Export SysEx (.SYX) |
| 20 | locale | en | Export SFZ (.SFZ + WAV ZIP) |
| 21 | locale | en | Export SoundFont 2 (.SF2) |
| 22 | locale | en | Export DecentSampler (.DSPRESET) |
| 23 | locale | en | Export Akai MPC (.XPM + WAV ZIP) |
| 24 | locale | en | Export Resynthesized WAV Pack (.ZIP) |
| 25 | locale | en | Export Raw Payloads |
| 26 | locale | sin determinar | Download individual Hartmann binary payloads |
| 27 | locale | en | Export NeuronDB Bank (.ZIP) |
| 28 | locale | técnico/sin marcas | Undo |
| 29 | locale | técnico/sin marcas | Redo |
| 30 | locale | en | Add Key Zone (Split) |
| 31 | locale | en | Remove Current Zone |
| 32 | locale | técnico/sin marcas | Auto-Repair MIDI 0..127 Coverage |
| 33 | locale | en | Reset to 1 Zone (0..127) |
| 34 | locale | en | Guided Creation Wizard (4 Steps)... |
| 35 | locale | en | Generate Neuron Model (Compile) |
| 36 | locale | en | Model Settings & Engine... |
| 37 | locale | en | AI Assistance Pipeline... |
| 38 | locale | en | Model Cover Artwork... |
| 39 | locale | sin determinar | A/B/C Blind Listening Test... |
| 40 | locale | en | Open NeuronDB Bank |
| 41 | locale | en | Toggle Spectral & A/B/C Monitor |
| 42 | locale | en | Toggle NeuronDB Bank Drawer |
| 43 | locale | en | Toggle Telemetry & MIDI Audit |
| 44 | locale | técnico/sin marcas | Theme Skin |
| 45 | locale | en | Color Mode |
| 46 | locale | en | Light Mode |
| 47 | locale | en | Dark Mode |
| 48 | locale | técnico/sin marcas | Language / Idioma |
| 49 | locale | en | Settings & Audio/MIDI... |
| 50 | locale | en | User Guide & Hardware Specs |
| 51 | locale | en | Local AI Companion Setup... |
| 52 | locale | técnico/sin marcas | About ABDNeuModMakr |
| 53 | locale | en | TARGET MODEL: |
| 54 | locale | en | 128/128 MIDI KEYS READY |
| 55 | locale | en | 128/128 MIDI KEYS OK |
| 56 | locale | técnico/sin marcas | GAPS DETECTED |
| 57 | locale | en | Continuous MIDI 0..127 key coverage verified. Click to open Telemetry Audit. |
| 58 | locale | en | MIDI 0..127 key coverage has gaps or overlaps. Click to inspect & auto-repair. |
| 59 | locale | en | Guided Creation Wizard in 4 Steps (Ideal for getting started) |
| 60 | locale | técnico/sin marcas | Record Audio & MIDI AutoSampler (Ctrl+R) |
| 61 | locale | en | AutoSlicer / Audio Chopper |
| 62 | locale | en | Batch Multi-Model Creator (Massive folder processing) |
| 63 | locale | en | Open NeuronDB & AxionikDB Model Bank |
| 64 | locale | en | Open Telemetry & MIDI 0..127 Coverage Audit |
| 65 | locale | en | Settings: Audio, MIDI, AI Providers & Themes |
| 66 | locale | en | User Guide & Hartmann Hardware Specifications |
| 67 | locale | sin determinar | Switch Visual Theme Skin |
| 68 | locale | en | Toggle Light / Dark Mode |
| 69 | locale | es | Switch Language (Español / English) |
| 70 | locale | en | USER GUIDE & HARTMANN NEURON SPECIFICATIONS |
| 71 | locale | sin determinar | Workflow & Tools |
| 72 | locale | técnico/sin marcas | Hartmann v1.2 Specs |
| 73 | locale | en | Formats & Export |
| 74 | locale | en | Keyboard Shortcuts |
| 78 | locale | es | Archivo |
| 79 | locale | técnico/sin marcas | Editar |
| 80 | locale | técnico/sin marcas | Modelo |
| 81 | locale | técnico/sin marcas | Vista |
| 82 | locale | técnico/sin marcas | Ayuda |
| 83 | locale | técnico/sin marcas | Importar Audio / Banco Sampler... |
| 84 | locale | es | Grabar Audio / AutoSampler MIDI... |
| 85 | locale | técnico/sin marcas | AutoSlicer / Cortador de Audio... |
| 86 | locale | sin determinar | Creador Multi-Modelo por Lotes... |
| 87 | locale | técnico/sin marcas | Exportar Modelo (.ZIP) |
| 88 | locale | técnico/sin marcas | Exportar SysEx (.SYX) |
| 89 | locale | técnico/sin marcas | Exportar SFZ (.SFZ + WAV ZIP) |
| 90 | locale | en | Exportar SoundFont 2 (.SF2) |
| 91 | locale | técnico/sin marcas | Exportar DecentSampler (.DSPRESET) |
| 92 | locale | técnico/sin marcas | Exportar Akai MPC (.XPM + WAV ZIP) |
| 93 | locale | técnico/sin marcas | Exportar Pack WAV Resintetizado (.ZIP) |
| 94 | locale | técnico/sin marcas | Exportar Binarios Raw |
| 95 | locale | sin determinar | Descargar binarios individuales de Hartmann |
| 96 | locale | sin determinar | Exportar Banco NeuronDB (.ZIP) |
| 97 | locale | técnico/sin marcas | Deshacer |
| 98 | locale | técnico/sin marcas | Rehacer |
| 99 | locale | es | Añadir Zona de Teclado (Dividir) |
| 100 | locale | técnico/sin marcas | Eliminar Zona Actual |
| 101 | locale | técnico/sin marcas | Auto-Reparar Cobertura MIDI 0..127 |
| 102 | locale | sin determinar | Reiniciar a 1 Zona (0..127) |
| 103 | locale | sin determinar | Asistente Guiado en 4 Pasos... |
| 104 | locale | en | Generar Modelo Neuron (Compilar) |
| 105 | locale | es | Ajustes del Modelo y Motor... |
| 106 | locale | sin determinar | Pipeline de Asistencia IA... |
| 107 | locale | mixto | Portada del Modelo (Artwork)... |
| 108 | locale | sin determinar | Test Ciego de Escucha A/B/C... |
| 109 | locale | técnico/sin marcas | Abrir Banco NeuronDB |
| 110 | locale | en | Mostrar/Ocultar Monitor Espectral y A/B/C |
| 111 | locale | es | Mostrar/Ocultar Cajón de Banco NeuronDB |
| 112 | locale | es | Mostrar/Ocultar Telemetría y Auditoría MIDI |
| 113 | locale | técnico/sin marcas | Tema Visual (Skin) |
| 114 | locale | en | Modo de Color |
| 115 | locale | técnico/sin marcas | Modo Claro |
| 116 | locale | técnico/sin marcas | Modo Oscuro |
| 117 | locale | técnico/sin marcas | Idioma / Language |
| 118 | locale | es | Ajustes y Audio/MIDI... |
| 119 | locale | mixto | Guía de Usuario y Especificaciones Hardware |
| 120 | locale | en | Configurar Companion IA Local... |
| 121 | locale | técnico/sin marcas | Acerca de ABDNeuModMakr |
| 122 | locale | sin determinar | MODELO DESTINO: |
| 123 | locale | técnico/sin marcas | 128/128 TECLAS MIDI LISTAS |
| 124 | locale | técnico/sin marcas | 128/128 TECLAS MIDI OK |
| 125 | locale | técnico/sin marcas | HUECOS DETECTADOS |
| 126 | locale | es | Cobertura continua de teclas MIDI 0..127 verificada. Haz clic para abrir la Auditoría. |
| 127 | locale | es | La cobertura MIDI 0..127 tiene huecos o solapamientos. Haz clic para inspeccionar y auto-reparar. |
| 128 | locale | es | Asistente de Creación Guiada en 4 Pasos (Ideal para empezar) |
| 129 | locale | es | Grabar Audio y AutoSampler MIDI (Ctrl+R) |
| 130 | locale | técnico/sin marcas | AutoSlicer / Cortador de Audio |
| 131 | locale | sin determinar | Creador Multi-Modelo por Lotes (Procesamiento masivo de carpetas) |
| 132 | locale | técnico/sin marcas | Abrir Banco de Modelos NeuronDB y AxionikDB |
| 133 | locale | es | Abrir Telemetría y Auditoría de Cobertura MIDI 0..127 |
| 134 | locale | es | Ajustes: Audio, MIDI, Proveedores IA y Temas |
| 135 | locale | mixto | Guía de Usuario y Especificaciones Hardware Hartmann |
| 136 | locale | sin determinar | Cambiar Tema Visual (Skin) |
| 137 | locale | sin determinar | Alternar Modo Claro / Oscuro |
| 138 | locale | es | Cambiar Idioma (Español / English) |
| 139 | locale | mixto | GUÍA DE USUARIO Y ESPECIFICACIONES HARTMANN NEURON |
| 140 | locale | sin determinar | Flujo de Trabajo y Herramientas |
| 141 | locale | técnico/sin marcas | Especificaciones Hartmann v1.2 |
| 142 | locale | es | Formatos y Exportación |
| 143 | locale | es | Atajos de Teclado |
### `src/core/i18n/locales/processPanel.ts` (87 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 9 | locale | en | Expand Model Generator Panel |
| 10 | locale | en | Generate / Compile Neuron Model (Ctrl+G) |
| 11 | locale | en | 4-Step Guided Creation Wizard |
| 12 | locale | en | Configure Model Parameters & Engine |
| 13 | locale | en | Model Identity & Target Format |
| 14 | locale | en | Resynthesis Engine & Level |
| 15 | locale | sin determinar | Metadata, Author & Provenance |
| 16 | locale | en | Cover Artwork (512×512 PNG) |
| 17 | locale | en | AI Assistance Pipeline (8 Stages) |
| 18 | locale | en | MODEL GENERATOR |
| 19 | locale | en | GLOBAL MODEL SETTINGS |
| 20 | locale | en | Wizard (4 Steps) |
| 21 | locale | en | Open step-by-step Guided Wizard to create a model from scratch |
| 22 | locale | en | Export… |
| 23 | locale | en | Export compiled model to ZIP, SysEx, SFZ, SF2, DecentSampler, MPC, or WAV |
| 24 | locale | en | Configure Model |
| 26 | locale | en | Collapse Model Generator Panel |
| 27 | locale | en | GENERATE NEURON MODEL |
| 28 | locale | en | GENERATING MODEL… |
| 29 | locale | en | Ready to compile {zones} {zoneWord} ({samples} assigned) |
| 30 | locale | en | Load at least 1 audio sample into a zone to generate a model |
| 31 | locale | en | Coverage issues detected ({count}) — click to auto-repair before compiling |
| 32 | locale | en | zone |
| 33 | locale | en | zones |
| 34 | locale | en | 1. MODEL IDENTITY |
| 35, 84 | locale | en | Slot #{slot} • {type} |
| 36 | locale | en | Classic Hartmann (.nrn/.ndb) |
| 37 | locale | en | Extended Axionik (.axk) |
| 38 | locale | en | 1D Hardware (128 Zones) |
| 39 | locale | en | 2D Extended ({count} Regions) |
| 40 | locale | técnico/sin marcas | 2. RESYNTHESIS ENGINE |
| 41 | locale | en | Level {level} ({partials} Partials) |
| 42 | locale | sin determinar | Enhanced DSP (HPSS + Smooth) |
| 43 | locale | técnico/sin marcas | Legacy Hartmann FFT |
| 44, 93 | locale | sin determinar | Resinator v2 (24-Bark HD) |
| 45 | locale | sin determinar | Domain: {domain} |
| 46 | locale | sin determinar | 3. METADATA & PROVENANCE |
| 47, 96 | locale | en | Set: {set} |
| 48 | locale | en | Category: {cat} |
| 49 | locale | sin determinar | Author: {author} |
| 50 | locale | en | 4. COVER ARTWORK |
| 51 | locale | en | Custom 512×512 PNG Ready |
| 52 | locale | técnico/sin marcas | Procedural Blueprint SVG/PNG |
| 53 | locale | en | Click to edit or generate cover |
| 54 | locale | en | 5. AI ASSISTANCE |
| 58 | locale | en | Expandir Panel Generador de Modelos |
| 59 | locale | en | Generar / Compilar Modelo Neuron (Ctrl+G) |
| 60 | locale | es | Asistente de Creación Guiada en 4 Pasos |
| 61 | locale | es | Configurar Parámetros del Modelo y Motor |
| 62 | locale | es | Identidad del Modelo y Formato Destino |
| 63 | locale | es | Motor y Nivel de Resíntesis |
| 64 | locale | sin determinar | Metadatos, Autor y Procedencia |
| 65 | locale | es | Portada del Modelo (PNG 512×512) |
| 66 | locale | sin determinar | Pipeline de Asistencia IA (8 Etapas) |
| 67 | locale | técnico/sin marcas | GENERADOR DE MODELOS |
| 68 | locale | es | AJUSTES GLOBALES DEL MODELO |
| 69 | locale | técnico/sin marcas | Asistente (4 Pasos) |
| 70 | locale | es | Abrir Asistente Guiado paso a paso para crear un modelo desde cero |
| 71 | locale | sin determinar | Exportar… |
| 72 | locale | técnico/sin marcas | Exportar modelo compilado a ZIP, SysEx, SFZ, SF2, DecentSampler, MPC o WAV |
| 73 | locale | técnico/sin marcas | Configurar Modelo |
| 75 | locale | en | Plegar Panel Generador de Modelos |
| 76 | locale | en | GENERAR MODELO NEURON |
| 77 | locale | sin determinar | GENERANDO MODELO… |
| 78 | locale | mixto | Listo para compilar {zones} {zoneWord} ({samples} con muestra) |
| 79 | locale | es | Carga al menos 1 muestra de audio en una zona para generar un modelo |
| 80 | locale | mixto | Problemas de cobertura ({count}) — haz clic para auto-reparar antes de compilar |
| 81 | locale | técnico/sin marcas | zona |
| 82 | locale | técnico/sin marcas | zonas |
| 83 | locale | es | 1. IDENTIDAD DEL MODELO |
| 85 | locale | es | Hartmann Clásico (.nrn/.ndb) |
| 86 | locale | técnico/sin marcas | Axionik Extendido (.axk) |
| 87 | locale | en | Hardware 1D (128 Zonas) |
| 88 | locale | en | Extendido 2D ({count} Regiones) |
| 89 | locale | es | 2. MOTOR DE RESÍNTESIS |
| 90 | locale | en | Nivel {level} ({partials} Parciales) |
| 91 | locale | sin determinar | DSP Mejorado (HPSS + Suavizado) |
| 92 | locale | es | FFT Hartmann Clásico |
| 94 | locale | sin determinar | Dominio: {domain} |
| 95 | locale | sin determinar | 3. METADATOS Y PROCEDENCIA |
| 97 | locale | es | Categoría: {cat} |
| 98 | locale | sin determinar | Autor: {author} |
| 99 | locale | en | 4. PORTADA (ARTWORK) |
| 100 | locale | es | PNG 512×512 Personalizado Listo |
| 101 | locale | técnico/sin marcas | Blueprint Procedural SVG/PNG |
| 102 | locale | es | Haz clic para editar o generar portada |
| 103 | locale | técnico/sin marcas | 5. ASISTENCIA IA |
### `src/core/i18n/locales/ribbonKeyboard.ts` (21 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 9 | locale | en | KEY (0 C-2 .. 127 G8) × VELOCITY (1..127) ZONE MAP |
| 10 | locale | en | Drag vertical border: Key Split \| Drag horizontal line: Vel Split |
| 11 | locale | en | 2D Multi-Region Map — Click region to select \| Drag borders to resize Key & Velocity |
| 12 | locale | sin determinar | WAVE: |
| 13, 30 | locale | sin determinar | A: Original |
| 14 | locale | sin determinar | B: Processed |
| 15 | locale | en | Show original input sample waveform on the ribbon |
| 16 | locale | en | Show processed / resynthesized waveform on the ribbon |
| 20 | locale | en | KEYBED RANGE: |
| 21 | locale | en | Shift visible keyboard range down 1 octave |
| 22 | locale | en | Shift visible keyboard range up 1 octave |
| 26 | locale | sin determinar | MAPA DE ZONAS: TECLA (0 C-2 .. 127 G8) × VELOCIDAD (1..127) |
| 27 | locale | es | Arrastra borde vertical: División de Tecla \| Arrastra línea horizontal: División de Velocidad |
| 28 | locale | es | Mapa 2D Multi-Región — Clic para seleccionar \| Arrastra bordes para ajustar Tecla y Velocidad |
| 29 | locale | sin determinar | ONDA: |
| 31 | locale | sin determinar | B: Procesada |
| 32 | locale | es | Mostrar forma de onda de la muestra original en la cinta |
| 33 | locale | es | Mostrar forma de onda procesada / resintetizada en la cinta |
| 37 | locale | es | RANGO DE TECLADO: |
| 38 | locale | es | Desplazar rango visible del teclado 1 octava hacia abajo |
| 39 | locale | es | Desplazar rango visible del teclado 1 octava hacia arriba |
### `src/core/i18n/locales/spectralView.ts` (54 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 9 | locale | en | Select a zone to inspect its 2D spectrogram and neural partial layers |
| 10 | locale | en | SPECTRAL & A/B/C MONITOR |
| 11 | locale | técnico/sin marcas | Partials |
| 12 | locale | en | Layer |
| 13 | locale | en | Layers |
| 14 | locale | sin determinar | Quality: Enhanced {enhanced}% \| Legacy {legacy}% |
| 15 | locale | en | Objective Resynthesis Quality Score (Cosine Similarity + Envelope Correlation + Residual SNR) |
| 16 | locale | técnico/sin marcas | 2D SPECTROGRAM |
| 17 | locale | técnico/sin marcas | 64 PARTIALS |
| 18 | locale | técnico/sin marcas | WAVEFORM A/B/C |
| 19 | locale | en | LOG CURVE |
| 20 | locale | en | ABDShared SpectrumPlotter (20 Hz..20 kHz Target vs Model vs Residual) |
| 21 | locale | técnico/sin marcas | L1 Harmonic |
| 22 | locale | en | L2 Sub/Crest |
| 23 | locale | técnico/sin marcas | L3 Transient |
| 24 | locale | en | Partials Overlay: {state} |
| 25 | locale | técnico/sin marcas | ON |
| 26 | locale | técnico/sin marcas | OFF |
| 27 | locale | en | Hover graph to inspect frequency, partial & layer |
| 28, 60 | locale | técnico/sin marcas | A: Original ({rms} dB) |
| 29 | locale | técnico/sin marcas | B: Legacy DSP ({rms} dB) |
| 30 | locale | técnico/sin marcas | C: Enhanced DSP ({rms} dB) |
| 31, 63 | locale | sin determinar | D: Resinator v2 (HD) |
| 32 | locale | en | Stop |
| 33 | locale | en | SOURCE / KEYB: |
| 34, 66 | locale | sin determinar | A: ORIGINAL |
| 35 | locale | sin determinar | B: LEGACY |
| 36 | locale | sin determinar | C: ENHANCED |
| 37, 69 | locale | sin determinar | D: RESINATOR V2 |
| 41 | locale | es | Selecciona una zona para inspeccionar su espectrograma 2D y capas de parciales neuronales |
| 42 | locale | en | MONITOR ESPECTRAL Y A/B/C |
| 43 | locale | técnico/sin marcas | Parciales |
| 44 | locale | técnico/sin marcas | Capa |
| 45 | locale | técnico/sin marcas | Capas |
| 46 | locale | es | Calidad: Mejorado {enhanced}% \| Clásico {legacy}% |
| 47 | locale | es | Puntuación Objetiva de Calidad de Resíntesis (Similitud Coseno + Correlación de Envolvente + SNR Residual) |
| 48 | locale | técnico/sin marcas | ESPECTROGRAMA 2D |
| 49 | locale | técnico/sin marcas | 64 PARCIALES |
| 50 | locale | técnico/sin marcas | ONDA A/B/C |
| 51 | locale | técnico/sin marcas | CURVA LOG |
| 52 | locale | técnico/sin marcas | SpectrumPlotter ABDShared (20 Hz..20 kHz Original vs Modelo vs Residual) |
| 53 | locale | es | L1 Armónico |
| 54 | locale | en | L2 Sub/Cresta |
| 55 | locale | técnico/sin marcas | L3 Transitorio |
| 56 | locale | mixto | Superposición Parciales: {state} |
| 57 | locale | es | SÍ |
| 58 | locale | técnico/sin marcas | NO |
| 59 | locale | es | Pasa el cursor sobre el gráfico para inspeccionar frecuencia, parcial y capa |
| 61 | locale | es | B: DSP Clásico ({rms} dB) |
| 62 | locale | técnico/sin marcas | C: DSP Mejorado ({rms} dB) |
| 64 | locale | técnico/sin marcas | Parar |
| 65 | locale | es | FUENTE / TECLADO: |
| 67 | locale | es | B: CLÁSICO |
| 68 | locale | sin determinar | C: MEJORADO |
### `src/core/i18n/locales/telemetryDrawer.ts` (30 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 9 | locale | en | TELEMETRY & MIDI COVERAGE AUDIT |
| 10 | locale | en | Close Drawer |
| 11 | locale | técnico/sin marcas | ENGINE EVENT STREAM |
| 12 | locale | en | ABDNeuModMakr session engine initialized. |
| 13 | locale | técnico/sin marcas | COVERAGE ISSUES DETECTED |
| 14 | locale | sin determinar | CONTINUOUS COVERAGE 0..127 VERIFIED |
| 15 | locale | técnico/sin marcas | 128-NOTE MIDI COVERAGE MAP (0..127): |
| 16 | locale | técnico/sin marcas | 128-NOTE MIDI COVERAGE MAP (0..127) |
| 17 | locale | en | ZONES |
| 18 | locale | en | SAMPLES ASSIGNED |
| 19 | locale | técnico/sin marcas | MIDI NOTES |
| 20 | locale | sin determinar | Errors requiring attention: |
| 21 | locale | técnico/sin marcas | Auto-Repair MIDI 0..127 Coverage |
| 22 | locale | en | Automatically sort zones, close gaps/overlaps across 0..127, and clamp root keys |
| 23 | locale | en | All 128 MIDI note slots are partitioned continuously with no gaps or overlaps. Session is ready for Model Maker processing. |
| 28 | locale | es | TELEMETRÍA Y AUDITORÍA DE COBERTURA MIDI |
| 29 | locale | es | Cerrar Cajón |
| 30 | locale | es | FLUJO DE EVENTOS DEL MOTOR |
| 31 | locale | es | Motor de sesión ABDNeuModMakr inicializado. |
| 32 | locale | sin determinar | PROBLEMAS DE COBERTURA DETECTADOS |
| 33 | locale | es | COBERTURA CONTINUA 0..127 VERIFICADA |
| 34 | locale | es | MAPA DE COBERTURA MIDI DE 128 NOTAS (0..127): |
| 35 | locale | es | MAPA DE COBERTURA MIDI DE 128 NOTAS (0..127) |
| 36 | locale | técnico/sin marcas | ZONAS |
| 37 | locale | técnico/sin marcas | MUESTRAS ASIGNADAS |
| 38 | locale | es | NOTAS MIDI |
| 39 | locale | es | Errores que requieren atención: |
| 40 | locale | técnico/sin marcas | Auto-Reparar Cobertura MIDI 0..127 |
| 41 | locale | es | Ordenar zonas automáticamente, cerrar huecos/solapamientos en 0..127 y ajustar teclas raíz |
| 42 | locale | mixto | Las 128 notas MIDI están particionadas de forma continua sin huecos ni solapamientos. La sesión está lista para procesar en Model Maker. |
### `src/core/i18n/locales/terms.ts` (57 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 9 | locale | en | Pre-import Review (Preflight) |
| 10 | locale | en | Pre-batch Review (Preflight) |
| 11 | locale | en | Pre-export Review (Preflight) |
| 12 | locale | en | Recording Noise Profile (Noise Print) |
| 13 | locale | en | Snap cuts to zero-crossing (zc-snap) |
| 14 | locale | técnico/sin marcas | Treble Reconstructor (BWE) |
| 18 | locale | sin determinar | Interface Language / Idioma: |
| 19, 64 | locale | es | Español (ES) |
| 20, 65 | locale | técnico/sin marcas | English (EN) |
| 21 | locale | en | Interface language set to English (EN) |
| 25 | locale | en | AI: DISABLED (DSP) |
| 26 | locale | en | DISABLED · 100% DSP |
| 27 | locale | en | AI Assistance disabled (deterministic mathematical engine) |
| 30 | locale | sin determinar | AI: 0/{total} STAGES (DSP) |
| 31 | locale | en | AI: OFFLINE (DSP) |
| 32 | locale | sin determinar | 0/{total} STAGES · 100% DSP |
| 33 | locale | en | OFFLINE · 100% DSP |
| 34 | locale | en | All pipeline stages are configured in deterministic DSP mode |
| 35 | locale | en | No external AI engine connected and 0 AI stages active (100% DSP) |
| 36 | locale | en | AI Status: All {total} pipeline stages are in deterministic DSP mode (0/{total} AI stages). Click to enable AI stages. |
| 38 | locale | en | AI Status: Not connected to Bridge/Cloud and 0/{total} AI stages active (100% deterministic DSP). Click to configure AI engines. |
| 40, 85 | locale | en | BRIDGE |
| 41 | locale | técnico/sin marcas | CLOUD |
| 42, 87 | locale | técnico/sin marcas | LOCAL |
| 43 | locale | en | Local Companion Bridge (Python GPU/CPU :7860) |
| 44 | locale | en | Cloud BYOK API (Private browser key) |
| 45 | locale | sin determinar | Local Browser (WebGPU / WASM) |
| 46 | locale | sin determinar | Local Browser (WASM SIMD) |
| 47 | locale | sin determinar | Local Browser (Deterministic DSP) |
| 48 | locale | en | AI: {mode} ({active}/{total}) |
| 49 | locale | en | AI Status: {mode} — {engine}. Active stages: {active}/{total}. No AI action performs silent fallbacks. |
| 54 | locale | es | Revisión antes de importar (Preflight) |
| 55 | locale | es | Revisión antes de procesar el lote (Preflight) |
| 56 | locale | es | Revisión antes de exportar (Preflight) |
| 57 | locale | mixto | Huella de ruido de esta grabación (Noise Print) |
| 58 | locale | mixto | Ajustar cortes al cruce por cero (zc-snap) |
| 59 | locale | sin determinar | Reconstructor de agudos (BWE) |
| 63 | locale | es | Idioma de la interfaz / Language: |
| 66 | locale | es | Idioma de la interfaz cambiado a Español (ES) |
| 70 | locale | sin determinar | IA: DESACTIVADA (DSP) |
| 71 | locale | sin determinar | DESACTIVADA · 100% DSP |
| 72 | locale | es | Asistencia IA desactivada (motor matemático determinista) |
| 75 | locale | sin determinar | IA: 0/{total} ETAPAS (DSP) |
| 76 | locale | es | IA: SIN CONEXIÓN (DSP) |
| 77 | locale | sin determinar | 0/{total} ETAPAS · 100% DSP |
| 78 | locale | es | SIN CONEXIÓN · 100% DSP |
| 79 | locale | es | Todas las etapas están configuradas en modo DSP determinista |
| 80 | locale | es | Sin conexión a motores externos y 0 etapas IA activas (100% DSP) |
| 83 | locale | mixto | Estado IA: Sin conexión a Bridge/Nube y 0/{total} etapas IA activas (100 % DSP determinista). Haz clic para configurar motores IA. |
| 86 | locale | técnico/sin marcas | NUBE |
| 88 | locale | en | Companion Bridge Local (Python GPU/CPU :7860) |
| 89 | locale | en | Cloud BYOK API (Clave privada en navegador) |
| 90 | locale | sin determinar | Navegador Local (WebGPU / WASM) |
| 91 | locale | sin determinar | Navegador Local (WASM SIMD) |
| 92 | locale | sin determinar | Navegador Local (DSP Determinista) |
| 93 | locale | en | IA: {mode} ({active}/{total}) |
| 94 | locale | mixto | Estado IA: {mode} — {engine}. Etapas activas: {active}/{total}. Ninguna acción IA hace fallback silencioso. |
### `src/core/i18n/locales/zoneInspector.ts` (117 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 9 | locale | en | No zone selected |
| 10 | locale | en | {count} INTERSECTION |
| 11 | locale | en | {count} INTERSECTIONS |
| 12 | locale | en | {count} Key & Velocity intersection(s) detected across regions |
| 13 | locale | en | {count} DRUM COLLISION |
| 14 | locale | en | {count} DRUM COLLISIONS |
| 15 | locale | en | {count} GM Drum collision(s) detected across items |
| 16 | locale | en | KEY MAP: |
| 17 | locale | técnico/sin marcas | Chromatic |
| 18 | locale | en | Standard Chromatic Keyboard Mapping (Piano / Synth pitch scale C-2..G8) |
| 19 | locale | en | GM Drum Map |
| 23 | locale | en | Tempo in BPM (30..300) to sync Resinator v2 and play REX / chromatic sequences |
| 25 | locale | en | Play chromatic sequence / REX slices at current BPM |
| 26 | locale | en | Stop sequence playback |
| 27 | locale | técnico/sin marcas | Tools |
| 29 | locale | técnico/sin marcas | Record |
| 30 | locale | en | Record (Audio Recorder & MIDI AutoSampler) |
| 31 | locale | en | Loop Editor |
| 32 | locale | en | Loop Editor (Waveform & Zero-Crossing) for Region #{index} |
| 33 | locale | en | Loop Editor (Waveform & Zero-Crossing) for Zone #{index} |
| 34 | locale | en | AutoLoop All Zones |
| 35 | locale | en | AutoLoop all zones (zc-snap): computes and applies zero-crossing loop points to every zone |
| 36, 106 | locale | técnico/sin marcas | AutoSlicer |
| 37 | locale | en | AutoSlicer (Audio Chopper) |
| 38 | locale | en | Spectral / A-B |
| 39 | locale | en | Toggle Spectral & A/B/C Resynthesis Inspector (Shortcut: Ctrl+E) |
| 40 | locale | en | Edit Region #{index} |
| 42 | locale | en | Edit Zone #{index} |
| 43 | locale | en | Open Right Drawer to Edit Zone #{index} Metadata |
| 44 | locale | en | Model Settings |
| 45 | locale | en | Open Model Configuration & Global Properties |
| 46 | locale | en | New Region |
| 48 | locale | en | Remove Region |
| 49 | locale | en | Remove selected Sampler Region |
| 50 | locale | en | New Zone |
| 52 | locale | en | Remove Zone |
| 53 | locale | en | Remove Zone and merge boundaries (Shortcut: Delete) |
| 54 | locale | en | Region |
| 55 | locale | en | Zone |
| 56 | locale | en | Low Key |
| 57 | locale | en | Root Key |
| 58 | locale | en | Drum Piece (Root) |
| 59 | locale | en | High Key |
| 60 | locale | técnico/sin marcas | Low Vel |
| 61 | locale | técnico/sin marcas | High Vel |
| 62 | locale | en | Sample |
| 63 | locale | en | Mode / Loop |
| 64 | locale | en | Detune |
| 65 | locale | técnico/sin marcas | Volume |
| 66, 136 | locale | técnico/sin marcas | Pan |
| 67 | locale | técnico/sin marcas | Act |
| 68 | locale | en | GM DRUM MAP |
| 69 | locale | en | REGION #{index} ({total} REGIONS) |
| 70 | locale | en | ZONE #{index} ({total} / 128 MAX) |
| 71 | locale | en | Empty Sample |
| 72 | locale | en | Audition sample |
| 73 | locale | en | Stop playback |
| 74 | locale | en | Open Zone / Region Inspector Drawer |
| 75 | locale | en | Open Waveform Loop Editor |
| 79 | locale | técnico/sin marcas | Ninguna zona seleccionada |
| 80 | locale | mixto | {count} INTERSECCIÓN |
| 81 | locale | en | {count} INTERSECCIONES |
| 82 | locale | mixto | {count} intersección(es) de Tecla y Velocidad detectadas entre regiones |
| 83 | locale | mixto | {count} COLISIÓN BATERÍA |
| 84 | locale | mixto | {count} COLISIONES BATERÍA |
| 85 | locale | mixto | {count} colisión(es) GM Drum detectadas entre elementos |
| 86 | locale | sin determinar | MAPA TECLAS: |
| 87 | locale | es | Cromático |
| 88 | locale | es | Mapeo de Teclado Cromático Estándar (Escala de tono Piano / Sintetizador C-2..G8) |
| 89 | locale | es | Mapa Batería GM |
| 93 | locale | es | Velocidad en BPM (30..300) para sincronizar Resinator v2 y reproducir secuencias REX / cromáticas |
| 95 | locale | mixto | Reproducir secuencia cromática / slices REX al BPM indicado |
| 96 | locale | es | Detener secuencia |
| 97 | locale | técnico/sin marcas | Herramientas |
| 99 | locale | es | Grabar |
| 100 | locale | es | Grabar (Grabadora de Audio y AutoSampler MIDI) |
| 101 | locale | técnico/sin marcas | Editor de Bucles |
| 102 | locale | mixto | Editor de Bucles (Forma de Onda y Cruce por Cero) para Región #{index} |
| 103 | locale | mixto | Editor de Bucles (Forma de Onda y Cruce por Cero) para Zona #{index} |
| 104 | locale | es | AutoLoop en todas las zonas |
| 105 | locale | mixto | AutoLoop en todas las zonas (zc-snap): calcula y aplica puntos de bucle por cruce por cero en cada zona |
| 107 | locale | técnico/sin marcas | AutoSlicer (Cortador de Audio) |
| 108 | locale | técnico/sin marcas | Espectral / A-B |
| 109 | locale | mixto | Mostrar/Ocultar Inspector Espectral y Resíntesis A/B/C (Atajo: Ctrl+E) |
| 110 | locale | mixto | Editar Región #{index} |
| 112 | locale | en | Editar Zona #{index} |
| 113 | locale | mixto | Abrir Cajón Lateral para Editar Metadatos de la Zona #{index} |
| 114 | locale | es | Ajustes del Modelo |
| 115 | locale | es | Abrir Configuración del Modelo y Propiedades Globales |
| 116 | locale | es | Nueva Región |
| 117 | locale | es | Crear una nueva Región Sampler vacía en el siguiente rango de Tecla/Velocidad disponible |
| 118 | locale | es | Eliminar Región |
| 119 | locale | es | Eliminar la Región Sampler seleccionada |
| 120 | locale | técnico/sin marcas | Nueva Zona |
| 122 | locale | técnico/sin marcas | Eliminar Zona |
| 123 | locale | es | Eliminar Zona y fusionar límites (Atajo: Supr) |
| 124 | locale | es | Región |
| 125 | locale | técnico/sin marcas | Zona |
| 126 | locale | técnico/sin marcas | Tecla Inf |
| 127 | locale | es | Tecla Raíz |
| 128 | locale | es | Pieza Batería (Raíz) |
| 129 | locale | técnico/sin marcas | Tecla Sup |
| 130 | locale | técnico/sin marcas | Vel Inf |
| 131 | locale | técnico/sin marcas | Vel Sup |
| 132 | locale | es | Muestra |
| 133 | locale | técnico/sin marcas | Modo / Bucle |
| 134 | locale | es | Desafinación |
| 135 | locale | es | Volumen |
| 137 | locale | es | Acción |
| 138 | locale | es | MAPA BATERÍA GM |
| 139 | locale | mixto | REGIÓN #{index} ({total} REGIONES) |
| 140 | locale | mixto | ZONA #{index} ({total} / 128 MÁX) |
| 141 | locale | es | Sin Muestra |
| 142 | locale | es | Escuchar muestra |
| 143 | locale | es | Detener reproducción |
| 144 | locale | mixto | Abrir Cajón Inspector de Zona / Región |
| 145 | locale | sin determinar | Abrir Editor de Bucles de Forma de Onda |
### `src/core/import/importPreflight.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 222 | html | técnico/sin marcas | r.lowKey |
### `src/core/import/model/importModelFiles.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 55 | html | en | Import Model Folder ( |
### `src/core/pipeline/instrumentReplaceOps.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 36 | html | sin determinar | \| ReadonlyArray |
### `src/core/pipeline/processOps.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 135 | prop:message | en | Initializing 8192-point STFT & harmonic peak-picking engine... |
| 184, 267, 305 | prop:message | en | Process cancelled by user |
### `src/core/pipeline/zoneOps.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 31 | html | técnico/sin marcas | z.lowKey |
### `src/core/soundfontMetadata.ts` (19 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 23 | prop:label | en | IENG — Sound Designer / Engineer |
| 30 | prop:label | en | ICOP — Copyright Statement |
| 37 | prop:label | en | ICRD — Creation Date |
| 44 | prop:label | en | ISFT — Authoring Software / Tool |
| 51 | prop:label | en | IPRD — Target Product / Synth |
| 58 | prop:label | en | ICMT — Comments & Performance Notes |
| 65 | prop:label | técnico/sin marcas | isng — Sound Engine Target |
| 74 | prop:label | en | Microphone — Transducer Model |
| 81 | prop:label | en | Mic Position — Placement |
| 88 | prop:label | en | Preamp / Console — Outboard Chain |
| 95 | prop:label | en | Acoustic Space — Hall / Studio |
| 104 | prop:label | en | Instrument Make — Manufacturer / Luthier |
| 111 | prop:label | en | Year — Vintage / Fabrication |
| 118 | prop:label | en | Tuning — Concert Pitch / Temperament |
| 127 | prop:label | en | Genre — Musical Style |
| 134 | prop:label | en | Round Robin — Hit Alternation |
| 141 | prop:label | en | Dynamic Layers — Velocity Mapping |
| 148 | prop:label | en | Articulations — Playing Techniques |
| 155 | prop:label | en | Contact — Creator Website / Support |
### `src/core/wizard/engine/resultLabels.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 49 | prop:label | mixto | Batería / Percusión (Kit por golpes) |
| 56 | prop:label | es | Melodía / Frase (Varias notas) |
| 65 | prop:label | es | Nota única / Instrumento cromático |
### `src/ui/bank/axionikActions.ts` (13 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 38 | html | en | Sub-library: |
| 46 | attr:title | en | Delete current sub-library (must be empty) |
| 51 | html | en | Sort: |
| 53 | html | en | Ordinal # (Manual) |
| 54 | html | en | Name (A-Z) |
| 55 | html | en | Recent Date |
| 89 | toast | en | Moved "${item.name}" to "${targetSub}" |
| 92 | toast | en | Failed to move model: ${msg} |
| 145 | toast | en | Created sub-library "${clean}" |
| 148 | toast | en | Failed to create sub-library: ${msg} |
| 155 | confirmDialog | en | Are you sure you want to delete the empty sub-library "${subName}"? |
| 164 | toast | en | Deleted sub-library "${subName}" |
| 167 | toast | en | Cannot delete sub-library: ${msg} |
### `src/ui/bank/bankShellLifecycle.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 100 | textContent | técnico/sin marcas | ${getBankTabLabel(id)} |
### `src/ui/bank/renderAxionikTab.ts` (6 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 71 | html | en | No models in AxionikDB library yet |
| 72 | html | en | Save your extended models to AxionikDB or configure the library folder in Settings. |
| 75 | html | técnico/sin marcas | Configure AxionikDB Folder... |
| 117 | prop:label | en | Load |
| 118 | prop:label | técnico/sin marcas | Duplicate |
| 119 | prop:label | técnico/sin marcas | Move... |
### `src/ui/bank/renderLibraryTab.ts` (4 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 45 | html | sin determinar | No library folder scanned yet |
| 46 | html | en | Select a NeuronDB library folder to browse its models here. |
| 49 | html | en | Select Library Folder... |
| 98 | prop:label | en | Load |
### `src/ui/bank/renderModelsTab.ts` (5 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 17 | toast | en | There are no generated models to clear in this bank. |
| 20 | confirmDialog | en | Clear all ${bank.models.length} generated model(s) from the bank? This cannot be undone. |
| 40 | html | en | No models generated in this bank yet |
| 41 | html | en | Create zones, assign samples, and click Process to generate models. |
| 98 | attr:alt | en | ${escAttr(m.name)} |
### `src/ui/bank/renderPresetsTab.ts` (4 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 22 | html | en | No sound presets loaded |
| 23 | html | en | Presets are loaded from NeuronDB/Sounds or your library folder. |
| 26 | html | sin determinar | Configure NeuronDB Library Folder... |
| 81 | prop:label | en | Load Sound |
### `src/ui/batch/batchDiscoverView.ts` (14 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 98 | html | es | o carpetas de bucles aquí' : 'Drag & drop |
| 101 | html | es | o carpetas de audio aquí' : 'Drag & drop |
| 146 | html | mixto | para escanear rutas de disco local directamente.' : 'Companion Bridge is offline. Start the bridge daemon on |
| 174 | attr:title | mixto | En proceso Batch, este modelo IA se mantiene caliente en VRAM y procesa todas las muestras del lote de forma consecutiva antes de pasar al siguiente paso |
| 178 | attr:title | sin determinar | ${escAttr(b.tooltip)} |
| 279 | attr:title | es | Paso obligatorio para garantizar la integridad del modelo |
| 294 | attr:title | mixto | Estado de marcas por muestra (Sample Processing Ledger) |
| 326 | html | técnico/sin marcas | DSP Determinista |
| 326 | html | técnico/sin marcas | IA Local GPU |
| 326 | html | en | IA Cloud BYOK |
| 326, 326 | html | técnico/sin marcas | Resinator 2 HD |
| 326 | html | técnico/sin marcas | Deterministic DSP |
| 326 | html | técnico/sin marcas | Local GPU AI |
| 326 | html | en | Cloud BYOK AI |
### `src/ui/batch/batchEvents.ts` (5 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 115 | toast | sin determinar | Carpeta seleccionada: ${picked} |
| 124 | toast | en | Please enter a directory path on your local disk. |
| 140 | toast | en | Scan failed: ${err instanceof Error ? err.message : String(err)} |
| 243 | toast | sin determinar | Carpeta de destino actualizada: ${picked} |
| 289 | confirmDialog | en | Are you sure you want to cancel the batch? |
### `src/ui/batch/batchPreflightView.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 136 | attr:placeholder | en | Default |
| 147 | html | sin determinar | AutoSlicer Pipeline: |
| 266 | html | técnico/sin marcas | Slug |
### `src/ui/batch/batchQueueOps.ts` (9 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 40 | toast | en | Loaded ${candidates.length} candidates from ${originTitle}. |
| 49 | toast | en | No presets found in SoundFont "${soundFontName}". |
| 111 | toast | en | No supported loop or audio files found for Batch AutoSlicer. |
| 229 | toast | en | No supported sampler banks, presets, disk images, or audio files found in selection. |
| 237 | toast | en | Failed to ingest batch files: ${err instanceof Error ? err.message : String(err)} |
| 291 | toast | en | Discovered ${extracted.length} loop(s) for Batch AutoSlicer. |
| 293 | toast | en | Failed to read loop files: ${err instanceof Error ? err.message : String(err)} |
| 303 | toast | en | Please select at least one model to process. |
| 333 | toast | en | Batch queue error: ${err instanceof Error ? err.message : String(err)} |
### `src/ui/BatchProcessorModal.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 204 | confirmDialog | en | A batch process is currently running. Do you want to cancel it and exit? |
### `src/ui/bootRecovery.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 94 | html | en | ABDNeuModMakr failed to start |
| 96 | html | en | Startup could not finish cleanly. This is usually caused by restricted browser storage, a blocked IndexedDB handle in another tab, or corrupted local session state. |
### `src/ui/chopper/a11yKeyboard.ts` (4 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 95 | toast | en | Need at least 2 boundaries to delete. |
| 102 | toast | en | No slice at active boundary. |
| 119 | toast | en | Deleted slice #${slice.index}. |
| 179, 200 | html | técnico/sin marcas | Math.abs(b - sl.startFrame) |
### `src/ui/chopper/actionEventOps.ts` (5 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 55 | toast | en | Removed cut boundary #${bIdx}. |
| 88 | toast | en | Downloaded Standard MIDI pattern for sliced audio. |
| 119 | toast | en | DSP Denoise failed: ${err instanceof Error ? err.message : String(err)} |
| 157 | toast | en | Sending audio to AI Bridge with noise profile removal... |
| 188 | toast | en | AI Enhance failed: ${err instanceof Error ? err.message : String(err)} |
### `src/ui/chopper/bindEventsOps.ts` (18 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 83 | html | en | Slicing Mode |
| 83 | html | técnico/sin marcas | to |
| 89 | toast | en | Mode switched to ${newMode}: manual cuts preserved. |
| 98 | toast | en | Mode switched to ${newMode}: reset to auto. |
| 146 | toast | técnico/sin marcas | Target BPM ajustado a ${bpm} BPM (transitorios de 25 ms bloqueados). |
| 169 | html | técnico/sin marcas | Transient Sensitivity |
| 174, 185, 201, 213 | textContent | en | ${ui.state.options.sensitivity}% |
| 177 | toast | en | Sensitivity set to ${newSens}%: preserved ${ui.state.manualCutFrames.size} manual cut(s). |
| 188 | toast | en | Sensitivity set to ${newSens}%: reset to automatic transient detection. |
| 193 | textContent | sin determinar | ${prevSensVal}% |
| 229 | html | en | Silence Gate Threshold |
| 234, 245, 261, 273 | textContent | en | ${ui.state.options.silenceThresholdDb} dB |
| 237 | toast | en | Silence gate set to ${newSilence} dB: preserved manual edits. |
| 248 | toast | en | Silence gate set to ${newSilence} dB: reset to auto. |
| 253 | textContent | técnico/sin marcas | ${prevSilenceVal} dB |
| 304 | toast | en | Load audio before toggling Normalize. |
| 318 | toast | en | Normalize OFF: back to original levels. |
| 330 | toast | en | Reset all slices to automatic transient detection. |
### `src/ui/chopper/chopperCanvasContextMenuEvents.ts` (8 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 44 | prop:label | en | Delete Cut Boundary |
| 53 | toast | en | Removed cut boundary #${hoveredBIdx}. |
| 58 | prop:label | en | Snap to 0-Crossing |
| 66 | prop:label | técnico/sin marcas | Inspect in Magnifier |
| 132 | html | técnico/sin marcas | Math.abs(b - clickedFrame) |
| 137 | toast | en | Added slice cut at ${clickedFrame.toLocaleString()} smp. |
| 163 | toast | en | Captured noise print from Slice #${hitSlice.index} (${ui.state.capturedNoiseProfile.levelDbfs.toFixed(1)} dBFS). Ready for DSP cleaning or AI Enhance! |
| 179 | toast | en | Deleted slice #${hitSlice.index}. |
### `src/ui/chopper/chopperCanvasDoubleClickEvents.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 36 | html | técnico/sin marcas | Math.abs(b - splitFrame) |
| 41 | toast | en | Added slice cut at ${splitFrame.toLocaleString()} smp. |
### `src/ui/chopper/chopperCanvasPointerEvents.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 100 | html | técnico/sin marcas | Math.abs(b - hit.startFrame) |
### `src/ui/chopper/chopperLoadOps.ts` (8 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 52 | toast | en | Imported ${parsed.sliceFrames.length} slices from ${parsed.formatLabel} (${file.name}) |
| 87 | toast | en | Loaded "${file.name}" with ${embedded.sliceFrames.length} embedded ${embedded.formatLabel} slices! |
| 105 | toast | en | Failed to decode audio file: ${msg} |
| 112 | toast | en | Please load an audio file first before importing a slice marker track. |
| 119 | toast | en | Could not find valid slice markers in "${file.name}". |
| 135 | toast | en | Applied ${parsed.sliceFrames.length} slices from ${parsed.formatLabel} (${file.name})! |
| 141 | toast | en | Failed to parse slice file: ${msg} |
| 173 | toast | en | Loaded 2-second synthesized test beat for slicer auditioning. |
### `src/ui/chopper/chopperOpenOps.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 89 | toast | mixto | Cargadas ${ctx.state.currentResult.slices.length} notas/velocidades desde el manifiesto MIDI de AutoSampler (${filename}) |
### `src/ui/chopper/chopperRenderTemplate.ts` (56 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 42 | attr:aria-label | mixto | ${es ? 'Cerrar' : 'Close'} |
| 65 | attr:title | mixto | ${es ? 'Cargar un ritmo de prueba sintetizado de 2 segundos para probar sin muestra' : 'Load a 2-second synthesized test beat to test slicing without a sample'} |
| 79 | html | en | ZOOM: |
| 80 | attr:title | en | ${es ? 'Alejar forma de onda' : 'Zoom Out Waveform'} |
| 82 | attr:title | en | ${es ? 'Acercar forma de onda' : 'Zoom In Waveform'} |
| 83 | attr:title | mixto | ${es ? 'Encajar todo el archivo de audio' : 'Fit Entire Audio File to Viewport'} |
| 84 | attr:title | mixto | ${es ? 'Reproducir o detener el WAV completo de principio a fin' : 'Play or stop the entire WAV file from start to end'} |
| 96 | attr:title | mixto | ${es ? 'Abrir otro archivo de audio' : 'Open another audio file'} |
| 109 | attr:title | mixto | ${es ? 'Atajos de teclado: ←/→ cambiar corte · Shift+←/→ desplazar corte ±1 muestra (Alt+Shift ±10) · Espacio/Enter oír rebanada · Supr borrar corte' : 'Keyboard shortcuts: ←/→ select cut · Shift+←/→ nudge cut ±1 sample (Alt+Shift ±10) · Space/Enter audition slice · Del remove cu… [+3 car.] |
| 123 | attr:title | en | ${es ? 'Frontera de corte anterior (Flecha ←)' : 'Previous cut boundary (← Arrow)'} |
| 125 | attr:title | en | ${es ? 'Siguiente frontera de corte (Flecha →)' : 'Next cut boundary (→ Arrow)'} |
| 134 | html | sin determinar | &lt;&lt; -100 |
| 134 | attr:title | en | ${es ? 'Desplazar frontera -100 muestras' : 'Nudge boundary -100 samples'} |
| 135 | html | sin determinar | &lt; -10 |
| 135 | attr:title | en | ${es ? 'Desplazar frontera -10 muestras (Alt+Shift+←)' : 'Nudge boundary -10 samples (Alt+Shift+←)'} |
| 136 | attr:title | mixto | ${es ? 'Desplazar frontera -1 muestra (Shift+←)' : 'Nudge boundary -1 sample (Shift+←)'} |
| 137 | html | en | Snap 0-X |
| 137, 299 | attr:title | sin determinar | ${escHtml(MUSICIAN_TERMS.zcSnap)} |
| 138 | attr:title | mixto | ${es ? 'Desplazar frontera +1 muestra (Shift+→)' : 'Nudge boundary +1 sample (Shift+→)'} |
| 139 | html | sin determinar | +10 &gt; |
| 139 | attr:title | en | ${es ? 'Desplazar frontera +10 muestras (Alt+Shift+→)' : 'Nudge boundary +10 samples (Alt+Shift+→)'} |
| 140 | html | sin determinar | +100 &gt;&gt; |
| 140 | attr:title | en | ${es ? 'Desplazar frontera +100 muestras' : 'Nudge boundary +100 samples'} |
| 141 | attr:title | mixto | ${es ? 'Reproducir o detener todo el WAV completo de principio a fin' : 'Play or stop the entire WAV from start to end'} |
| 144 | attr:title | mixto | ${es ? 'Reproducir solo la rebanada seleccionada (Espacio / Enter)' : 'Play only the selected slice (Space / Enter)'} |
| 147 | attr:title | mixto | ${es ? 'Alternar silencio en el corte actual' : 'Toggle silence for current slice'} |
| 150 | attr:title | mixto | ${es ? 'Eliminar esta frontera de corte (Supr / Backspace)' : 'Delete this cut boundary (Del / Backspace)'} |
| 162 | attr:aria-label | en | ${es ? 'Lupa de punto de corte (±256 muestras)' : 'Cut-point magnifier (±256 samples)'} |
| 163 | attr:title | mixto | ${es ? 'Arrastra o usa Shift+←/→ (±1 smp) y Alt+Shift+←/→ (±10 smp) para ajustar el corte al paso por cero' : 'Drag or use Shift+←/→ (±1 smp) and Alt+Shift+←/→ (±10 smp) to micro-adjust cut to zero-crossing'} |
| 177 | attr:title | mixto | ${es ? 'Cortar y mapear notas aisladas de un instrumento cromático o golpes sueltos de una caja de ritmos grabados nota a nota' : 'Slice and map isolated notes of a chromatic instrument or single hits from a drum machine recorded note by note'} |
| 191 | attr:title | mixto | ${es ? 'BPM estimado automáticamente por intervalos entre ataques (IOI) y duración de compases' : 'Automatically estimated BPM from inter-onset intervals (IOI) and bar duration'} |
| 200 | attr:title | mixto | ${es ? 'Número de compases (4/4) del bucle o melodía' : 'Number of bars (4/4) in the loop or melody'} |
| 207 | attr:title | mixto | ${es ? 'Ajusta el BPM de destino conservando intactos los primeros 25 ms de cada ataque' : 'Adjust target BPM while keeping the first 25 ms of each transient attack intact'} |
| 214 | attr:title | mixto | ${es ? 'Escuchar el bucle o melodía re-ensamblado elásticamente a Target BPM sin perder pegada de ataque' : 'Audition the loop or melody elastically reassembled at Target BPM without losing transient punch'} |
| 228 | attr:title | mixto | ${es ? 'Clasificar en notas General MIDI Drum Map' : 'Classify into General MIDI Drum Map notes'} |
| 234 | attr:title | mixto | ${es ? 'Detectar tono F0 y mapear a zonas de teclado equidistantes contiguas' : 'Detect F0 pitch and map to contiguous equidistant key zones'} |
| 237 | attr:title | mixto | ${es ? 'Cortar por división de rejilla musical de tempo' : 'Chop by musical grid tempo division'} |
| 253 | attr:title | mixto | ${es ? 'Descartar cortes manuales y volver a detección automática completa' : 'Discard manual cuts and reset to full auto detection'} |
| 265, 274 | html | técnico/sin marcas | OFF |
| 268 | attr:title | mixto | ${es ? 'Activa Detectar Silencios abajo para ajustar el umbral' : 'Enable Detect Silences below to adjust threshold'} |
| 276 | attr:title | es | ${es ? 'Activa Detectar Silencios abajo para ajustar la duración mínima' : 'Enable Detect Silences below to adjust minimum duration'} |
| 276 | attr:title | mixto | ${es ? 'Duración silenciosa mínima para marcar un corte como silencio' : 'Minimum quiet duration to flag a slice as silence'} |
| 284 | attr:title | mixto | ${es ? 'Duración mínima de rebanada en milisegundos' : 'Minimum slice duration in milliseconds'} |
| 290 | html | en | PRE-ROLL (MS) |
| 292 | attr:title | mixto | ${es ? 'Margen de seguridad previo al ataque en milisegundos' : 'Pre-roll safety margin in milliseconds'} |
| 302 | attr:title | mixto | ${es ? 'Solapamientos solo disponibles en Modo Extended (en Modo Classic el teclado 0..127 es contiguo y disjunto)' : 'Overlaps only available in Extended Mode (in Classic Mode the 0..127 keyboard is contiguous and disjoint)'} |
| 302 | attr:title | en | ${es ? 'Permitir zonas solapadas en tecla y velocidad' : 'Allow overlapping key & velocity zones'} |
| 303 | html | en | EXTENDED |
| 305 | attr:title | mixto | ${es ? 'Marcar automáticamente cortes silenciosos (excluidos al inyectar en la sesión)' : 'Auto-flag quiet slices as silence (excluded when injecting into session)'} |
| 314 | attr:title | mixto | ${es ? 'Limpiar audio con puerta espectral DSP usando perfil de ruido capturado o automático' : 'Clean audio with DSP Spectral Gate using captured or auto noise profile'} |
| 317 | attr:title | sin determinar | ${escHtml(demucsDecl.buttonTooltip)} |
| 320 | attr:title | sin determinar | ${escHtml(whisperDecl.buttonTooltip)} |
| 323 | attr:title | sin determinar | ${escHtml(bweDecl.buttonTooltip)} |
| 345 | html | técnico/sin marcas | #ID |
| 376 | attr:title | mixto | ${es ? 'Cambia al Modo 2 (Bucle Rítmico / Melodía REX) para exportar o arrastrar la partitura MIDI (.mid) al DAW' : 'Switch to Mode 2 (Rhythmic Loop / REX Melody) to export or drag MIDI score (.mid) to DAW'} |
| 376 | attr:title | mixto | ${es ? 'Arrastrar patrón MIDI directamente a una pista del DAW o hacer clic para descargar archivo .mid (a Target BPM)' : 'Drag MIDI Pattern directly to DAW track or click to download .mid file (at Target BPM)'} |
### `src/ui/chopper/chopperRx2BufferOps.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 45 | toast | en | Decompressing REX2 audio via Companion Bridge... |
### `src/ui/chopper/chopperRx2PairingOps.ts` (17 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 21 | html | en | REX2 Audio Pairing Assistant |
| 23 | attr:aria-label | en | Close |
| 28 | html | técnico/sin marcas | Proprietary DWOP Audio Compression Detected |
| 29 | html | en | File |
| 30 | html | técnico/sin marcas | contains |
| 35 | html | en | Option 1: Pair with Equivalent WAV / AIFF (Recommended) |
| 46 | html | en | Option 2: Native Companion Bridge Decompression |
| 47 | html | en | Start the local Python Companion Bridge ( |
| 48 | html | en | python bridge/server.py |
| 56 | html | en | Option 3: Inspect Slices with Synthetic Impulse Preview |
| 57 | html | en | Generate synthetic transient impulses at slice boundaries to inspect, edit, or export slice points without audio. |
| 60 | html | en | Open Slices in Synthetic Mode |
| 68 | html | en | Cancel |
| 106 | toast | en | Paired "${rx2Filename}" slices with audio "${companionFile.name}"! |
| 108 | toast | en | Failed to load companion audio: ${err instanceof Error ? err.message : String(err)} |
| 122 | toast | en | No REX2 buffer stored to retry. Please reload the file. |
| 140 | toast | en | Loaded ${sliceFrames.length} REX2 slice markers with synthetic impulse waveform. |
### `src/ui/chopper/eventsOps.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 89 | html | técnico/sin marcas | Math.abs(b - sl.startFrame) |
| 132 | toast | en | Removed slice marker. |
### `src/ui/chopper/modal/boundaryOps.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 45, 63 | html | técnico/sin marcas | Math.abs(s.startFrame - cutFrame) |
### `src/ui/chopper/modal/sliceOps.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 84 | html | en | !(Math.abs(r.start - sl.startFrame) |
### `src/ui/chopper/renderOps.ts` (4 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 54 | attr:title | en | ${es ? 'Escuchar rebanada (one-shot)' : 'Audition slice one-shot'} |
| 60 | attr:title | en | ${es ? 'Eliminar marcador de corte' : 'Remove slice marker'} |
| 83 | attr:title | en | ${es ? 'Frontera de corte anterior' : 'Previous slice boundary'} |
| 86 | attr:title | en | ${es ? 'Siguiente frontera de corte' : 'Next slice boundary'} |
### `src/ui/chopper/session/confirmModal.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 48 | attr:aria-label | mixto | ${es ? 'Cerrar' : 'Close'} |
### `src/ui/chopper/session/injectLoop.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 16 | toast | en | No valid slices to conform into a loop. |
| 85 | toast | mixto | Inyectado Loop Continuo conformado a ${targetBpm} BPM (${barCount} compases) + Tempo-Sync activo para Resinator v2. |
| 103 | toast | mixto | Inyectado Loop Continuo conformado a ${targetBpm} BPM en sesión Classic. |
### `src/ui/chopper/session/injectSlices.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 16 | toast | en | No valid slices to inject into session. |
| 79 | toast | en | Successfully mapped ${regions.length} audio slices to 2D Sampler Regions! |
| 95 | toast | en | Successfully mapped ${zones.length} audio slices to Classic Keyboard Zones! |
### `src/ui/chopper/session/reconcile.ts` (5 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 13 | toast | mixto | ${actionLabel} (cortes automáticos recalculados sobre el audio limpio). |
| 22 | toast | mixto | ${actionLabel} (cortes recalculados automáticamente). |
| 29 | toast | en | ${actionLabel} (cortes manuales preservados). |
| 47 | toast | mixto | ${actionLabel} (cortes recalculados sobre el audio limpio). |
| 51 | toast | en | ${actionLabel} (cortes manuales conservados). |
### `src/ui/chopper/session/stemModal.ts` (12 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 15 | toast | en | Please load an audio file first before separating stems. |
| 26 | html | sin determinar | Demucs AI Stem Separation |
| 28 | attr:aria-label | en | Close |
| 31 | html | en | Isolate vocal lines or instrument stems using Demucs neural stem separation (or high-fidelity Mid/Side DSP fallback) before slicing. |
| 35 | html | sin determinar | Stems to Separate: |
| 39 | html | técnico/sin marcas | Vocals (Acapella) |
| 43 | html | técnico/sin marcas | Drums (Percussion) |
| 47 | html | técnico/sin marcas | Bass (Low-End) |
| 51 | html | técnico/sin marcas | Instrumental (Other) |
| 56 | html | técnico/sin marcas | Separated Audio Stems: |
| 60 | html | en | Running Demucs stem separation via Companion Bridge... |
| 65 | html | en | Close |
### `src/ui/chopper/session/stemRun.ts` (7 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 25 | toast | en | Select at least one stem to separate. |
| 43 | html | en | No stems were returned. |
| 52 | textContent | en | ${name} (${(buf.byteLength / 1024).toFixed(1)} KB) |
| 60 | textContent | en | Load into Slicer |
| 72 | toast | en | Loaded "${name}" stem into Audio Chopper! |
| 75 | toast | en | Failed to load stem: ${errStr} |
| 120 | toast | sin determinar | Stem separation error: ${msg} |
### `src/ui/chopper/session/whisperAlign.ts` (5 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 12 | toast | en | Please load or drop an audio file before aligning vocal phonemes. |
| 34 | toast | mixto | Aplicada ${decl.fallbackEngine} (confirmado por el usuario). |
| 41 | toast | en | Analyzing vocal phonemes with Whisper-tiny... |
| 73 | toast | en | Aligned ${res.words.length} vocal segments via Whisper-tiny (${((res.durationSec ?? 0) * 1000).toFixed(0)}ms total)! |
| 79 | toast | sin determinar | Whisper alignment error: ${msg} |
### `src/ui/cover/actions.ts` (6 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 63 | toast | en | Artwork generated successfully in ${(result.generationTimeMs / 1000).toFixed(2)}s |
| 66 | toast | en | Artwork generation error: ${host.generationError} |
| 88 | toast | mixto | Prompt enriquecido con la plantilla descriptiva acústica local. |
| 104 | toast | en | Prompt enriched with ${String(activeProvider).toUpperCase()} acoustic descriptors. |
| 106 | toast | en | Failed to enrich prompt: ${String(err)} |
| 121 | toast | en | Downloaded "${slug}_cover_512x512.webp" |
### `src/ui/cover/bindEvents.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 68 | toast | en | Model cover artwork updated (512×512 WebP attached). |
### `src/ui/cover/providerKeyStatus.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 96 | prop:message | en | Direct mathematical canvas rendering. 100% offline, zero latency, zero cost. |
| 112 | prop:message | en | Companion Bridge offline (:7860). Generating will ask confirmation before using the Procedural fallback. |
### `src/ui/cover/renderControls.ts` (4 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 31 | html | en | Set: |
| 33 | html | técnico/sin marcas | 512×512 WebP |
| 64 | attr:title | sin determinar | ${escAttr(llmPromptDecl.buttonTooltip)} |
| 95 | attr:title | en | ${escAttr(provider.name)}: ${escAttr(provider.description)} |
### `src/ui/cover/renderShell.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 47 | attr:title | sin determinar | ${escAttr(generateDecl.buttonTooltip)} |
### `src/ui/ExportDestinationModal.ts` (5 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 155 | html | técnico/sin marcas | con |
| 155 | html | en | mode with |
| 156 | html | es | o guárdalo en |
| 156, 156 | html | técnico/sin marcas | AxionikDB |
| 156 | html | en | or save it to |
### `src/ui/import/universal/dropZoneView.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 29 | html | mixto | Carpetas completas (.model / librerías / audio) |
| 29 | html | sin determinar | y archivos' : 'Supported formats: |
| 29 | html | en | Full folders (.model / libraries / audio) |
### `src/ui/import/universal/proceed.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 27 | toast | en | Successfully imported ${preset.formatLabel}: "${preset.presetName}" (${adapted.classicZones.length} zones). |
### `src/ui/KeyboardStrip.ts` (8 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 124 | html | sin determinar | OCT − |
| 124 | attr:title | sin determinar | ${tApp('keyboardStrip.octDownTitle')} |
| 126 | html | técnico/sin marcas | OCT + |
| 126 | attr:title | sin determinar | ${tApp('keyboardStrip.octUpTitle')} |
| 182 | textContent | sin determinar | ${midiToNoteName(startNote)} (${startNote}) — ${midiToNoteName(startNote + keyCount - 1)} (${startNote + keyCount - 1}) |
| 186 | textContent | sin determinar | OCT ${this.baseOctave} |
| 207 | html | técnico/sin marcas | sp.lowKey |
| 253 | textContent | técnico/sin marcas | R: ${midiToNoteName(midi)} |
### `src/ui/loopEditor/bindCanvasEvents.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 118 | textContent | sin determinar | ${host.zoomFactor.toFixed(1)}x |
### `src/ui/loopEditor/bindControlEvents.ts` (5 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 48 | textContent | sin determinar | ${host.zoomFactor.toFixed(1)}x |
| 82, 89 | textContent | sin determinar | ${(v / d.sampleRate).toFixed(3)}s |
| 100 | textContent | técnico/sin marcas | ${v} ms |
| 132 | toast | en | Auto-Loop identified optimal loop bounds via ${host.selectedAlgo} |
| 164 | toast | en | Applied loop points (${d.loopStart} .. ${d.loopEnd}) to zone. |
### `src/ui/loopEditor/fileAndDemoOps.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 42 | toast | en | Loaded "${file.name}" into AutoLoop Editor (${(totalFrames / sr).toFixed(2)}s) |
| 45 | toast | en | Failed to load audio: ${msg} |
| 87 | toast | en | Loaded 3-second harmonic sustained test tone into AutoLoop Editor. |
### `src/ui/loopEditor/templateControlsHtml.ts` (6 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 14 | html | técnico/sin marcas | ONE-SHOT |
| 16 | attr:title | mixto | ${es ? 'Selecciona un modo de bucle activo para editar puntos de bucle' : 'Select an active Loop Mode to edit loop points'} |
| 62 | attr:title | mixto | ${es ? 'Selecciona un modo de bucle activo para editar el crossfade' : 'Select an active Loop Mode to edit crossfade'} |
| 69 | attr:title | sin determinar | ${escHtml(MUSICIAN_TERMS.zcSnap)} |
| 81 | attr:title | mixto | ${es ? 'Buscar automáticamente puntos de bucle óptimos sin clics' : 'Automatically find optimal click-free loop points'} |
| 89 | attr:title | mixto | ${es ? 'Escuchar muestra en bucle continuo' : 'Audition sample in continuous hardware loop'} |
### `src/ui/loopEditor/templateHtml.ts` (14 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 43 | html | en | ZOOM: |
| 44 | attr:title | en | ${es ? 'Alejar forma de onda' : 'Zoom Out Waveform'} |
| 46 | attr:title | en | ${es ? 'Acercar forma de onda' : 'Zoom In Waveform'} |
| 47 | attr:title | sin determinar | ${es ? 'Encajar forma de onda completa' : 'Fit Entire Waveform'} |
| 50 | attr:title | mixto | ${es ? 'Puntuación de continuidad de empalme sin clics' : 'Click-free splice continuity score'} |
| 53 | attr:title | mixto | ${es ? 'Abrir otro archivo de audio' : 'Open another audio file'} |
| 65 | attr:aria-label | en | ${es ? 'Editor de forma de onda y puntos de bucle' : 'Waveform and loop points editor'} |
| 66 | attr:title | mixto | ${es ? 'Atajos de teclado: ←/→ mover L-START ±1 frame (Shift ±100) · Alt+←/→ mover L-END ±1 frame (Alt+Shift ±100) · Espacio reproducir/detener bucle · +/- zoom' : 'Keyboard shortcuts: ←/→ move L-START ±1 frame (Shift ±100) · Alt+←/→ move L-END ±1 frame (Alt+Shift ±100) · Space p… [+26 car.] |
| 71, 71 | html | en | L-START |
| 71 | html | sin determinar | (Verde) o |
| 71, 71 | html | técnico/sin marcas | L-END |
| 71 | html | sin determinar | (Cian)' : 'Drag |
| 71 | html | sin determinar | (Green) or |
| 97 | attr:aria-label | mixto | ${es ? 'Cerrar' : 'Close'} |
### `src/ui/LoopEditorModal.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 160 | textContent | sin determinar | ${(d.loopStart / d.sampleRate).toFixed(3)}s |
| 161 | textContent | sin determinar | ${(d.loopEnd / d.sampleRate).toFixed(3)}s |
### `src/ui/modelConfig/constants.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 50 | prop:label | en | GM Drum Map (Default Artwork) |
| 61 | prop:label | en | Default Acoustic Model (Default Artwork) |
| 64 | prop:label | en | Canonical Model (Default Artwork) |
### `src/ui/modelConfig/events/articulation.ts` (11 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 54 | textContent | sin determinar | ${val}% |
| 84, 104, 124, 134 | textContent | sin determinar | ${pct}% |
| 94 | textContent | sin determinar | +${sec.toFixed(1)} s |
| 114 | textContent | sin determinar | ${permil.toFixed(1)} ‰ |
| 169 | textContent | técnico/sin marcas | ${bpm} BPM |
| 180 | textContent | sin determinar | ${bars} compases (4/4) |
| 199 | toast | mixto | Preset aplicado: Fiel al Original (Escudo anti-intrusos y bloqueo de formantes activos) |
| 204 | toast | mixto | Preset aplicado: Quimera Morph (Interpolación entre distintos instrumentos activada) |
| 208 | toast | mixto | Preset aplicado: Pad -> Ataque Inmediato (Salto al pico espectral 100%) |
| 211 | toast | mixto | Preset aplicado: Cola Espectral Extendida (+5.0 s con caída física de agudos) |
| 220 | toast | mixto | Preset aplicado: Fantasma de Aire DDSP (85% residuo estocástico afinado) |
### `src/ui/modelConfig/events/artwork.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 56 | toast | en | Opening AI Cover Artwork Generator... |
### `src/ui/modelConfig/events/general.ts` (5 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 27 | textContent | en | ${val.length}/11 chars |
| 40 | textContent | en | ${val.length} chars (No limit) |
| 70 | textContent | sin determinar | #${ord} |
| 89 | toast | en | Created sub-library "${clean}" |
| 92 | toast | en | Error creating sub-library: ${msg} |
### `src/ui/modelConfig/events/metadata.ts` (4 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 81 | toast | en | Please specify a valid tag key. |
| 90 | toast | en | Please enter a value for the tag. |
| 97 | toast | sin determinar | Added tag "${finalKey}": "${val}" |
| 119 | toast | en | Triggered lossless reprocess from purest source for current Time Capsule. |
### `src/ui/modelConfig/tabArticulation.ts` (8 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 298 | html | sin determinar | ABDShared::NeuronResynatorV2 |
| 299 | html | sin determinar | Pseudo-Surround 4.0 &rarr; 2.0 |
| 311 | html | sin determinar | VEL: |
| 315 | html | técnico/sin marcas | HOST BPM: |
| 324 | html | en | Stop |
| 343 | html | técnico/sin marcas | 96.000 Hz |
| 347 | html | técnico/sin marcas | 24-bit PCM |
| 351 | html | técnico/sin marcas | Zero-Crossing &plusmn;128 smp |
### `src/ui/modelConfig/tabGeneral.ts` (12 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 142 | html | es | sin huecos ni solapes. Dos capas de velocidad fijas en el valor |
| 142 | html | mixto | (Low y High). Nombres de modelo estrictamente limitados a 11 caracteres para compatibilidad con la pantalla física.' : 'Contiguous keyboard |
| 142 | html | en | columns with no gaps or overlaps. Two velocity layers fixed at value |
| 166 | html | técnico/sin marcas | no se borran |
| 166 | html | es | : el compilador proyecta y compensa matemáticamente las ganancias relativas ( |
| 166, 166 | html | sin determinar | &Delta;G/20 |
| 166 | html | en | not deleted |
| 166 | html | en | : the compiler mathematically projects and compensates relative gains ( |
| 182 | html | en | Dual (.model + .sound) |
| 186, 198 | html | en | CLASSIC |
| 189, 201 | html | en | EXTENDED |
| 277 | attr:title | en | ${p.id}: ${escAttr(p.name)} [${escAttr(p.category)}] — ${escAttr(p.description)} |
### `src/ui/modelConfig/tabMetadata.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 137 | attr:placeholder | sin determinar | ${escAttr(activeTagPlaceholder(ctx.tags.selectedKey))} |
| 142 | html | sin determinar | &nbsp; |
### `src/ui/ModelConfigModal.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 154, 161, 168 | html | en | EXTENDED |
| 276 | toast | sin determinar | Motor Resynator v2 no disponible: ${err instanceof Error ? err.message : String(err)} |
### `src/ui/MultiAssetTriageModal.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 98 | attr:title | sin determinar | ${escAttr(folder)} |
### `src/ui/MultiInstrumentModal.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 177 | attr:title | sin determinar | ${escAttr(folder)} |
| 241 | html | en | Bank : Prog |
### `src/ui/musicianWizard/wizardCommitOps.ts` (4 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 336 | toast | mixto | Aplicada ${decl.fallbackEngine} (confirmado por el usuario). |
| 341 | toast | mixto | Ejecutando Reconstructor de agudos (BWE) vía Companion Bridge… |
| 356 | toast | mixto | Reconstructor de agudos (BWE) aplicado con éxito. |
| 358 | toast | sin determinar | Error en BWE: ${err instanceof Error ? err.message : String(err)} |
### `src/ui/musicianWizard/wizardEvents.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 287 | toast | mixto | Instrumento "${modal.expandedName}" volcado a la sesión activa. |
### `src/ui/musicianWizard/wizardStep1View.ts` (10 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 63 | html | es | Detener grabación |
| 63 | html | mixto | cuando termines.' : 'Recording live… play your instrument or microphone and click |
| 63 | html | en | Stop recording |
| 118 | html | técnico/sin marcas | Paso 2 (Limpiar) |
| 118 | html | técnico/sin marcas | Hartmann, |
| 118 | html | sin determinar | Paso 4 (Generar y exportar) |
| 118 | html | en | Step 2 (Clean) |
| 118 | html | en | Step 4 (Generate & Export) |
| 124 | html | en | ' : 'Drop your |
| 124 | html | técnico/sin marcas | or |
### `src/ui/musicianWizard/wizardStep3View.ts` (7 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 43 | html | es | con ajuste al cruce por cero ( |
| 43, 43 | html | en | zc-snap |
| 43 | html | en | with zero-crossing snap ( |
| 109 | html | sin determinar | -12 Oct |
| 110 | html | sin determinar | -1 Semi |
| 121 | html | sin determinar | +1 Semi |
| 122 | html | sin determinar | +12 Oct |
### `src/ui/MusicianWizardModal.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 142 | toast | es | Muestra "${slotAudio.sampleName}" cargada en el Paso 2 (Limpiar y mapear). |
| 155 | toast | mixto | Muestra "${fallback.sampleName ?? 'Zone_Sample.wav'}" cargada en el Paso 2 (Limpiar y mapear). |
| 161 | toast | es | Asigna antes un archivo de audio al slot para poder limpiarlo y mapearlo. |
### `src/ui/Navbar.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 64 | attr:title | técnico/sin marcas | MODELmaker |
| 73 | attr:title | mixto | ${es ? 'Ranura activa, nombre del modelo y longitud' : 'Active target model slot, hardware name, and character length'} |
| 84 | attr:title | mixto | ${es ? 'Modo DSP algorítmico (IA desactivada). Pulsa para configurar la asistencia IA.' : 'Algorithmic DSP mode (AI Off). Click to configure AI assistance.'} |
### `src/ui/navbar/coveragePopover.ts` (6 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 28 | attr:title | en | ${startKey}–${endKey}: ${currentType.toUpperCase()} (${count}) |
| 47 | html | técnico/sin marcas | C-1 (0) |
| 47 | html | técnico/sin marcas | C2 (36) |
| 47 | html | técnico/sin marcas | C4 (60) |
| 47 | html | técnico/sin marcas | C6 (84) |
| 47 | html | técnico/sin marcas | G9 (127) |
### `src/ui/navbar/docModal.ts` (84 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 32 | html | en | 1. Canonical Key Zone Table (MIDI 0 C-2 .. 127 G8) |
| 33 | html | en | Every Neuron model requires continuous coverage of all 128 MIDI keys ( |
| 33 | html | técnico/sin marcas | 0 C-2 |
| 33 | html | técnico/sin marcas | through |
| 33 | html | técnico/sin marcas | 127 G8 |
| 33 | html | en | Zone |
| 33 | html | en | Low Key |
| 33 | html | en | Root Key |
| 33 | html | en | High Key |
| 33 | html | técnico/sin marcas | Low Vel |
| 33 | html | técnico/sin marcas | High Vel |
| 33 | html | en | Detune |
| 33 | html | técnico/sin marcas | Volume |
| 33 | html | sin determinar | -32dB..+12dB |
| 33 | html | técnico/sin marcas | Pan |
| 34 | html | en | 2. Importing Audio Samples &amp; Banks |
| 36 | html | en | Universal Smart Import (Ctrl+I) |
| 36 | html | en | : Single entry point for all import formats. Drop or browse |
| 37 | html | en | Advanced Import submenu |
| 37 | html | técnico/sin marcas | name_rrr_lll_v1.aif |
| 38 | html | en | Export Active Zone as Legacy AIFF |
| 38 | html | en | : Converts any loaded zone to |
| 38 | html | en | 44.1 kHz / 16-bit / Mono Big-Endian FORM/AIFF |
| 38 | html | en | with |
| 38 | html | técnico/sin marcas | INST |
| 38 | html | en | chunk for legacy hardware tools. |
| 40 | html | en | 3. Keyboard Shortcuts |
| 41 | html | técnico/sin marcas | Ctrl+O |
| 41 | html | en | Open Session &bull; |
| 41 | html | técnico/sin marcas | Ctrl+S |
| 41 | html | en | Save Session &bull; |
| 41 | html | técnico/sin marcas | Ctrl+I |
| 41 | html | en | Universal Smart Import &bull; |
| 41 | html | técnico/sin marcas | Ctrl+N |
| 41 | html | en | Import by Name &bull; |
| 41 | html | técnico/sin marcas | Ctrl+Z / Ctrl+Y |
| 41 | html | sin determinar | Undo / Redo &bull; |
| 41 | html | técnico/sin marcas | Insert |
| 41 | html | en | New Zone &bull; |
| 41 | html | en | Delete |
| 41 | html | en | Remove Zone &bull; |
| 41 | html | técnico/sin marcas | Ctrl+P |
| 41 | html | en | Process Model &bull; |
| 41 | html | técnico/sin marcas | Ctrl+T |
| 41 | html | en | Export Time Capsule (.zip) &bull; |
| 41 | html | técnico/sin marcas | Ctrl+Shift+X |
| 41 | html | en | Export by Destination &bull; |
| 41 | html | en | Space |
| 41 | html | en | Play/Stop Audition. |
| 46 | html | en | 1. Native Pipeline Reconstructed from NASAnalysis.dll (SHA-256 434e2ac9...) |
| 48 | html | en | Complexity 1..10 &rarr; Recursion Depth |
| 48 | html | técnico/sin marcas | modes ( |
| 48 | html | técnico/sin marcas | stick |
| 48 | html | en | and |
| 49 | html | sin determinar | 6152-Byte Additive Partial Block (FUN_10007e00) |
| 49 | html | sin determinar | uint16 freq[1024] |
| 49 | html | técnico/sin marcas | in |
| 49 | html | técnico/sin marcas | 0.5 Hz |
| 49 | html | técnico/sin marcas | units, |
| 49 | html | sin determinar | uint16 amp[1024] |
| 49 | html | sin determinar | uint16 bin[1024] |
| 50 | html | en | 20 Parameter Set Axis Tables (0..9) |
| 50 | html | sin determinar | : Exact 12x8-byte ASCII morph axes in |
| 50 | html | técnico/sin marcas | mnAN |
| 50 | html | en | (104 B) and 6 float pairs in |
| 50 | html | técnico/sin marcas | fdAN |
| 50 | html | sin determinar | (56 B) for both |
| 50 | html | técnico/sin marcas | csAN |
| 50 | html | técnico/sin marcas | psAN |
| 52 | html | técnico/sin marcas | 2. Dual-Target Architecture |
| 54 | html | en | Legacy Hardware ( |
| 54 | html | sin determinar | : Generates |
| 54 | html | en | &lt;NNN&gt;.model/ |
| 54 | html | técnico/sin marcas | MName |
| 54 | html | técnico/sin marcas | map.script |
| 54 | html | sin determinar | %06d.scape |
| 54 | html | sin determinar | %06d.sphere |
| 54 | html | técnico/sin marcas | &lt;NNN&gt;.sound/ |
| 55 | html | en | Extended Spectral ( |
| 55 | html | sin determinar | : Preserves unquantized |
| 55 | html | técnico/sin marcas | Float32 |
| 55 | html | en | frequencies in Hz, multi-layer harmonic/interlaced clustering, and stereo metadata. |
| 68 | attr:aria-label | en | Close |
| 73 | html | en | Close |
### `src/ui/navbar/hudRenderer.ts` (9 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 18 | attr:title | sin determinar | ${es ? 'Nada que deshacer (Ctrl+Z)' : 'Nothing to Undo (Ctrl+Z)'} |
| 19 | attr:title | sin determinar | ${es ? 'Nada que rehacer (Ctrl+Y)' : 'Nothing to Redo (Ctrl+Y)'} |
| 23 | attr:title | en | ${es ? 'Asistente Copilot (F1)' : 'Copilot Assistant (F1)'} |
| 25 | attr:title | sin determinar | ${es ? 'Apariencia, Idioma y Logs' : 'Appearance, Language &amp; Logs'} |
| 27 | attr:title | sin determinar | ${langButtonTitle} |
| 27 | attr:aria-label | sin determinar | ${langButtonTitle} |
| 28 | attr:title | sin determinar | ${modeTitle} |
| 29 | attr:title | en | ${es ? 'Siguiente skin de sintetizador' : 'Next synthesizer skin'} |
| 30 | attr:title | mixto | ${es ? 'Registro de Validación (Ctrl+L)' : 'Validation Log Drawer (Ctrl+L)'} |
### `src/ui/navbar/menusBuilder.ts` (9 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 98 | prop:label | en | Dual (.model + .nmmodel) |
| 121 | prop:label | en | Hartmann Neuron (2002) |
| 122 | prop:label | sin determinar | Access Virus Snow (2008) |
| 123 | prop:label | técnico/sin marcas | AudioLab Precision |
| 124 | prop:label | técnico/sin marcas | Korg MS2000 |
| 125 | prop:label | técnico/sin marcas | Hartmann Advanced |
| 126 | prop:label | técnico/sin marcas | Casio CZ-101 |
| 143 | prop:label | es | Español (ES) |
| 144 | prop:label | técnico/sin marcas | English (EN) |
### `src/ui/process/expandedHeader.ts` (6 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 21 | attr:title | sin determinar | ${escAttr(tApp('processPanel.btnWizardTitle'))} |
| 29 | attr:title | sin determinar | ${escAttr(tApp('processPanel.btnExportTitle'))} |
| 37 | attr:title | sin determinar | ${escAttr(tApp('processPanel.btnConfigureTitle'))} |
| 45 | attr:title | sin determinar | ${escAttr(tApp('processPanel.btnCollapseTitle'))} |
| 46 | attr:aria-label | sin determinar | ${escAttr(tApp('processPanel.btnCollapseTitle'))} |
| 61 | attr:title | en | ${escAttr(status.tooltip)} |
### `src/ui/process/hudIdentityEngine.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 12 | attr:title | sin determinar | ${escAttr(tApp('processPanel.railIdentityTitle'))} |
| 30 | attr:title | sin determinar | ${escAttr(tApp('processPanel.railEngineTitle'))} |
### `src/ui/process/hudMetaArtwork.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 54 | html | técnico/sin marcas | 512×512 WebP |
| 54 | attr:alt | en | Model Cover |
| 63 | attr:title | sin determinar | ${escAttr(view.aiStatus.tooltip)} |
### `src/ui/process/railView.ts` (10 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 16 | attr:title | sin determinar | ${escAttr(tApp('processPanel.railExpandTitle'))} |
| 17 | attr:aria-label | sin determinar | ${escAttr(tApp('processPanel.railExpandTitle'))} |
| 28 | attr:title | en | ${escAttr(status.tooltip)} |
| 29 | attr:aria-label | en | ${escAttr(status.tooltip)} |
| 61 | attr:title | en | ${escAttr(tApp('processPanel.railEngineTitle'))} — L${state.currentConfig.complexity} (${view.recDepth}) |
| 71 | attr:title | en | Parameter Set #${state.currentConfig.parameterSet}: ${escAttr(view.activeSet.name)} |
| 81 | attr:title | sin determinar | ${escAttr(tApp('processPanel.railMetadataTitle'))} (${view.tagCount} tags) |
| 91 | attr:title | sin determinar | ${escAttr(tApp('processPanel.railArtworkTitle'))} |
| 93 | attr:alt | en | Cover |
| 101 | attr:title | sin determinar | ${escAttr(view.aiStatus.tooltip)} |
### `src/ui/ProcessModal.ts` (5 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 68 | html | técnico/sin marcas | 0.0s |
| 144 | textContent | sin determinar | ${p.percent}% |
| 145 | textContent | sin determinar | ${p.currentZone} / ${p.totalZones} |
| 146 | textContent | sin determinar | ${(p.elapsedMs / 1000).toFixed(1)}s |
| 152 | textContent | sin determinar | [${(p.elapsedMs / 1000).toFixed(1)}s] ${p.message} |
### `src/ui/rawSamplerExport/exportRun.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 50 | toast | es | Exportado ${exportedFiles[0]} (${kbSize} KB) correctamente. |
| 64 | toast | es | Error al exportar: ${msg} |
### `src/ui/rawSamplerExport/formats.ts` (37 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 12 | prop:label | en | SoundFont 2 (.sf2) |
| 13 | prop:label | en | SFZ Format (.sfz) |
| 14 | prop:label | técnico/sin marcas | Decent Sampler (.dspreset) |
| 15 | prop:label | técnico/sin marcas | Kontakt (.nki XML) |
| 16 | prop:label | sin determinar | Akai MPC Program (.xpm) |
| 17 | prop:label | sin determinar | Akai MPC Expansion (.xpn) |
| 18 | prop:label | técnico/sin marcas | Akai S5000/S6000/Z4/Z8 (.akp) |
| 19 | prop:label | técnico/sin marcas | Ableton Sampler (.adv) |
| 20 | prop:label | sin determinar | Apple Logic EXS24 (.exs) |
| 21 | prop:label | técnico/sin marcas | Steinberg HALion (.vstpreset) |
| 22 | prop:label | en | Bitwig Studio (.multisample) |
| 23 | prop:label | técnico/sin marcas | TAL-Sampler (.talsmpl) |
| 24 | prop:label | técnico/sin marcas | CWITEC TX16Wx (.txprog) |
| 25 | prop:label | en | FL Studio DirectWave (.dwp) |
| 26 | prop:label | técnico/sin marcas | Reason NN-XT (.sxt) |
| 27 | prop:label | en | Renoise Instrument (.xrni) |
| 28 | prop:label | técnico/sin marcas | discoDSP Bliss (.zbp) |
| 29 | prop:label | técnico/sin marcas | Audiomodern Soundbox (.sbpack) |
| 30 | prop:label | técnico/sin marcas | Spectrasonics Omnisphere (.zmap) |
| 31 | prop:label | técnico/sin marcas | NI Maschine (.mxsnd.zip) |
| 32 | prop:label | técnico/sin marcas | Korg Trinity/Triton (.KMP) |
| 33 | prop:label | técnico/sin marcas | Korg Wavestate/Modwave (.korgmultisample) |
| 34 | prop:label | técnico/sin marcas | Roland ZEN-Core (.svz.zip) |
| 35 | prop:label | técnico/sin marcas | Waldorf Quantum/Iridium (.qpat) |
| 36 | prop:label | sin determinar | Sequential Prophet X (.grp.zip) |
| 37 | prop:label | en | Groove Synthesis 3rd Wave (.3wv) |
| 38 | prop:label | técnico/sin marcas | 1010music Blackbox/Tangerine (.xml) |
| 39 | prop:label | técnico/sin marcas | Synthstrom Deluge (.XML) |
| 40 | prop:label | técnico/sin marcas | Polyend Tracker (.pti) |
| 41 | prop:label | en | Teenage Engineering OP-XY (.preset) |
| 42 | prop:label | técnico/sin marcas | Elektron Tonverk (.tvpst) |
| 43 | prop:label | en | Isla Instruments S2400 (.kit) |
| 44 | prop:label | sin determinar | Expert Sleepers Disting EX (.dexpreset) |
| 45 | prop:label | sin determinar | MMA Downloadable Sounds (.dls) |
| 46 | prop:label | sin determinar | ABD Structured Rompler (.abdbank) |
| 47 | prop:label | en | ABDSynths Universal Capsule (.abdsmpl.zip) |
| 48 | prop:label | en | Linear Sample Chain (.wav) |
### `src/ui/rawSamplerExport/shellSettings.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 69 | html | técnico/sin marcas | 44.100 Hz (CD Audio Standard) |
| 70 | html | en | 48.000 Hz (Broadcast / Pro Studio) |
| 71 | html | en | 96.000 Hz (Master Wave High-Res) |
### `src/ui/recorder/captureOps.ts` (5 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 17 | html | en | Default input |
| 37 | html | en | No WebMIDI Out port detected |
| 47 | html | en | No WebMIDI In port detected |
| 75 | toast | en | Microphone unavailable: ${err instanceof Error ? err.message : String(err)} |
| 169 | toast | en | Take discarded. |
### `src/ui/recorder/deck/bindDeckCoreEvents.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 52 | toast | en | Applied RTL ${rec.latencyMs.toFixed(1)} ms (${rec.latencySamples} smp) and pilot recommendations. |
### `src/ui/recorder/deck/bindDeckDrumAndPostEvents.ts` (5 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 34 | toast | en | Could not parse any valid MIDI drum hits from "${file.name}". |
| 38 | toast | en | Loaded drum map "${parsed.kitName}" (${parsed.hits.length} hits). |
| 60 | toast | en | No valid note/name pairs found in text. |
| 65 | toast | en | Extracted ${parsed.hits.length} drum hits from manual text. |
| 123 | toast | en | Re-sliced "${st.name}" with offset ${ctx.state.autoSamplerConfig.extraLatencyOffsetMs} ms: ${out.slicerResult.slices.length} slices ready. |
### `src/ui/recorder/deck/deckTemplateMidiAndRangeHtml.ts` (6 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 79 | attr:title | mixto | ${es ? 'Desde C6 solo cabe 1 octava dentro del rango MIDI 0..127' : 'From C6 only 1 octave fits within MIDI range 0..127'} |
| 116 | attr:title | en | ${es ? 'Importar mapa de golpes .txt, .json o .yaml' : 'Import .txt, .json, or .yaml drum hit-name map'} |
| 120 | attr:title | mixto | ${es ? 'Pegar tabla desde manual PDF para extraer notas y nombres' : 'Paste table from PDF manual to extract notes and names'} |
| 123 | attr:title | mixto | ${es ? 'Ver especificación y descargar plantillas' : 'View specification and download templates'} |
| 143 | attr:title | en | ${es ? 'Canal MIDI (1..16)' : 'MIDI Channel (1..16)'} |
| 187 | attr:title | mixto | ${es ? 'Tiempo máximo de cola release / Duración fija (ms)' : 'Max release timeout / Fixed release duration (ms)'} |
### `src/ui/recorder/deck/deckTemplatePanelsAndFooterHtml.ts` (6 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 40 | attr:placeholder | en | 36 = Kick Drum&#10;38 = Snare Acoustic&#10;42 = Closed Hat&#10;46 = Open Hat |
| 56 | attr:title | mixto | ${es ? 'Continuar grabando solo las celdas pendientes o fallidas desde donde se paró' : 'Continue recording only pending or failed cells from where it stopped'} |
| 63 | html | en | OFFSET (ms): |
| 74 | attr:aria-label | en | AutoSampler Notes x Velocities Grid |
| 83 | attr:title | mixto | ${es ? 'Limpiar DC offset y restar Huella de Ruido pre-roll en la toma continua ANTES de cortar' : 'Clean DC offset and subtract pre-roll Noise Print on the continuous take BEFORE slicing'} |
| 89 | html | técnico/sin marcas | AutoLoop (NoteOn..NoteOff) |
### `src/ui/recorder/deck/deckTemplateVelocityHtml.ts` (5 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 37 | html | sin determinar | &times; |
| 54 | attr:title | en | ${es ? 'Corregir rango 1..127, eliminar duplicados y ordenar de menor a mayor' : 'Fix 1..127 range, remove duplicates, and sort ascending'} |
| 101 | attr:title | mixto | ${es ? 'Clásica Neuron fija siempre 2 capas (60 / 120)' : 'Classic Neuron always fixes 2 layers (60 / 120)'} |
| 103 | attr:title | mixto | ${es ? 'En Tabla Manual las capas se añaden o quitan con los botones de cada capa a la derecha' : 'In Manual Table layers are added or removed with the layer buttons on the right'} |
| 104 | attr:title | mixto | ${es ? 'Número de capas de velocidad (1..8)' : 'Number of velocity layers (1..8)'} |
### `src/ui/recorder/deck/gridModelAndHtml.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 138 | attr:aria-label | en | ${escHtml(titleLabel)} v${ev.velocity} (${ev.status}) |
| 139 | attr:title | sin determinar | ${cellTitle} |
| 166 | attr:aria-label | mixto | ${es ? 'Matriz de Notas por Velocidades' : 'Notes by Velocities Matrix'} |
### `src/ui/recorder/deckOps.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 69 | html | en | Play notes on your MIDI keyboard or configure sweep parameters above. |
### `src/ui/recorder/render/footerActions.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 19 | attr:title | mixto | ${es ? 'Descargar toma seleccionada como WAV de 16 bits' : 'Download selected take as 16-bit WAV'} |
| 22 | attr:title | en | ${es ? 'Abrir toma seleccionada en Audio Chopper y Auto-Slicer con puntos de corte MIDI' : 'Open selected take in Audio Chopper & Auto-Slicer with MIDI cut points'} |
| 31 | attr:title | mixto | ${es ? 'Inyectar toma seleccionada en la Zona Activa' : 'Inject selected take into Active Zone'} |
### `src/ui/recorder/render/inspector.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 13 | attr:title | mixto | ${es ? 'Ventana de zoom horizontal constante durante la grabación en vivo (nunca aplasta la onda)' : 'Constant horizontal zoom window during live recording (never squashes the wave)'} |
### `src/ui/recorder/render/inspectorEvents.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 25 | textContent | en | ${ctx.state.denoiseReductionDb} dB |
### `src/ui/recorder/render/inspectorHtml.ts` (21 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 46, 46 | html | en | Noise Print |
| 46 | html | en | (Violeta)' : 'Drag on waveform = Select |
| 47, 47, 53, 53 | html | técnico/sin marcas | NoteOn |
| 47 | html | sin determinar | ' : 'Green line = |
| 48, 48, 54, 54 | html | técnico/sin marcas | NoteOff |
| 48 | html | sin determinar | ' : 'Amber line = |
| 49 | html | técnico/sin marcas | TailEnd / Corte |
| 49 | html | sin determinar | ' : 'Cyan line = |
| 49 | html | en | TailEnd / Cut |
| 53 | html | sin determinar | ' : 'Green = |
| 54 | html | en | (Inicio Release)' : 'Amber = |
| 55, 55 | html | técnico/sin marcas | TailEnd |
| 55 | html | en | / Loop' : 'Cyan = |
| 68 | attr:title | sin determinar | ${escHtml(npSummary)} |
| 106 | attr:title | mixto | ${es ? 'Detectar y capturar automáticamente la huella de ruido del suelo estacionario al finalizar cada grabación' : 'Automatically detect and capture stationary noise floor print when each recording finishes'} |
| 111 | attr:title | mixto | ${es ? 'Detectar suelo de ruido automáticamente o capturar la zona seleccionada en la onda' : 'Auto-detect noise floor or capture selected region on waveform'} |
| 114 | attr:title | mixto | ${es ? 'Denoise Algorítmico: puerta espectral automática sobre el suelo estacionario + filtro DC + notch 50/60 Hz' : 'Algorithmic Denoise: auto spectral gate on stationary floor + DC filter + 50/60 Hz notch'} |
| 117 | attr:title | mixto | ${es ? 'Denoise basado en Huella de Ruido: sustracción espectral de 16 bandas usando la huella capturada + notch 50/60 Hz' : 'Noise Print Denoise: 16-band spectral subtraction using captured print + 50/60 Hz notch'} |
| 120 | attr:title | sin determinar | ${escHtml(recBweTooltip)} |
| 129 | attr:title | mixto | ${es ? 'Deshacer última edición en esta toma' : 'Undo last edit on this take'} |
| 132 | attr:title | mixto | ${es ? 'Escuchar región seleccionada (o toma completa)' : 'Audition selected region (or full take)'} |
### `src/ui/recorder/render/shellHtml.ts` (6 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 13 | html | técnico/sin marcas | IDLE |
| 15 | attr:aria-label | mixto | ${es ? 'Cerrar' : 'Close'} |
| 23 | attr:aria-label | mixto | ${es ? 'Modo operativo de grabación' : 'Recorder operating mode'} |
| 43 | attr:aria-label | es | ${es ? 'Dispositivo de entrada' : 'Input device'} |
| 44 | attr:title | mixto | ${es ? 'Actualizar dispositivos de entrada' : 'Refresh input devices'} |
| 48 | html | técnico/sin marcas | −∞ dBFS |
### `src/ui/recorder/render/takes.ts` (4 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 30 | attr:title | en | ${es ? 'Escuchar toma' : 'Audition take'} |
| 34 | attr:title | mixto | ${es ? 'Inyectar en Sesión' : 'Inject into Session'} |
| 37 | attr:title | técnico/sin marcas | ${es ? 'Descargar WAV' : 'Download WAV'} |
| 38 | attr:title | en | ${es ? 'Eliminar toma' : 'Delete take'} |
### `src/ui/recorder/render/transport.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 18 | attr:title | en | ${es ? 'Descartar toma actual' : 'Discard current take'} |
### `src/ui/recorder/sweepOps.ts` (5 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 27 | toast | en | Stop current recording before running Pilot Note Calibration. |
| 73 | toast | técnico/sin marcas | RTL ${diag.latencyMs.toFixed(1)} ms (${diag.latencySamples} smp) applied automatically. |
| 127 | prop:label | técnico/sin marcas | Off |
| 134 | toast | en | Live MIDI Capture active: play your MIDI keyboard and press Stop when finished. |
| 189 | toast | en | All scheduled cells are already recorded. |
### `src/ui/recorder/takes/takeAiDenoise.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 27 | toast | en | Select a noise region or capture a noise print first. |
| 47 | toast | es | Aplicando ${decl.fallbackEngine} (confirmado por el usuario)... |
| 55 | toast | en | Denoise error: ${err instanceof Error ? err.message : String(err)} |
### `src/ui/recorder/takes/takeDspDenoise.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 21 | toast | en | Select a noise region or capture a noise print first. |
### `src/ui/recorder/takes/takeFinish.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 104 | textContent | sin determinar | ${clsLabel} ${(enrichedTake.classificationConfidence * 100).toFixed(0)}% |
### `src/ui/recorder/takes/takeNormalize.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 46 | toast | en | Restored previous state of "${st.name}". |
### `src/ui/recorder/takes/takeTrim.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 33 | toast | en | No leading or trailing silence below threshold to trim. |
| 37 | toast | en | Entire take is below the silence threshold; adjust threshold dB. |
### `src/ui/settings/bridgeModels.ts` (13 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 174 | toast | sin determinar | Error initiating download: ${String(err)} |
| 200 | toast | en | Model uninstalled: ${res.freed_mb ?? 0} MB freed on disk |
| 203 | toast | en | Error uninstalling model: ${String(err)} |
| 228 | toast | en | Please enter a URL to check |
| 233 | textContent | técnico/sin marcas | Checking... |
| 239 | textContent | técnico/sin marcas | Contacting server... |
| 263 | toast | técnico/sin marcas | Error checking URL: ${String(err)} |
| 282 | toast | en | Model URL updated successfully |
| 284 | toast | técnico/sin marcas | Error updating URL: ${String(err)} |
| 298 | toast | en | URL reset to official repository mirror |
| 300 | toast | técnico/sin marcas | Error resetting URL: ${String(err)} |
| 343 | toast | en | Model "${model.name}" downloaded and ready on GPU |
| 346 | toast | en | Download failed for "${model.name}": ${prog.error ?? 'Network error'} |
### `src/ui/settings/modal/render.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 80 | toast | en | Settings saved and applied successfully |
### `src/ui/settings/modal/shellHtml.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 27 | attr:aria-label | mixto | ${es ? 'Ajustes Generales y Configuracion de Motor IA' : 'General Settings and AI Engine Configuration'} |
| 36 | attr:title | mixto | ${es ? 'Cerrar (Esc)' : 'Close (Esc)'} |
| 45 | html | técnico/sin marcas | General |
### `src/ui/settings/modal/taskDescriptorsCore.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 48 | prop:label | en | Bypass / Direct |
### `src/ui/settings/modal/taskDescriptorsExtra.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 53, 77, 106 | prop:label | en | Bypass |
### `src/ui/settings/tabBridge.ts` (10 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 46 | html | sin determinar | VRAM: |
| 94 | html | en | Bridge Token (X-Bridge-Token): |
| 109, 109 | html | en | X-Bridge-Token |
| 109, 109 | html | técnico/sin marcas | ABD_BRIDGE_TOKEN |
| 109 | html | en | header. The bridge only requires it if you set |
| 145, 157 | toast | en | Bridge endpoint saved. Reconnecting… |
| 147, 159 | toast | en | Invalid bridge URL: ${String(err)} |
| 167 | toast | en | Bridge token saved locally |
| 172 | toast | en | Bridge token cleared |
| 176 | toast | en | Checking Companion Bridge connection... |
### `src/ui/settings/tabCloud.ts` (24 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 94 | html | es | única y exclusivamente en tu navegador local (localStorage) |
| 95 | html | en | solely and exclusively in your local browser (localStorage) |
| 124 | html | técnico/sin marcas | Anthropic Claude |
| 125 | html | sin determinar | Sonnet &amp; Haiku |
| 126 | html | sin determinar | Formato sk-ant-… ≠ verificado |
| 133 | html | técnico/sin marcas | OpenRouter |
| 134 | html | en | Multi-Model |
| 141 | html | técnico/sin marcas | OpenAI / ChatGPT |
| 142 | html | sin determinar | GPT-4o &amp; DALL-E |
| 149 | html | técnico/sin marcas | Google Gemini |
| 150 | html | sin determinar | Flash &amp; Imagen 3 |
| 157 | html | técnico/sin marcas | Groq (LPU Speed) |
| 158 | html | en | LPU Real-time |
| 165 | html | técnico/sin marcas | DeepSeek |
| 166 | html | técnico/sin marcas | R1 Reasoning |
| 173 | html | técnico/sin marcas | Mistral AI |
| 174 | html | técnico/sin marcas | European AI |
| 181 | html | en | Replicate |
| 182 | html | técnico/sin marcas | AudioSR GPU |
| 183 | html | en | Solo dev-proxy (Vite local) |
| 183 | attr:title | en | Direct browser calls fail by CORS on Vercel. Use local dev-proxy /api/proxy/replicate (vite.config.ts). |
| 190 | html | en | Hugging Face |
| 191 | html | técnico/sin marcas | Serverless |
| 328 | toast | en | Keys cleared from local browser storage |
### `src/ui/settings/tabGeneral.ts` (17 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 44 | attr:title | sin determinar | ${escAttr(s.desc)} |
| 69 | attr:aria-label | técnico/sin marcas | Interface Language |
| 92, 92 | html | en | cover.webp |
| 99, 116, 133 | attr:title | en | ${es ? 'Requiere Companion Bridge activo (bridge/server.py)' : 'Requires active Companion Bridge (bridge/server.py)'} |
| 142, 142 | html | en | bridge/server.py |
| 199 | html | en | Models detected in AxionikDB: |
| 229 | html | en | Files found in NeuronDB ( |
| 254 | html | en | Files found in |
| 330 | toast | técnico/sin marcas | Carpeta AxionikDB seleccionada: ${picked} |
| 349 | toast | en | AxionikDB scanned: ${ctx.state.axionikScanResults.length} models found |
| 351 | toast | técnico/sin marcas | Error scanning AxionikDB: ${String(err)} |
| 371 | toast | sin determinar | Carpeta NeuronDB seleccionada: ${picked} |
| 390 | toast | en | NeuronDB scanned: ${ctx.state.neuronDbScanResults.total_files} files found |
| 392 | toast | sin determinar | Error scanning NeuronDB: ${String(err)} |
| 412 | toast | sin determinar | Carpeta de muestras seleccionada: ${picked} |
| 432 | toast | en | Scan complete: ${ctx.state.scanResults.total_files} files found |
| 434 | toast | sin determinar | Error scanning directory: ${String(err)} |
### `src/ui/settings/tabWeb.ts` (9 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 29 | html | sin determinar | ACTIVA «ASISTENCIA IA» |
| 30 | html | en | ENABLE "AI ASSISTANCE" |
| 42, 42 | html | sin determinar | &bull; |
| 55 | html | sin determinar | SINC 24b/96k + BWE |
| 122 | html | técnico/sin marcas | DSP CIRCULAR |
| 336 | html | en | BRIDGE OFFLINE |
| 378 | toast | en | Preset applied: 100% Deterministic Algorithmic DSP |
| 394 | toast | en | Preset applied: Optimal Hybrid (Sinc DSP + AI Outpainting/Denoise/Pitch) |
| 410 | toast | en | Preset applied: Maximum Quality AI-Assisted (8/8 stages) |
### `src/ui/settings/webPresets.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 25 | attr:title | mixto | ${es ? 'Algoritmos matemáticos deterministas puros (rápido y reproducible)' : 'Pure deterministic classic math algorithms (fast and reproducible)'} |
| 31 | attr:title | mixto | ${es ? 'Todas las etapas del pipeline asistidas por IA' : 'All processing stages AI-assisted'} |
| 34 | attr:title | mixto | ${es ? 'Configuración personalizada (combinación manual de etapas)' : 'Custom configuration (non-standard combination of stages)'} |
### `src/ui/SpectralView.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 170 | textContent | técnico/sin marcas | -96.0 dB |
| 175 | textContent | técnico/sin marcas | ${rmsDb.toFixed(1)} dB |
### `src/ui/spectralView/eventsAndHover.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 76 | textContent | en | Hover graph to inspect frequency, partial & layer |
### `src/ui/spectralView/templateHtml.ts` (8 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 44 | attr:title | sin determinar | ${escAttr(sampleName)} |
| 46 | attr:title | sin determinar | ${escAttr(summary.gridNotice)} |
| 51 | attr:title | sin determinar | ${escAttr(tApp('spectralView.qualityTitle'))} |
| 68 | attr:title | sin determinar | ${escAttr(tApp('spectralView.tabLogCurveTitle'))} |
| 110 | attr:title | en | Stop Playback [Space] |
| 126 | attr:title | es | Tocar el teclado MIDI con el nuevo motor Resinator v2 (ABDShared) |
| 132 | html | técnico/sin marcas | OUT |
| 136 | html | técnico/sin marcas | -96.0 dB |
### `src/ui/TelemetryDrawer.ts` (5 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 50 | attr:title | sin determinar | ${tApp('telemetryDrawer.btnCloseTitle')} |
| 125 | attr:title | sin determinar | ${tApp('telemetryDrawer.btnAutoRepairTitle')} |
| 152 | attr:title | sin determinar | ${escAttr(tApp('telemetryDrawer.minimapTitle'))} |
| 161 | attr:title | en | ${title} |
| 205 | textContent | en | [${time}] ${message} |
### `src/ui/zoneInspector/drawerChromeEventOps.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 201 | prop:label | en | DETUNE |
| 231 | prop:label | técnico/sin marcas | VOLUME |
| 261 | prop:label | técnico/sin marcas | PAN |
### `src/ui/zoneInspector/drawerRenderTemplate.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 286 | html | en | DETUNE (-99..+99) |
| 298 | html | técnico/sin marcas | PAN (-50..+50) |
### `src/ui/zoneInspector/drawerStateOps.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 26 | textContent | sin determinar | Vel ${activeRegion.lowVel}..${activeRegion.highVel} (${spanSteps}) |
### `src/ui/zoneInspector/tableEventOps.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 253 | confirmDialog | en | Remove zone #${ui.state.zoneIndex + 1} (${midiNoteToString(z.lowKey)} .. ${midiNoteToString(z.highKey)})? Adjacent zones will expand to maintain 0..127 coverage. |
### `src/ui/zoneInspector/tableRenderOps.ts` (33 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 65, 185 | attr:title | sin determinar | ${escAttr(tApp('zoneInspector.modeChromaticTitle'))} |
| 68, 188 | attr:title | sin determinar | ${escAttr(tApp('zoneInspector.modeDrumTitle'))} |
| 72, 192 | html | técnico/sin marcas | BPM: |
| 72, 192 | attr:title | sin determinar | ${escAttr(tApp('zoneInspector.bpmLabelTitle'))} |
| 73, 193 | attr:title | sin determinar | ${escAttr(tApp('zoneInspector.bpmDecTitle'))} |
| 73, 193 | attr:aria-label | sin determinar | ${escAttr(tApp('zoneInspector.bpmDecTitle'))} |
| 74, 194 | attr:title | sin determinar | ${escAttr(tApp('zoneInspector.bpmInputTitle'))} |
| 75, 195 | attr:title | sin determinar | ${escAttr(tApp('zoneInspector.bpmIncTitle'))} |
| 75, 195 | attr:aria-label | sin determinar | ${escAttr(tApp('zoneInspector.bpmIncTitle'))} |
| 83, 203 | attr:title | sin determinar | ${escAttr(tApp('zoneInspector.toolsBtnTitle'))} |
| 87, 207 | attr:title | sin determinar | ${escAttr(tApp('zoneInspector.toolRecordTitle'))} |
| 93, 213 | attr:title | sin determinar | ${escAttr(tApp('zoneInspector.toolAutoLoopAllTitle'))} |
| 96, 216 | attr:title | sin determinar | ${escAttr(tApp('zoneInspector.toolAutoSlicerTitle'))} |
| 101, 221 | attr:title | sin determinar | ${escAttr(tApp('zoneInspector.btnSpectralTitle'))} |
| 107 | attr:title | sin determinar | ${escAttr(tApp('zoneInspector.btnModelSettingsTitle'))} |
| 110 | attr:title | sin determinar | ${escAttr(tApp('zoneInspector.btnNewRegionTitle'))} |
| 113 | attr:title | sin determinar | ${escAttr(tApp('zoneInspector.btnRemoveRegionTitle'))} |
| 118, 119 | attr:aria-label | en | Extended 2D Sampler Regions Table |
| 122 | attr:title | en | Sampler Region Index |
| 123 | attr:title | en | Region Start MIDI Note (0..127) |
| 125 | attr:title | en | Region End MIDI Note (0..127) |
| 126 | attr:title | en | Start Velocity (1..127) |
| 127 | attr:title | en | End Velocity (1..127) |
| 128 | attr:title | en | Assigned Audio Sample for this Region |
| 129 | attr:title | en | Click any cell to open the Interactive Waveform Loop Editor |
| 130 | attr:title | en | Fine Pitch Detune (-99..+99 cents) |
| 131 | attr:title | en | Region Gain (-32..+12 dB) |
| 132 | attr:title | en | Stereo Pan (-50..+50) |
| 133 | attr:title | en | Audition / Edit Region Metadata &amp; Exceptions Drawer |
| 227 | attr:title | sin determinar | ${escAttr(tApp('zoneInspector.btnNewZoneTitle'))} |
| 230 | attr:title | sin determinar | ${escAttr(tApp('zoneInspector.btnRemoveZoneTitle'))} |
| 235, 236 | attr:aria-label | en | Canonical Hartmann Key Zone Table |
| 248 | attr:title | en | Audition / Edit Zone Metadata Drawer |
### `src/ui/zoneInspector/templates/modelCommonPlaybackAndArt.ts` (37 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 19 | html | en | COMMON PLAYBACK DEFAULTS (REPLICATED TO ALL REGIONS) |
| 26 | html | en | Changes here automatically apply to all regions except those marked with a custom exception (OVR). |
| 31 | attr:title | en | Clear all regional playback exceptions so every region inherits Model Common |
| 39 | html | en | DEFAULT LOOP MODE |
| 41 | html | en | No Loop |
| 42 | html | técnico/sin marcas | Continuous (Forward) |
| 43 | html | sin determinar | Ping-Pong (⇄ Alternating) |
| 44 | html | en | Sustain Loop |
| 45 | html | en | Reverse Loop |
| 46 | html | técnico/sin marcas | One Shot |
| 50 | html | en | DEFAULT KEYTRACK (%) |
| 54 | html | en | DEFAULT TRIGGER |
| 56 | html | en | Attack |
| 57 | html | en | Release |
| 58 | html | técnico/sin marcas | First Note |
| 59 | html | técnico/sin marcas | Legato |
| 63 | html | en | DEFAULT XFADE CURVE |
| 65 | html | técnico/sin marcas | Equal Power |
| 66 | html | técnico/sin marcas | Linear |
| 67 | html | en | Spectral Morph |
| 101 | attr:title | en | Bake amplitude decay contour into classic wave before analysis |
| 103 | html | técnico/sin marcas | Bake ADSR |
| 108 | html | en | ATTACK (S) |
| 112 | html | en | DECAY (S) |
| 116 | html | en | SUSTAIN (0..1) |
| 120 | html | en | RELEASE (S) |
| 131 | html | en | Export Filter (Silver Filter Cutoff / Reso / Env) |
| 136 | html | en | TYPE |
| 138 | html | técnico/sin marcas | LPF (Low-Pass) |
| 139 | html | técnico/sin marcas | BPF (Band-Pass) |
| 140 | html | técnico/sin marcas | HPF (High-Pass) |
| 144 | html | en | CUTOFF (HZ) |
| 148 | html | técnico/sin marcas | RESO (DB) |
| 157 | attr:title | en | Safe-mapped: Scape, Sphere & Blender LFO depths are explicitly locked to 0 so LFO never causes unwanted spectral morphing |
| 164 | html | en | RATE (HZ) |
| 168 | html | en | DELAY (S) |
| 172 | html | en | PITCH (CENTS) |
### `src/ui/zoneInspector/templates/modelCommonSections.ts` (16 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 59 | prop:label | en | 01 Raw Source |
| 60 | prop:label | técnico/sin marcas | 02 Legacy Orig |
| 61 | prop:label | en | 03 Master 24/96 |
| 62 | prop:label | en | 04 Classic Enh |
| 63 | prop:label | en | 05 Extended Mod |
| 78 | attr:aria-label | en | Model Common &amp; Global Subsections |
| 85 | attr:title | en | Common Playback Defaults replicated across all regions unless a region enables Custom Exception |
| 87 | html | técnico/sin marcas | Common Playback |
| 97 | html | en | Instrument Articulation |
| 105 | attr:title | en | Model-Wide Master Wave 24-bit / 96 kHz Promotion Standard, Loop Expansion &amp; Quad Surround |
| 107 | html | en | Master 24/96 Standard |
| 115 | attr:title | en | 5-Layer Time Capsule Container &amp; Zero Generation-Loss Lineage |
| 117 | html | en | Time Capsule |
| 125 | attr:title | en | Extended Model Metadata, Licensing, Provenance &amp; Custom Tags for ABDAxionikVS |
| 127 | html | sin determinar | Metadata &amp; Tags |
| 128 | html | técnico/sin marcas | TAGS |
### `src/ui/zoneInspector/templates/modelMasterAndCapsule.ts` (30 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 38 | attr:title | en | Current Selected Sample Format |
| 43 | html | en | PROMOTION ENGINE (MODEL STANDARD) |
| 43 | attr:title | en | Selects how audio is promoted to 24-bit / 96.000 Hz Master Wave across the instrument |
| 45 | html | sin determinar | Direct (Sinc 96k / 24b) |
| 46 | html | en | DSP Enhanced (BWE + DeNoise) |
| 47 | html | en | AI Bridge (AudioSR/BigVGAN) |
| 51 | html | técnico/sin marcas | SPATIAL CHANNELS |
| 51 | attr:title | en | Preserve original channels or expand instrument to Stereo 2.0 or Quad Surround 4.0 |
| 53 | html | técnico/sin marcas | Original Channels |
| 54 | html | en | Stereo 2.0 (Mono-Safe) |
| 55 | html | en | Quad Surround 4.0 (Neuron) |
| 59 | html | en | MIN LOOP DURATION (S) |
| 59 | attr:title | en | Unroll short SF2/WAV loops to X seconds with organic modulation & zero-crossing Auto-Loop Finder (0 = keep original length) |
| 64 | attr:title | en | Harmonic Bandwidth Extension up to 42 kHz in 96 kHz Master Wave |
| 66 | html | en | Ultrasonic BWE (42 kHz Air) |
| 68 | attr:title | en | Suppress quantization floor noise from legacy 8/16-bit samples |
| 70 | html | en | Quantization De-Noise Gate |
| 73 | attr:title | en | Promote only the currently selected sample to 24-bit / 96.000 Hz Master Wave |
| 76 | attr:title | en | Promote all samples in the model to 24-bit / 96.000 Hz Master Wave |
| 94 | attr:title | en | NeuronAssetStore Persistence Status |
| 99 | html | en | PUREST ORIGIN LAYER |
| 100 | attr:title | sin determinar | ${primaryLabel} |
| 103 | html | en | ACTIVE ANALYSIS INPUT |
| 104 | attr:title | sin determinar | ${activeLabel} |
| 107 | html | técnico/sin marcas | REPROCESS PASSES |
| 112 | html | en | CONTAINER LAYERS (01 .. 05) |
| 130 | html | en | Zero Generation-Loss Lineage Active |
| 130 | attr:title | en | Guarantees re-analysis always pulls from 01_raw_source or 02_legacy_original, never re-compressing 04_classic_enhanced |
| 134 | attr:title | en | Re-analyze all zones strictly from purest origin layer (01_raw_source or 02_legacy_original) with zero generation loss |
| 137 | attr:title | en | Export 5-Layer Multi-Format Time Capsule (.zip) with manifest.json & provenance.json |
### `src/ui/zoneInspector/templates/modelMetadataPane.ts` (16 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 27 | html | en | Custom Tag... |
| 53 | html | en | Layer 05 / AxionikDB |
| 59 | html | en | Author / Creator |
| 60 | attr:placeholder | en | Sound designer or creator name... |
| 63 | html | en | Version |
| 70 | html | técnico/sin marcas | License |
| 71 | attr:placeholder | técnico/sin marcas | e.g. CC-BY 4.0, CC0, Commercial |
| 74 | html | en | Source / Origin URL |
| 77 | attr:title | en | Open URL in browser |
| 83 | html | en | Description &amp; Performance Notes |
| 84 | attr:placeholder | en | Acoustic characteristics, microphone placement, performance suggestions... |
| 93 | attr:title | en | Add metadata tag (Standard SoundFont RIFF INFO or Custom tag) |
| 101 | html | en | No tags defined. Click "+ Add Metadata Tag" to attach SoundFont RIFF INFO or studio attributes. |
| 116 | attr:placeholder | en | Tag name (e.g. Mic) |
| 119 | attr:title | en | Remove metadata tag |
| 123 | attr:placeholder | sin determinar | ${escAttr(valPlaceholder)} |
### `src/ui/zoneInspector/templates/regionLoopAndExceptions.ts` (9 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 140 | html | en | SAMPLE ACOUSTIC INTELLIGENCE &amp; 24/96 PROMOTION |
| 142 | attr:title | en | Promote this sample to 24-bit / 96.000 Hz Master Wave using the Model Common 24/96 standard |
| 145 | attr:title | en | Run YIN/MPM + HPS Pitch Detection &amp; Acoustic Parameter Set Classifier |
| 152 | html | en | INSTRUMENT CATEGORY |
| 156 | html | en | RECOMMENDED SET |
| 160 | html | en | DETECTED PITCH (F0) |
| 164 | html | en | HARMONICITY / TYPE |
| 168 | html | en | ATTACK / SUSTAIN |
| 172 | html | sin determinar | STIFFNESS (B) / CENTROID |
### `src/ui/zoneInspector/templates/regionLoopCanvasHtml.ts` (33 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 31 | html | en | INTERACTIVE WAVEFORM LOOP EDITOR &amp; ZERO-CROSSING SEAM MAGNIFIER |
| 32 | attr:title | en | Current Sample Audio Format |
| 37 | attr:title | en | Snap dragged L-START / L-END handles to nearest rising zero-crossing |
| 40 | attr:title | en | Select Auto-Loop Algorithm |
| 42 | html | técnico/sin marcas | F0 Period-Lock |
| 43 | html | técnico/sin marcas | NCC Zero-Crossing |
| 44 | html | técnico/sin marcas | Min Seam Discontinuity |
| 45 | html | en | Equal-Power X-Fade |
| 48 | attr:title | en | Automatically find optimal click-free loop points using the selected algorithm |
| 51 | html | en | Zoom + |
| 51 | attr:title | en | Zoom In Waveform around Loop Region |
| 54 | html | en | Zoom - |
| 54 | attr:title | en | Zoom Out Waveform |
| 57 | html | técnico/sin marcas | 1x |
| 57 | attr:title | en | Reset Waveform Zoom (1x) |
| 60 | attr:title | en | Audition sample in continuous hardware loop (updates live while dragging L-START / L-END) |
| 67 | html | técnico/sin marcas | Drag |
| 68 | html | en | L-START |
| 68 | html | técnico/sin marcas | or |
| 68 | html | técnico/sin marcas | L-END |
| 68 | html | en | handles (or double-click waveform) • Right pane shows |
| 68 | html | técnico/sin marcas | Zero-Crossing Seam Magnifier |
| 68 | html | en | (±64 samples) |
| 75 | html | en | LOOP START (FRAMES) |
| 82 | html | en | LOOP END (FRAMES) |
| 89 | html | en | LOOP XFADE (MS) |
| 90 | html | técnico/sin marcas | Equal-Power |
| 98 | html | en | KEY XFADE IN / OUT (SEMITONES) |
| 100 | attr:title | en | Key Crossfade In (semitones) |
| 101 | attr:title | en | Key Crossfade Out (semitones) |
| 105 | html | en | VEL XFADE IN / OUT (VELOCITY UNITS) |
| 107 | attr:title | en | Velocity Crossfade In |
| 108 | attr:title | en | Velocity Crossfade Out |
### `src/ui/zoneInspector/templates/regionOverridesHtml.ts` (31 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 44 | attr:title | en | Enable custom Loop Mode, Keytrack, Trigger &amp; XFade Curve exception for this region |
| 46 | html | en | Custom Exception |
| 48 | html | en | Edit Common &rarr; |
| 48 | attr:title | en | Edit Model Common Playback Defaults for all regions |
| 56 | html | en | LOOP MODE |
| 58 | html | en | No Loop |
| 59 | html | técnico/sin marcas | Continuous (Forward) |
| 60 | html | sin determinar | Ping-Pong (⇄ Alternating) |
| 61 | html | en | Sustain Loop |
| 62 | html | en | Reverse Loop |
| 63 | html | técnico/sin marcas | One Shot |
| 67 | html | en | KEYTRACK (%) |
| 71 | html | técnico/sin marcas | TRIGGER |
| 73 | html | en | Attack |
| 74 | html | en | Release |
| 75 | html | técnico/sin marcas | First Note |
| 76 | html | técnico/sin marcas | Legato |
| 80 | html | en | XFADE CURVE |
| 82 | html | técnico/sin marcas | Equal Power |
| 83 | html | técnico/sin marcas | Linear |
| 84 | html | en | Spectral Morph |
| 112 | attr:title | en | Override ADSR Envelope &amp; Filter Cutoff/Reso specifically for this region |
| 114 | html | en | Custom ADSR / Filter |
| 116 | html | en | Edit Global &rarr; |
| 116 | attr:title | en | Open Global Instrument Articulation |
| 127 | html | en | ATTACK (S) |
| 131 | html | en | DECAY (S) |
| 135 | html | en | SUSTAIN (0..1) |
| 139 | html | en | RELEASE (S) |
| 145 | html | en | REGION FILTER CUTOFF (HZ) |
| 149 | html | en | REGION FILTER RESO (DB) |
### `src/ui/zoneInspector/templates/tableClassicRows.ts` (3 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 77 | attr:title | en | Zone #${idx + 1} (${lowKeyStr}..${highKeyStr}) · [↑/↓: navegar filas · Espacio: audicionar · Enter: editar metadatos] |
| 78, 80 | attr:title | sin determinar | ${escAttr(drumCollisionTip)} |
| 79, 81 | attr:title | sin determinar | ${overlapTip} |
### `src/ui/zoneInspector/templates/tableExtendedRows.ts` (5 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 99 | html | técnico/sin marcas | OVR |
| 99 | attr:title | en | Custom Exception active in Region #${idx + 1} (overrides Model Common settings) |
| 106, 108 | attr:title | sin determinar | ${escAttr(drumCollisionTip)} |
| 106 | attr:title | sin determinar | ${fullIntersectTip} |
| 106 | attr:title | sin determinar | ${keySplitTip} |
### `src/ui/zoneInspector/templates/tableHelpers.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 65 | html | técnico/sin marcas | z.lowKey |
### `src/ui/zoneInspector/zoneStateOps.ts` (1 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 42, 126 | html | técnico/sin marcas | r.lowKey |
### `src/ui/zoneRibbon/overlaps.ts` (2 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 80 | attr:title | en | Range/Velocity Intersection: Regions ${regListStr} overlap on Keys ${keyRangeStr}, Vel ${box.lowVel}..${box.highVel} |
| 95 | attr:title | en | Zone Key Overlap (${box.label}) on Keys ${midiToNoteName(box.lowKey)}..${midiToNoteName(box.highKey)} |
### `src/ui/zoneRibbon/ribbonHtml.ts` (4 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 37 | attr:aria-label | en | Zone Waveform Display |
| 39 | attr:title | sin determinar | ${tApp('zoneRibbon.waveOrigTitle')} |
| 42, 42 | attr:title | sin determinar | ${tApp('zoneRibbon.waveProcTitle')} |
| 50 | attr:title | en | MIDI Velocity Range (1..127) |
### `src/ui/zoneRibbon/zoneBlock.ts` (10 cadenas)

| Línea(s) | Contexto | Idioma | Cadena |
|---|---|---|---|
| 49 | html | técnico/sin marcas | sp.lowKey |
| 69 | attr:title | sin determinar | ${highVelTitle} |
| 74 | attr:title | sin determinar | Split Point @ ${split} · Low: 1–${split - 1} \| High: ${split}–127 |
| 77 | attr:title | sin determinar | ${lowVelTitle} |
| 84 | attr:title | en | Full Velocity (1..127): ${lowLabel} |
| 86 | html | sin determinar | V 1–127 |
| 100 | attr:aria-label | en | Zone #${index + 1}: Keys ${lowStr} to ${highStr} |
| 102 | attr:title | sin determinar | ${zoneTitle} |
| 111 | attr:title | en | Root Key: ${rootStr} (${zone.rootKey}) |
| 113 | attr:title | en | Drag to move boundary between Zone #${index + 1} and Zone #${index + 2} |

*Generado automáticamente con `scripts/i18n-inventory.mjs` (heurística).*

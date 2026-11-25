# E-mu Emax II intake (`emax2_disk`)

Soporte de **entrada** para bancos E-mu Emax / Emax II. No hay exportación. El catálogo único
es `cli/schema/formatCatalog.ts`; no se añade otro registro de formatos.

## Extensiones y contrato

| Extensión | Contenido real | Resultado |
|---|---|---|
| `.EM1`, `.EM2` | Banco con prefijo ASCII de 39 bytes (`emaxutil v1.1 …`) | Detectable por firma + cabecera |
| `.EB2` | Banco con la memoria de samples recortada | Detectable por cabecera; longitud variable |
| `.EMX` | **Sistema operativo**, no un banco musical | Rechazado salvo que contenga una cabecera de banco válida |
| `.IMG`, `.EM1FD`, `.EM2FD` | Imagen de disquete (SO + banco, normalmente a partir de `0x2E000`) | Búsqueda de cabecera dentro de la imagen |
| `.EZ2` | Imagen EMX2 de disco duro/CD-ROM (firma `EMX2`) | Igual búsqueda; verificada con un banco real a `0x13F000` |
| `.HFE` | Imagen HxC de disquete | Igual búsqueda; requiere que el banco esté presente en bytes |

Los bancos musicales con muestras son `.EM1/.EM2/.EB2`. Un `.EMX` aislado, o un `.IMG` con
`sampleBytesUsed=0`, se rechaza con un error explícito; no se fabrican zonas vacías.

## señales de cabecera (verificación fail-closed)

- Tamaño mínimo: `0x7000` bytes de memoria de parámetros; banco Emax II completo `0x207000` bytes
  (`0x100000` frames × 2 bytes de audio + parámetros). Los `.EB2` pueden venir recortados.
- `0x0CA == 0`, `0x0CC == 1`. El campo `0x0C8` es un **puntero CPU**: se normaliza como
  `heap = word(0x0C8) - CPU_BASE (0x8000)` y debe caer en `[0x1AC, 0x7000]`. `0x0D0` es el preset
  seleccionado al guardar, **no** un contador: se ignoran los 100 slots.
- `0x1A4 == 0xEFE0`; `(0xF000 - 0x1A0) % 32 == 0` determina el número de samples.
- Al menos 26 de las 51 ranuras de secuencia contienen el centinela de frames (`0x100000`
  para Emax II, `0x80000` para Emax original), lo que distingue banco de SO/RAM aleatoria.
- Los 100 punteros de preset se validan contra el heap; las ranuras dañadas se omiten.
- Cada voz de 32 bytes se valida (índice de sample < número de samples, nota original < 88)
  antes de exponer zonas.

Validación con imagen real (copia temporal, nunca versionada): `.EZ2` de `100,528,128` bytes con
firma `EMX2` y banco en `0x13F000` → `11` presets, `6` samples, `515,673` bytes de muestra y `70`
zonas. Primera zona: `12 STRING`, teclas `21..43`, root `40`, loop `55498..79524`, `27778 Hz`.
El hallazgo relevante fue que `0x0C8` contiene una dirección CPU (`0x8xxx`); sin restar
`CPU_BASE` el banco real se rechazaba. La fixture sintética cubre ahora `0x8270 → 0x0270`.

Un banco vacío es **válido** pero `hasSamples === false` y `listZones() === []`.

## API y ruta de importación

- `src/formats/Emax2Detector.ts`: fachada estable con `detect(buffer)`, `listZones()`,
  `describe()` (también exportadas como `Emax2Detector`). `detect` devuelve `null` cuando no
  hay banco. La implementación está repartida en `Emax2Layout.ts` (constantes y tipos),
  `Emax2Core.ts` (validación y detección) y `Emax2Zones.ts` (directorio de samples y zonas),
  cada una por debajo del techo de 500 líneas del proyecto.
- `src/core/import/emax2Import.ts`: `buildEmax2ImportBundle(buffer, name)` produce
  `{ sfzText, audioFiles, zones, warnings }`. Los frames PCM16 LE se copian **byte a byte**
  en WAV mono, sin pasar por `Float32` (evita redondeo). `importEmax2Bank(ctx, buffer, name)`
  entrega ese bundle a `importSfzText` del pipeline ya existente; no hay segundo pipeline.
- Los tests `tests/emax2_intake.test.ts` usan fixtures sintéticos en memoria: ningún binario
  E-mu/Creative se lee ni se redistribuye.

### Límites

- Emax II: PCM16 little-endian; sample rate según índice `0..7` de la tabla del banco.
- Emax original (8 bits compandidos AM6072): se detecta, pero `buildEmax2ImportBundle` lanza.
  Requiere conversión offline externa; el comando se construye con
  `buildEmax2ExternalConvertCommand()` y **nunca se ejecuta** desde este módulo:
  `ConvertWithMossCLI.exe -s emax -d sfz -f <SOURCE_FOLDER> <OUTPUT_FOLDER>`
  (confirmar los IDs con `-h` en la versión instalada).
- No se decodifican secuencias ni los 23 bytes de parámetros globales del preset; se conservan
  nota, mapa de 88 teclas, voz primaria/secundaria (Dual Voice → `lovel/hivel`), root key,
  detune, non-transpose y loops.
- En la tabla de `4 bytes por key area`, el `byte 0 & 0x10` marca la voz secundaria y se expone
  como split por velocity (PRI `1..63`, SEC `64..127`). El `byte 1` (crossfade/cross-switch) y
  el indicador de PRI sobre SEC que muestra EMXP quedan **sin decodificar**: se tratan como
  opacos, no se inventa su semántica ni se copia de ConvertWithMoss.
- EMXP 3.11.5 es un oráculo independiente de formato: sus reportes TXT/CSV y sus WAV con loops
  permiten contrastar `describe()`/`listZones()` y el PCM byte a byte. Su manual confirma las
  extensiones `.EB2/.EM2/.EZ2/.IMG/.HFE`, la validación en dos niveles y que Emax II guarda
  PCM16 sin comprimir. No se ejecutó EMXP ni se incorporó su manual o sus binarios al repo:
  la lectura fue local en `%TEMP%`.

## Vía relacionada: bancos Emulator X `.exb` + `SamplePool/*.ebl`

El importador `emu_disk` (`vendor/@abdsynths/shared/Code/SamplerFormats/EmuDiskFormat.ts`)
recupera el PCM de bancos `.exb` reales que contienen **solo** chunks `E5P1` y guardan las
muestras en ficheros `.ebl` hermanos dentro de `SamplePool/`. La ruta directa antes descartaba
esos bancos y devolvía samples vacíos o mudos.

- `parseEmuExbBank()` detecta ahora `E5P1`/`E4P1` además de `E5S1`/`E3S1` y reenvía
  `siblingFiles` a `parseE4bBank()`.
- `parseEblSample()` interpreta el layout real de un `.ebl` (`FORM/E5B0TOC2`, Header3
  `E5S1` con nombre UTF-16LE, Header4 anidado, doce dwords de cabecera y PCM16 LE
  secuencial). Soporta mono y estéreo: los canales se almacenan uno detrás del otro;
  `v2..v5` y el padding determinan `audioStart`.
- El índice de sample sale de los dígitos finales del nombre (`SL001.ebl` → `1`); si no
  hay dígitos se asigna secuencialmente. Los nombres duplicados se desambiguan.
- `encodeEmuSampleWav()` sustituye la conversión a `Float32` en todos los puntos de
  escritura, de modo que el PCM16 se copia sin redondeo adicional y el WAV resultante
  conserva los dos canales cuando el `.ebl` es estéreo.

Validación: banco `PROcussion.exb` real (1.630.864 bytes, sin `E5S1` internos) con dos
`.ebl` hermanos → 2 regiones, `Kick Combo 1` a 18 kHz / 6.501 frames mono y `Ricky's Kicker`
a 18 kHz / 3.110 frames mono. El test sintético `tests/emu_exb_samplepool.test.ts` cubre
además un `.ebl` estéreo y comprueba canales, tasa y muestras byte a byte. Los binarios
reales se descargaron solo a `%TEMP%` para validación; no se versionan.

## Límites legales

- La descripción del formato se basa en `EMAX_FORMAT.md`, documentación local de referencia;
  el código de este módulo es **clean-room** y no copia implementación de ConvertWithMoss
  (GPL/LGPL).
- ConvertWithMoss es una herramienta externa opcional: no se incluye, no se enlaza estáticamente
  y no se redistribuye. El usuario debe instalarla por su cuenta y respetar su licencia.
- Los bancos y samples E-mu/Creative (incluidas las librerías "Elements of Sound") pueden estar
  protegidos. No se redistribuyen binarios, muestras ni derivados en este repositorio: solo se
  procesan ficheros que el usuario ya posee legalmente.

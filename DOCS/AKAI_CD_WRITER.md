# Escritura de CD Akai (paso 5) — estado y cabeceras no interpretadas

El paso 5 se descartó por dos motivos: no había especificación pública del filesystem y no
había ninguna imagen real para validar. Tras revisar `_RESOURCES/akai`, **el primero ya no se
sostiene**: hay dos referencias MIT con el layout completo y una de ellas es un writer. Lo que
sigue bloqueado es la **validación con medios reales o hardware**, no la implementación.

Este documento existe para que un futuro intento no se apoye solo en el round-trip: el lector
de `vendor/@abdsynths/shared/Code/SamplerFormats/AkaiDiskFormat.ts` ignora varios campos que el
sampler sí lee, así que una imagen puede round-tripear y seguir siendo inválida en hardware.

## Estado de implementación (2026-11-27)

- Writer en `src/core/export/akaiCdWriter.ts`, sobre `akaiCdLayout.ts` (texto Akai, FAT,
  directorio y cabecera de partición) y `akaiCdObjects.ts` (sample y programa): una partición,
  un volumen, 126 entradas de directorio, ficheros contiguos desde el clúster 4 y FAT coherente.
- **S1000/S2000** (`target: 's1000' | 's2000'`): cabeceras de 150 B y tipos `0x70`/`0x73`.
  Es el alcance validado por los tests.
- **S3000**: experimental y cerrado por defecto (`experimentalS3000`), con cabeceras de 192 B y
  tipos `0xF0`/`0xF3`; usa un solo clúster de directorio, así que no cubre el segundo directorio
  ni las ~510 entradas del modo real.
- **Verificación**: `tests/akai_cd_writer.test.ts` comprueba el layout byte a byte contra las
  tablas de este documento, hace round-trip con `AkaiS1000DiskReader` (programa, zonas, tasas,
  loops y PCM) y la imagen se leyó además con el lector MIT `AKAI-CD-ISO-MAKER` (descargado
  aparte, no vendorizado): mismo programa, mismas zonas, mismos loops y mismo audio.
- **Sigue pendiente** el punto 3 de abajo: una imagen real o una prueba en S1000/S2000/S3000.

## Fuentes disponibles (solo MIT)

| Fuente | Licencia | Qué aporta | Límite |
|---|---|---|---|
| `_RESOURCES/akai/akai-disk-tools-master.zip` → `FORMAT.md` | MIT | Layout verificado byte a byte contra 6 CDs Spectrasonics (9381 samples, 2002 programas) | Solo lectura |
| `_RESOURCES/akai/z8/AKAI-CD-ISO-MAKER-master.zip` | MIT | Writer completo, `docs/FORMAT.md`, `tests/test_make.py` y `test_roundtrip.py` | Su propia escritura **no está probada en hardware**; modo S3000 sin disco de referencia |
| `_RESOURCES/akai/samplerdisc-main.zip` | MIT | Lector y `export-iso` de contenedores | Sin medios en el repo |
| `akaiutil` (dentro de `a_file_explorer` y `vintage-samplerCD-extractor`) | GPL-2.0 | Oráculo histórico | **No se puede copiar código** |

Las dos primeras discrepan en detalles menores (125 vs 126 entradas de directorio, 97 vs 98
`u16` de tabla de particiones). El writer debe elegir una y fijarla con asserts de bytes.

## Campos que el lector no interpreta

| Estructura | Offset | Campo | Qué hace el lector | Riesgo si el writer lo omite o lo rellena mal |
|---|---|---|---|---|
| Partición | `0x0002..0x00C5` | Tabla de particiones completa | Solo compara los 8 bytes de `0x0004` (`05 0D 0A 1A 0F 27 14 34`) | El sampler recorre `(3333*k) & 0xFFFF`; una tabla truncada puede impedir el montaje |
| Partición | `0x00C8` | `2F 00` | No se lee | Campo obligatorio en discos reales |
| Volumen | `+13` | Byte contiguo al tipo | Solo se usa `+12` como byte de tipo; `+13` se ignora | Si el sampler espera un `u16`, el tipo queda incompleto |
| FAT | `0x070A` | Cadena de bloques | Solo se consulta para el segundo bloque de directorio S3000 (índices ≥341); para S1000 se asume contigüidad desde `start` | Discos fragmentados o S3000 con directorio partido no se detectan en el round-trip |
| Entrada de fichero | `+12..+15` | Relleno `0x20` | No se lee | El sampler puede rechazar la entrada |
| Entrada de fichero | `+22..+23` | `tag`/`osver` por disco | No se lee | El sampler puede ignorar el fichero |
| Sample | `+0x0F` | `0x80` (rate válido) | No se lee | Si `+0x8A` es 0, el lector cae a `+1`; el sampler no |
| Sample | `+0x16..+0x19` | `locat` (dirección RAM) | No se lee | Se puede escribir 0; no afecta al parser, sí al hardware |
| Sample | `+0x88` | `stpaira` (pareja estéreo) | No se lee; empareja por sufijo `-L`/`-R` | El sampler no reconstruye el estéreo aunque los nombres lo sugieran |
| Programa | `+0x01..+0x02` | `kg1a` (offset del primer keygroup) | No se lee; usa stride fijo 150/192 | Keygroups mal encadenados pasan el round-trip |
| Programa | `+0x29` | `kgxf` (crossfade de keygroups) | No se lee | Diferencia audible, no estructural |
| Keygroup | `+0x01..+0x02` | `nextkg` | No se lee | Cadena de keygroups inválida en hardware |
| Keygroup | `+0x1E..+0x1F` | Crossfade de velocidad / nº de zonas | No se lee; siempre 4 zonas | Zonas declaradas distintas de las 4 escritas |
| Zona | `+0x14..+0x17` | `xfade` y cola `0xFFFF` | No se lee | Zona ignorada por el sampler |

Consecuencia: el round-trip con nuestro parser prueba coherencia interna, **no** corrección del
formato. Los campos de esta tabla necesitan asserts de bytes contra la especificación MIT.

## Qué falta exactamente para cerrar el paso 5

1. **Especificación**: nada. Ya está cubierta por las fuentes MIT de arriba.
2. **Implementación**: desbloqueada. Alcance razonable S1000/S2000; S3000 marcado experimental
   (su modo sale de notas públicas, sin disco de referencia).
3. **Validación** (esto es lo que falta):
   - una imagen real `.iso`/`.img`/`.bin` de CD Akai S1000/S3000 como fixture de comparación, o
   - una prueba en un S1000/S2000/S3000 real.
   En `_RESOURCES/akai` no hay ninguna: solo `akai_s3000.img` (disquete, dentro del editor de
   S3000) y `z48v145.bin` (firmware de 4 MB). Tampoco hay ROM, y leerla queda fuera del
   contrato clean-room.
4. **Validación intermedia aceptable** (mejora el round-trip, no cierra el paso): leer la imagen
   generada con dos implementaciones MIT ajenas (akai-disk-tools y AKAI-CD-ISO-MAKER) y añadir
   asserts byte a byte para las filas de la tabla anterior.

## Checklist mínimo del writer

- Partición: `sizeBlocks` en `+0x00`, tabla `(3333*k) & 0xFFFF` desde `+0x04`,
  `(sizeBlocks + 0xB9D5) & 0xFFFF` en `+0xC6`, `2F 00` en `+0xC8`, volúmenes en `0xCA`.
- FAT: `0x0000` libre, `0x4000` sistema/directorio, `0x8000` segundo directorio S3000,
  `0xC000` fin de fichero; clusters 0-3 de sistema, primer directorio en cluster 3.
- Entradas de 24 B: `name[12]`, relleno `0x20 × 4`, tipo en `+16`, tamaño 24-bit en `+17..19`,
  `start` en `+20`, `tag`/`osver` en `+22..23`.
- Sample: cabecera de 150 B (S3000 192 B), `0x80` en `+0x0F`, `stpaira` en `+0x88`, PCM16 LE
  detrás.
- Programa: `kg1a` en `+0x01`, `kgxf` en `+0x29`, `nextkg` en cada keygroup, y las 4 zonas de
  24 B con su `xfade` y cola `0xFFFF`.

# SFPack — reverse engineering & reference decoder

Everything needed to read `.sfpack` archives (SFPack v1.0.0.4, Megota Software,
1999) without the original Windows binary: format specification, decoded
constants, a pure-Python decoder and the tooling used to recover them.

Main result: [docs/SFPACK_FORMAT.md](docs/SFPACK_FORMAT.md).

```
tools/sfpack-re/
├── bin/                     original binaries (ignored by git: *.exe)
│   ├── SFPACK.EXE           analysed target (SHA-256 in the spec)
│   └── SFPSHLEX.DLL         shell extension, not needed for the format
├── docs/
│   ├── SFPACK_FORMAT.md     container + metadata coder + AVC spec
│   ├── README.orig.txt      original 1999 readme
│   └── SFPACK.CHM           original help (decompiled into out/chm/)
├── src/
│   ├── sfpack.py            decoder, `.sf2` rebuild and CLI (stdlib only)
│   ├── sfpack_structs.py    ctypes structs from the spec
│   ├── validate.py          asserts decoded PCM and metadata vs. fixtures
│   ├── validate_symbol_model.py  metadata coder vs. Musyng + fixtures
│   ├── compare_original.py  byte-compare our `.sf2` with the binary's output
│   ├── check_musyng.py      size model vs. `header.original_size`
│   ├── check_encrypted.py   validates the password branch end to end
│   ├── pack_encrypted.ps1   packs an encrypted archive with the GUI
│   ├── pe_triage.py         PE headers, imports, resources, strings
│   ├── disasm.py            linear disassembly + string/xref map
│   ├── make_test_sf2.py     synthesises fixtures with known PCM patterns
│   ├── sfpack_automation.vbs  COM harness (needs the COM server registered)
│   ├── unpack_with_original.ps1  unpacks a folder with the original GUI
│   ├── gui_helpers.ps1      GUI glue shared by both scripts: launch and
│   │                        output waits, window lookup, BM_CLICK/WM_CHAR/
│   │                        WM_COMMAND, password box
│   ├── press_go.ps1         drives the GUI (`<SPACE>` = Go!)
│   └── ghidra/              headless project script + launcher
├── samples/                 fixtures (ignored by git)
└── out/                     analysis artefacts (ignored by git)
```

## Usage

```bash
python tools/sfpack-re/src/sfpack.py \
    tools/sfpack-re/samples/t_big.sfpack tools/sfpack-re/out/t_big.sf2
```

Library use:

```python
import sys; sys.path.insert(0, "tools/sfpack-re/src")
import sfpack

arc = sfpack.parse(open("song.sfpack", "rb").read())
print(arc.header.version >> 8, arc.header.version & 0xFF)   # 1 0
print(len(arc.samples), arc.header.original_size)           # samples, bytes
open("song.sf2", "wb").write(sfpack.build_sf2(arc.info, arc.pdta, arc.samples))
```

The decoder is pure Python (`struct` + `dataclasses`). `parse()` decodes every
sample into memory because `build_sf2()` needs all of them; use
`parse(raw, decode_audio=False)` to read the header, the metadata blocks and
the offset table without touching the audio.

## How the format was recovered

1. `pe_triage.py` — sections, imports, 43 resources and the string table, which
   yielded the TypeLib (`_SFPACKLib` → `ISFPackFile`) and the three RTTI names
   of the `AVCStream` exceptions.
2. `docs/SFPACK.CHM` decompiled with `hh.exe -decompile` — automation
   reference: `Engine.OpenSFPack/OpenSF2`, `SFPackFile.Inflate`,
   `InfoData`/`PresetData`, `SampleCount`, `OriginalSize`, the three
   compression levels and the error constants.
3. Ghidra 12 headless (`src/ghidra/`) — 859 functions decompiled to
   `out/decomp_all.c`, which gave the header layout, the symbol coder and the
   block predictor.
4. Black-box loop — synthesised soundfonts (`make_test_sf2.py`) packed by the
   original binary, then decoded and diffed against the known PCM. This is
   what pinned down the Rice parameters, the integrator order and the missing
   final frame.

Driving the original GUI non-interactively (`src/unpack_with_original.ps1`):
launch `SFPACK.EXE /a <files>` detached, dismiss the modal *"Could not
register the shell extension!"* box it always shows (it tries to register
`SFPSHLEX.DLL` and fails; until that box is closed every command is swallowed),
then click *Go!* with `WM_COMMAND 1004` — the message `pack_encrypted.ps1` also
sends — and poll for the outputs. Encrypted archives ask for the password as
soon as they are added: it is typed into the password edit with `WM_CHAR` and
confirmed with `BM_CLICK`. That window/message plumbing is shared by both
scripts through `src/gui_helpers.ps1`. The COM server could not be used because
it needs a registry entry under `HKLM`.

## Validation

`python tools/sfpack-re/src/validate.py` checks the six fixtures:

```
t_ramp     frames=  4095 ref=  4119 mismatches=0 info=True pdta=True size=8694/8696 OK
t_silence  frames=  4095 ref=  4119 mismatches=0 info=True pdta=True size=8696/8698 OK
t_sine     frames=  4095 ref=  4119 mismatches=0 info=True pdta=True size=8694/8696 OK
t_noise    frames=  4095 ref=  4119 mismatches=0 info=True pdta=True size=8694/8696 OK
t_mixed    frames=  4095 ref=  4119 mismatches=0 info=True pdta=True size=8694/8696 OK
t_big      frames= 65535 ref= 65559 mismatches=0 info=True pdta=True size=131574/131576 OK
```

Each rebuilt `.sf2` carries the same PCM and the same two metadata lists as
the original and is exactly 2 bytes shorter: SFPack never stores the last
frame per sample (`dwEnd - dwStart` frames are coded).

### End-to-end against the original binary

The 1999 binary itself produced the reference for all six fixtures:

```bash
mkdir -p out/gui && cp samples/*.sfpack out/gui/
powershell -File tools/sfpack-re/src/unpack_with_original.ps1 -Folder out/gui
python tools/sfpack-re/src/compare_original.py
```

```
t_big.sfpack           ours= 131574 binary= 131574 identical
t_mixed.sfpack         ours=   8694 binary=   8694 identical
t_noise.sfpack         ours=   8694 binary=   8694 identical
t_ramp.sfpack          ours=   8694 binary=   8694 identical
t_silence.sfpack       ours=   8696 binary=   8696 identical
t_sine.sfpack          ours=   8694 binary=   8694 identical
ALL IDENTICAL
```

The real 600 MB `samples/Musyng.sfpack` (7 700 samples, SynthFont/Viena) passes
too, and it is the case that exercises the whole coder:

```
INFO   184/184 bytes      1 215 of 1 216 bits
pdta   709 436/709 436     2 911 128 of 2 911 128 bits (1 479 nodes, code
                           width 9 -> 10 -> 11, 7 701 shdr records)
       every pdta chunk size is an exact multiple of its record size
samples 0/1/7699 decode to 309 015 / 302 470 / 48 frames
```

`src/validate_symbol_model.py` is the regression check for that coder and the
experiment that pinned it down. It decodes Musyng's `INFO`/`pdta` and every
fixture block with the six link/traversal variants: attaching the new node to
the current node's spine (what the *encoder* does at `0x404b44`) or to the
previous node breaks every stream with a cyclic list, so the shipped decoder
keeps its node unattached (`symbol` = list head, `left` = previous node). It
exits non-zero if the shipped model stops matching either oracle.

### Password-protected archives

`src/pack_encrypted.ps1` flips the *Encrypt SFPack Files* preference on, fills
the password box and lets the binary write the archive:

```bash
powershell -File tools/sfpack-re/src/pack_encrypted.ps1 -Folder out/enc -Password sfpack-re
mkdir -p out/enc-ref && cp out/enc/t_ramp.sfpack out/enc-ref/
powershell -File tools/sfpack-re/src/unpack_with_original.ps1 -Folder out/enc-ref -Password sfpack-re
python tools/sfpack-re/src/check_encrypted.py
```

```
key charset    -> U+20AC key 0x00000053 == byte 0xAC, != Windows-1252 0x80
archive        out\enc\t_ramp.sfpack (2817 bytes)
password       sfpack-re (9 chars)
flags          0x000C  password=True  original_size=8696
header.check   0x16FE0303
password_key   -> 0x135D0D8A
password_check -> 0x16FE0303  match=True
no password    -> SfPackError(archive is encrypted, password required)
wrong password -> SfPackError(wrong password)
decoded        INFO 42  pdta 360  samples 1  frames 4095
rebuilt        8694 bytes (original_size 8696, 0..1 frame dropped per sample)
reference      8694 bytes, byte identical
empty password -> key 0x00000000 check 0x3D2713EE  None -> archive is encrypted, password required
                 "" accepted, output == the plain reference
ENCRYPTION OK
```

`python tools/sfpack-re/src/check_encrypted.py [archive] [reference] [password]`
takes up to three positional arguments, defaulting to `out/enc/t_ramp.sfpack`,
`out/enc-ref/t_ramp.sf2` and the password `sfpack-re`; anything past the third
is ignored. A password with 8-bit characters cannot travel through the command
line intact, so it is passed as `hex:<bytes>`, the bytes its characters
contribute (`ord(ch) & 0xFF`), and echoed back in that form. Before reading any
archive the script asserts the charset rule arithmetically —
`password_key("\u20ac")` must equal `password_key("\xac")` and differ from
`password_key("\x80")` — so the low-byte rule is covered even when the `out/`
artifacts are absent. It then prints the header, the key and check it derives,
both rejection paths, the decoded counts, the size it expects
(`original_size - 2 bytes per sample`) and the byte comparison; it finally runs
the synthetic empty-password case and exits 0 only if every step passed. A
missing reference prints `FAIL: no binary reference at <path>` and also exits 1.

A second archive built by the same binary with the 18-character
`Muñoz-ÿ-2026-clave` (`out/enc8` / `out/enc8-ref`) verifies against
`key 0x155091A1` and `check 0x68E15FF0` and rebuilds the binary's extraction
byte for byte:

```bash
python tools/sfpack-re/src/check_encrypted.py out/enc8/t_ramp.sfpack \
    out/enc8-ref/t_ramp.sf2 hex:4d75f16f7a2dff2d323032362d636c617665
```

```
key charset    -> U+20AC key 0x00000053 == byte 0xAC, != Windows-1252 0x80
archive        out\enc8\t_ramp.sfpack (2817 bytes)
password       hex:4d75f16f7a2dff2d323032362d636c617665 (18 chars)
flags          0x000C  password=True  original_size=8696
header.check   0x68E15FF0
password_key   -> 0x155091A1
password_check -> 0x68E15FF0  match=True
no password    -> SfPackError(archive is encrypted, password required)
wrong password -> SfPackError(wrong password)
decoded        INFO 42  pdta 360  samples 1  frames 4095
rebuilt        8694 bytes (original_size 8696, 0..1 frame dropped per sample)
reference      8694 bytes, byte identical
empty password -> key 0x00000000 check 0x3D2713EE  None -> archive is encrypted, password required
                 "" accepted, output == the plain reference
ENCRYPTION OK
```

A third archive covers multiple samples, so the model is not only proven on
mono: `python src/make_test_sf2.py out/enc-st/t_stereo.sf2 stereo` writes a
stereo pair (two 4 096-frame samples, `shdr` `sampleType` `0x02`/`0x04` with
their `sampleLink` pointing at each other) and
`check_encrypted.py out/enc-st/t_stereo.sfpack out/enc-st-ref/t_stereo.sf2`
reports the same `key 0x135D0D8A` / `check 0x16FE0303`, 2 samples and 8 190
frames, and rebuilds the binary's extraction byte for byte — including the
re-anchored `dwStart` of the second sample (4 119 → 4 118) once both samples
lose their last frame.

The same stereo fixture scales to three pairs and the 8-bit password:
`g_stereo6.sf2` (50 158 B, 6 samples) packed with `Muñoz-ÿ-2026-clave` gives
`check 0x68E15FF0` for `key 0x155091A1`, 24 570 frames and a 49 140-byte
encrypted area spanning 24 blocks (5 of them silent, with no payload), and
rebuilds the binary's extraction byte for byte as well.

### Which bytes a typed character becomes

The password is stored as one byte per character, the low 8 bits of its UTF-16
code unit; the binary never transcodes to a codepage. Typing a EURO sign
(U+20AC, byte `0x80` in Windows-1252 and absent from Latin-1) gives
`key 0x00000053` and `check 0x7BF805B1` — the character reached the key as
byte `0xAC`:

```bash
python tools/sfpack-re/src/check_encrypted.py out/encp1/t_ramp.sfpack \
    out/encp1-ref/t_ramp.sf2 hex:ac
```

so `password_key` keeps `ord(ch) & 0xFF` and Windows-1252 plays no part. For
U+0000..U+00FF that is the byte a Latin-1 encoding would give, which is why the
`Muñoz-ÿ-2026-clave` archive looks identical either way; above U+00FF Latin-1
has no mapping and only the low byte is kept. A character whose low byte is a
control code is eaten by the password box instead: typing `A€‚Z` left only `Z`
(0x1A is Ctrl-Z, undo), which is a GUI quirk, not a rule of the format.

## Not validated

* Text/license attachments (`flags 0x0001` / `0x0002`) are implemented from
  the disassembly only; no archive carrying one was available. The password
  branch they sit next to is validated against a real archive (above).
* `Musyng.sfpack` is verified structurally (chunk table, record sizes, frame
  counts) rather than byte-for-byte: its original `.sf2` is not available.
* The 4 095-node arena recycling path of the symbol coder (spec §2) is
  implemented from the disassembly but not exercised: the largest metadata
  block available (`Musyng`'s `pdta`) creates 1 479 nodes.

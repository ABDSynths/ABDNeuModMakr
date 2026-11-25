# SFPack `.sfpack` — format specification

Reverse engineered from `SFPACK.EXE` v1.0.0.4 (Megota Software, 1999),
32-bit MSVC 6 build.

| item | value |
|---|---|
| file | `bin/SFPACK.EXE` |
| size | 184 320 bytes |
| SHA-256 | `60fc32812b5b2aef62680a0509168e39dc21a49b1937b2c7442ec15d3d69dd86` |
| PE | i386, ImageBase `0x400000`, EntryPoint `0x411A57`, linker 6.0 |
| sections | `.text` 0x1000/0x1832A, `.rdata` 0x1A000/0x3AD0, `.data` 0x1E000/0x1E48, `.rsrc` 0x20000/0xC460 |
| exports / COM | out-of-process server, ProgID `SFPack.Engine`, `SFPack.SF2File`, `SFPack.SFPackFile` |
| internal classes | `AVCStreamException`, `AVCStreamReadException`, `AVCStreamWriteException` (RTTI at `0x41E068`, `0x41E268`, `0x41E088`) |

The archive is **not** a generic byte compressor: it stores the RIFF metadata
lists and the PCM of every sample separately, each with its own coder, and it
re-synthesises a spec-conformant `.sf2` on unpack (hence the small size
differences the FAQ mentions).

---

## 1. Container

All integers are little endian, no alignment.

```c
struct SfPackHeader {           /* 16 bytes */
    char     magic[4];          /* "SFPK" (0x4B504653)            */
    uint16_t version;           /* 0x0100 == 1.0                  */
    uint16_t flags;             /* see below                      */
    uint32_t original_size;     /* unpacked .sf2 size in bytes    */
    uint32_t check;             /* password check word, 0 if none */
};
```

`flags`

| bit | mask | meaning |
|---|---|---|
| 0 | 0x0001 | text attachment follows the header |
| 1 | 0x0002 | license attachment follows the header |
| 2 | 0x0004 | password protected (`check` valid, sample area XOR-ed) |
| 3 | 0x0008 | packed by the freeware (non commercial) build |

Both archives shipped with this repository use `flags = 0x0008`.

### 1.1 attachments (`flags & 3`)

Each attachment is one symbol-coded string (§2), prefixed by two dwords:

```c
uint32_t block_size;   /* 4 + number of coded bytes */
uint32_t length;       /* decoded string length     */
uint8_t  coded[block_size - 4];
```

Order: license first (`0x0002`), then text (`0x0001`) — see `0x408121`.

### 1.2 meta-data blocks

Up to two blocks follow, `INFO` then `pdta`:

```c
struct SfPackBlock {
    uint32_t block_size;   /* 8 + len(coded)                     */
    char     ident[4];     /* "INFO" or "pdta"                   */
    uint32_t raw_size;     /* decompressed payload length        */
    uint8_t  coded[block_size - 8];
};
```

The decoded payload is the **content** of the corresponding RIFF `LIST`
(that is, `LIST`'s size minus the 4 fourcc bytes): for `INFO` the payload is
`ifil`/`isng`/`INAM`… concatenated, for `pdta` it is
`phdr`/`pbag`/`pmod`/`pgen`/`inst`/`ibag`/`imod`/`igen`/`shdr` concatenated.
The block sequence ends at the first 4-byte tag that is neither `INFO` nor
`pdta` (that position is the sample area).

### 1.3 sample area

```c
uint32_t area_size;         /* bytes of coded audio               */
uint8_t  audio[area_size];
uint32_t table_bytes;       /* == sample_count * 4                */
uint32_t offsets[sample_count];   /* absolute file offsets, ascending */
```

`offsets` has no terminator in the file: sample *i* occupies
`[offsets[i], offsets[i+1])` and the last one ends at the position of
`table_bytes` (read code `0x408121` appends this sentinel itself). A sample
whose `shdr` type byte (`0x19` of the 46-byte record) has bit `0x80` set is a
ROM/unsupported sample and has no audio stream. The reference decoder has no
special case for them; no archive containing one was available.

---

## 2. Meta-data coder (adaptive prefix tree)

Used for `INFO`, `pdta` and the attachments. Implemented at
`0x404AA4`…`0x404D69`, driven by `0x409353` (read) and `0x4094B8` (write).

Plain MSB-first bit packing over bytes (`0x4048C3` write / `0x404927` read):
bits accumulate in a 32-bit register, the top byte is flushed first, the final
partial byte is zero padded.

State:

```
arena[4096] of {u32 index; u32 symbol; i32 left; i32 right;}   /* 16 bytes */
next_free = 256      code_bits = 9
symbols[]  sym_count  sym_pos  code  prev
```

Initialisation (`0x404AA4`): nodes `0..255` get `index = symbol = i`; on a
re-initialisation only `left`/`right` are cleared, then
`next_free = 256`, `code_bits = 9`.

Decoding one symbol (`0x404CC7`):

```
if sym_count != 0:
    if next_free == 4095 and sym_pos == sym_count:      # arena exhausted
        reset()                                         # 0x404aa4
        code = read_bits(code_bits); prev = code        # 0x404d26: no insert
        rebuild()
    elif sym_pos == sym_count:                          # need a new prefix
        code = read_bits(code_bits)          # 9,10,11,12 bits
        if code > 4096: error
        rebuild()                            # in-order walk -> symbols[]
        insert()                             # new node: symbol=symbols[0],
                                             #           left=prev
        prev = code
    return symbols[sym_pos++]

code = read_bits(code_bits); prev = code
rebuild()
return symbols[sym_pos++]
```

`rebuild()` (`0x404C41`): clear `sym_count`/`sym_pos`; if `code < next_free`
walk the subtree rooted at node `code` in order (left, self) collecting the
`symbol` fields; otherwise walk the subtree of `prev` and append the previous
head symbol (`symbols[0]`).

`insert()` (`0x404C88`): node `next_free` gets `symbol = symbols[0]`,
`left = prev` and `right = null`; it is **not** attached to any parent;
`next_free++`. The width grows when `next_free + 1 == 1 << code_bits`: the
decoder tests one node earlier than the encoder (`0x404B44` tests
`next_free == 1 << code_bits`) because its node counter lags by one. So 10
bits start at node 511, 11 at 1 023, 12 at 2 047, and since the arena recycles
at 4 095 a stream never needs more than 12 bits.

Arena recycling (`0x404d1b`): when `next_free` reaches 4095 and the current
list is exhausted, the decoder resets the model (`0x404aa4`) and then takes
the plain read path (`0x404d26`) — it reads a code, sets `prev` and rebuilds
*without* creating a node. The encoder recycles one node later, at
`next_free == 4096`. No archive available here grows that far (the largest,
`Musyng`'s `pdta`, stops at 1 479 nodes), so this path is derived from the
disassembly only.

Consequences worth knowing:

* a run of the same symbol costs **0 bits** (the encoder stays on its node),
* each new symbol costs `code_bits` (9..12) plus, on the first use inside the
  current node, one extra tree step,
* the model is self-synchronising and needs no table in the file,
* the code width grows with the node count (10 bits from node 511, 11 from
  1 023, 12 from 2 047), so a code is 9 to 12 bits wide and the model stays
  self-contained. The 709 KB `pdta` of `Musyng.sfpack` creates 1 479 nodes,
  reaches 11 bits and decodes to the last bit (2 911 128 of 2 911 128).

Note: the null child pointer is `0`, while node index `0` is a valid child —
a port must use a distinct sentinel (`-1`/`None`), otherwise nodes whose left
child is node 0 are lost.

---

## 3. Audio — `AVCStream`

Per sample, one self-contained stream (`0x401DE6` decode, `0x401D0A` encode).
"Audio Vector Compression" = block-adaptive LPC prediction over Rice-coded
residuals, followed by an integrator.

### 3.1 bit reader

`0x409BA7` allocates a buffer of 10 000 dwords (40 000 bytes) and refills it
from the archive. Bits are consumed from a 32-bit little-endian word starting
at bit 31 (`0x409C72`), i.e. the four file bytes `b0 b1 b2 b3` are read as
`b3, b2, b1, b0`, MSB first inside each byte.

### 3.2 codes

| code | primitive | meaning |
|---|---|---|
| `rice(k)` | `q = count of 0 bits before the next 1`, then `k` bits `r` | `(q << k) \| r` |
| `srice(k)` | `v = rice(k+1)` | zigzag: `v/2` if `v` even, else `~(v/2)` |
| `varint()` | `n = rice(2)`, then `rice(n)` | integers ≥ 0, 2-level |

`srice` is the signed residual coding; `varint` is used for the stream header
and for the block length.

### 3.3 stream syntax

```
block_len = varint            # 3..0x800 and > order (validated)
order     = varint            # predictor history, effective max(3, order)
seed      = varint            # bias = seed - 33000

repeat:
    op = rice(2)
    op = 0..4  : sample block, predictor = op
                 k     = rice(3)              residual bit width
                 if op == 4:
                     n     = rice(3)          coefficient count (16-entry buffer)
                     coef[i] = srice(5)       Q5 fixed point
                 residual[i] = srice(k)
    op = 5     : integrator = rice(0)         0 = first order, 1 = second
    op = 6     : shift      = rice(2)         left shift applied before integration
    op = 7     : silent block of block_len samples, no payload
    op = 8     : block_len  = varint
    op = 9     : end of stream
```

State carried between blocks: `bias` (integrator accumulator), `shift`,
`integrator`, and the predictor history (the last `max(3,order)` samples **in
the pre-integration domain**).

### 3.4 predictors

With `x` the reconstructed value at index `i` (history included, so `x[-1]` is
the last sample of the previous block):

| op | prediction for `x[i]` |
|---|---|
| 0 | `0` (raw) |
| 1 | `x[i-1]` (first difference) |
| 2 | `2*x[i-1] - x[i-2]` (second difference) |
| 3 | `3*(x[i-1] - x[i-2]) + x[i-3]` |
| 4 | `(0x20 + Σ coef[j] * x[i-1-j]) >> 5` (Q5 LPC; 16-entry buffer) |

`x[i] = prediction + srice(k)`.

### 3.5 block post-processing (in this order)

1. history for the next block: the block's raw (pre-integration) tail,
2. `v <<= shift` for every sample of the block,
3. integrator,
   * order 0: `v[i] += bias ; bias = v[i]`
   * order 1: `v[i] += v[i-1] ; v[i] += bias ; bias = v[i]`
4. samples are stored as signed 16-bit little endian (wraparound, not
   saturation).

`bias` starts at `seed - 33000`; for a ramp starting at −32768 the header
therefore carries `seed = 232`.

### 3.6 observed usage

Statistics over the test archives (all packed at *maximum*):

| file | stream header | ops |
|---|---|---|
| ramp | block 1024, order 64 | `shift=6`, 4×`op4` (`ncoef` 0/1), `len=1023` |
| sine | block 1024, order 64 | 4×`op4` (`k`=1, `ncoef`=1) |
| noise | block 1024, order 64 | 4×`op4` (`k` 13/14, `ncoef` 8..11) |
| mixed | block 1024, order 64 | `op4` ×3, `op7`, `shift=1` |
| big | block 1024, order 64 | 48×`op4`, 16×`op7`, `shift=2` |
| silence | block 1024, order 64 | 4×`op7` only |

The encoder only emits `op 4` and `op 7` for real material; ops 0–3 exist in
the decoder and are part of the format.

---

## 4. `.sf2` reconstruction

`0x408ADC` writes exactly:

```
RIFF <size> "sfbk"
    LIST <size> "INFO" <decoded INFO payload>
    LIST <size> "sdta" "smpl" <size> <PCM of sample 0><46 zero bytes>
                                    <PCM of sample 1><46 zero bytes> ...
    LIST <size> "pdta" <decoded pdta payload>
```

Every sample is followed by **46 zero bytes** (`0x2E`), matching the SoundFont
spec text quoted by the SFPack FAQ. The `shdr` records of the decoded `pdta`
are rewritten in place: `dwStart` becomes the new sample start and
`dwEnd`, `dwStartloop`, `dwEndloop` are shifted by the same delta
(`0x408ADC`).

The number of decoded frames per sample is `dwEnd - dwStart` (not `+1`), which
is why the unpacked file can be a couple of bytes shorter than the original —
the tool keeps the archive's own header values.

---

## 5. Password protection (`flags & 0x0004`)

Both derivations are plain 32-bit arithmetic on the password's bytes; the
Python model takes one byte per character, the low 8 bits of its code
(`ord(ch) & 0xFF`, no codepage):

```c
/* 0x4097E5 - stream key */
uint32_t key = 0;
for (i = 0; password[i]; i++)
    ((uint8_t*)&key)[i & 3] ^= ~password[i];

/* 0x409823 - header.check */
srand(key);                       /* MSVC CRT */
uint32_t check = 0;
for (i = 0; i < 20; i++) {        /* srand: state = seed
                                     rand : state = state*0x343FD + 0x269EC3
                                            return (state >> 16) & 0x7FFF */
    uint16_t r = rand();
    ((uint16_t*)&check)[i & 1] ^= r;
}
```

The flag protects the **sample data area only**:

```
0x00  magic, version, flags, original_size, check        (16 bytes)
0x10  attachment blocks (flags 0x0001 / 0x0002)          plain
      [u32 size][ident 4][u32 raw][coded ...]            plain
      [u32 areaSize]                                     plain
          areaSize bytes                                 <- XOR-ed
      [u32 tableBytes][u32 offsets[]]                    plain
```

The meta-data blocks and their symbol-coded payloads, the attachments and the
offset table are stored in the clear - only the audio blobs are encrypted.
The XOR is word aligned from the first byte of the area: every complete dword
becomes `dword ^ key`; a trailing partial word is left untouched (AVC blobs
are 4-aligned in practice).

*Status:* validated end to end against an archive written by the original
binary. `src/pack_encrypted.ps1` turns on *Preferences -> Compression ->
Encrypt SFPack Files*, answers the password box with `sfpack-re` and the
resulting archive carries `flags 0x000C` and `check 0x16FE0303`, exactly
`password_check("sfpack-re")` for `key 0x135D0D8A`. Decrypting it rebuilds the
`.sf2` that the binary itself extracts from the same archive, byte for byte
(`src/check_encrypted.py`).

A second archive written by the same binary with the 18-character password
`Muñoz-ÿ-2026-clave` (two 8-bit bytes, `0xF1` and `0xFF`) carries
`check 0x68E15FF0`, exactly `password_check` for `key 0x155091A1`, and also
decrypts to the binary's own extraction byte for byte. Because a Windows
command line cannot carry those bytes intact, `src/check_encrypted.py` takes the
password as `hex:4d75f16f7a2dff2d323032362d636c617665` (the bytes it contributes),
prints the derived `password_key` and `password_check` next to `header.check`,
and exits non-zero if either differs or if the rebuild stops matching the
binary's extraction. The same holds for the ASCII password: `sfpack-re` gives
`check 0x16FE0303` for `key 0x135D0D8A`.

*Which bytes a typed character becomes:* one byte per character, the low 8
bits of its UTF-16 code unit — no codepage transcoding. Typing a EURO sign
(U+20AC; `0x80` in Windows-1252, absent from Latin-1) produces `key 0x00000053`
and `check 0x7BF805B1`, i.e. byte `0xAC`, so Windows-1252 is ruled out. Over
U+0000..U+00FF the low byte is the byte a Latin-1 encoding would give — the
`0x80..0x9F` band included, where Latin-1 has C1 controls — which is why the
`Muñoz-ÿ-2026-clave` archive looks the same either way; above U+00FF Latin-1 has
no mapping and only the low byte is kept. `src/check_encrypted.py` asserts the
rule before it reads any archive, purely arithmetically:
`password_key("\u20ac")` equals `password_key("\xac")` and both differ from
`password_key("\x80")`.

*Empty password:* confirming the box with nothing in it does **not** encrypt
with `""`. Two archives packed that way (`pack_encrypted.ps1 -Password ""`, on
`t_ramp` and `t_sine`) carry `flags 0x0008` and `check 0` — no `FLAG_PASSWORD` at
all — and the `t_ramp` one is byte for byte the archive written with *Encrypt
SFPack Files* off. For reference, `password_key("")` is 0 and
`password_check("")` is `0x3D2713EE`; no archive seen so far carries either.
`parse()` still reads `""` as a password attempt (on a really encrypted archive
it is "wrong password") and only `None` means "not given"; with a key of 0 the
sample area is left exactly as stored, since XOR-ing it with zero is a no-op.

*Driving the password box:* the box exists before it accepts input. Pressing OK
with an empty password, or typing the instant the box appears, makes the binary
close without unpacking anything (no output file and no error dialog). That is
a GUI quirk, not a rule of the format: it is why `src/unpack_with_original.ps1`
sends *Go!* as `WM_COMMAND 1004` instead of a keystroke, and why the shared
`Send-Password` lets the dialog settle before typing and then confirms it
closed. A character whose low byte is a control code is eaten by the edit
control: typing `A`, EURO, U+201A, `Z` left only `Z`, because `0x1A` is Ctrl-Z
(undo) for an edit box. That is why a password is best kept to printable
characters.

---

## 6. Compression levels

`0x408ADC` selects a 3-dword parameter record from `0x41A6A4` by the
`SFPackTypeConst` value passed to `Pack()`:

| level | value | block size | order | 3rd field |
|---|---|---|---|---|
| `ptFast`    | 0 | 0x100 | 0x00 | 0x00 |
| `ptNormal`  | 1 | 0x400 | 0x10 | 0x05 |
| `ptMaximum` | 2 | 0x400 | 0x40 | 0x10 |

The block size ends up in the stream header (`block_len`), the order in
`order`; `maximum` therefore yields `block 1024 / order 64`, as observed.

---

## 7. Constant tables recovered from the binary

`0x41A3C0` (writer) and `0x41A6E4` (reader) — low-bit masks, indexed by bit
count:

```
0 1 3 7 F 1F 3F 7F FF 1FF 3FF 7FF FFF 1FFF 3FFF 7FFF
FFFF 1FFFF 3FFFF 7FFFF FFFFF 1FFFFF 3FFFFF 7FFFFF FFFFFF
1FFFFFF 3FFFFFF 7FFFFFF FFFFFFF 1FFFFFFF 3FFFFFFF 7FFFFFFF FFFFFFFF
```

`0x41A6A4` — compression level table (9 dwords, 3 per level):

```
0x00000100 0x00000000 0x00000000
0x00000400 0x00000010 0x00000005
0x00000400 0x00000040 0x00000010
```

Initial model: 256 nodes `{index = symbol = i, left = right = null}`,
`next_free = 256`, `code_bits = 9`, arena capacity 4096.

RTI names (`.rdata`): `.?AVCStreamException@@` @ `0x41E068`,
`.?AVCStreamWriteException@@` @ `0x41E088`,
`.?AVCStreamReadException@@` @ `0x41E268`.

There are **no static Huffman tables**: both coders are adaptive, nothing is
transmitted up-front beyond the parameters above.

---

## 8. Function map

| address | role |
|---|---|
| `0x401000` | AVC encoder object (blocks, history, analysis buffers) |
| `0x401571` | writes one block: mode, residuals, `k`, coefficients |
| `0x4017C6`…`0x401B2F` | predictor analysis (entropy estimate per order) |
| `0x401C70` | AVC decoder object (`block 0x100`, `8`) |
| `0x401D0A` | decode entry: header varints, block loop, terminator |
| `0x401DE6` | block decoder: ops 0–9, predictors, integrator |
| `0x402136` | `v <<= shift` |
| `0x402153` | emits `int16` samples to the SF2 stream |
| `0x404801` | buffered byte stream (40 000 bytes) |
| `0x4048C3` / `0x404927` | bit writer / bit reader (MSB first) |
| `0x404AA4` | symbol-coder reset |
| `0x404B20` | find a symbol along the current node's spine |
| `0x404B44` | attach the new node (encoder side) |
| `0x404B9F` | symbol encoder |
| `0x404C41` | rebuild symbol list (in-order) |
| `0x404C88` | create the new node (decoder side, never attached) |
| `0x404CC7` | symbol decoder |
| `0x409353` | decode attachment string |
| `0x4094B8` | encode attachment string |
| `0x4097E5` | password → XOR key |
| `0x409823` | password → header check word |
| `0x409BA7` | audio bit reader (10 000 dwords) |
| `0x409C72` | Rice code reader |
| `0x409D3F` | signed (zigzag) Rice code |
| `0x409D59` | two-level varint |
| `0x4080xx` | `SFPackFile` ctor/dtor, open |
| `0x408121` | `OpenSFPack`: header parse, block table, offsets |
| `0x40876B` | header writer / `Pack` driver |
| `0x408ADC` | writes `sdta` + `pdta`, per-sample decode, `shdr` fix-up |
| `0x40AA43` | writes a `LIST` chunk |
| `0x40AC5C` | reads a meta-data block |

---

## 9. Validation

The reference decoder was exercised on archives produced by the original
binary from synthesised soundfonts with known PCM:

| archive | frames | metadata | PCM |
|---|---|---|---|
| `t_ramp.sfpack` | 4 095 | INFO + pdta byte-exact | 0 mismatches |
| `t_silence.sfpack` | 4 095 | byte-exact | 0 mismatches |
| `t_sine.sfpack` | 4 095 | byte-exact | 0 mismatches |
| `t_noise.sfpack` | 4 095 | byte-exact | 0 mismatches |
| `t_mixed.sfpack` | 4 095 | byte-exact | 0 mismatches |
| `t_big.sfpack` | 65 535 | byte-exact | 0 mismatches |

The rebuilt `.sf2` carries exactly the same PCM and the same two metadata
lists as the original, and is 2 bytes shorter per sample because SFPack never
stores the last frame (`dwEnd - dwStart` frames are coded). The
drop is per `shdr`, so a stereo pair — two linked samples, `sampleType` `0x02`
and `0x04` — loses 2 bytes per channel and every following sample's `dwStart`
shifts down by one frame.
`src/validate.py` checks the PCM, both lists and that resulting size.

Running the original binary itself (`src/unpack_with_original.ps1` drives its
GUI) and diffing its output against `build_sf2()` gives **byte-identical**
files for all six fixtures, not just equal PCM:

```
t_big      131 574 = 131 574      t_noise     8 694 = 8 694
t_mixed      8 694 =   8 694      t_ramp      8 694 = 8 694
t_silence    8 696 =   8 696      t_sine      8 694 = 8 694
```

The real 600 MB `Musyng.sfpack` (7 700 samples) is verified structurally
rather than against an original `.sf2`: `INFO` decodes 184/184 bytes, `pdta`
709 436/709 436 symbols consuming the stream to the last bit, every `pdta`
sub-chunk is an exact multiple of its record size, and sample 0 decodes to
309 015 frames. The size model of §4 also reconciles with the header exactly
(`src/check_musyng.py`):

```
modelled .sf2   1 747 075 246
header.original_size  1 747 075 246   difference +0
smpl payload    1 746 365 570 bytes = 873 005 685 frames x 2 + 46 x 7 700
```

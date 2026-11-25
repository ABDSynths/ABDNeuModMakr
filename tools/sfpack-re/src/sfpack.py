"""Clean-room reference implementation of the SFPack (.sfpack) format.

Recovered by static reverse engineering of SFPACK.EXE v1.0.0.4 (Megota
Software, 1999), MSVC 6 build, plus black-box validation against archives
produced by the original binary.

Target addresses in comments refer to the analysed image (ImageBase 0x400000).

Container
---------
    struct SfPackHeader {          // 16 bytes, little endian
        char     magic[4];         // "SFPK"
        uint16_t version;          // 0x0100 == 1.0
        uint16_t flags;            // see FLAG_*
        uint32_t originalSize;     // unpacked .sf2 size in bytes
        uint32_t check;            // password check word (0 when unencrypted)
    };

    flags:
        0x0001  text attachment present
        0x0002  license attachment present
        0x0004  password protected (header.check valid, sample data XOR-crypted)
        0x0008  packed by the freeware (non commercial) build

    after the header, while a block id is INFO/pdta:
        uint32_t blockSize;    // size of everything that follows, minus this field
        char     id[4];        // "INFO" or "pdta"
        uint32_t rawSize;      // decompressed payload size
        uint8_t  coded[];      // blockSize - 8 bytes, symbol-coder stream

    sample area:
        uint32_t areaSize;     // bytes of coded audio that follow
        uint8_t  audio[areaSize];
        uint32_t tableBytes;   // == sampleCount * 4
        uint32_t offsets[sampleCount];  // absolute file offsets, ascending
        // end of file; last sample ends at (tableBytes field offset)
"""

from __future__ import annotations

import struct
from dataclasses import dataclass, field
from typing import List, Optional

MAGIC = b"SFPK"

FLAG_TEXT = 0x0001
FLAG_LICENSE = 0x0002
FLAG_PASSWORD = 0x0004
FLAG_FREEWARE = 0x0008

# The bias seed is stored as a non-negative integer offset by this constant
# (0x401de6: `bias = seed - 33000`).
BIAS_OFFSET = 33000

MAX_BLOCK = 0x800          # block length is validated against this
NODE_CAPACITY = 0x1000     # symbol coder arena size (0x8adc..: this+0x38)


class SfPackError(Exception):
    pass


# ---------------------------------------------------------------------------
# bit level primitives
# ---------------------------------------------------------------------------


class WordBitReader:
    """MSB-first bit reader over 32-bit little-endian words.

    SFPACK reads its audio stream through a buffer of uint32 words
    (0x409ba7/0x409c72): on x86 a 32-bit load of four file bytes yields the
    little-endian dword, and bits are consumed from bit 31 downwards, i.e.
    the bytes are effectively consumed as b3,b2,b1,b0, MSB first within each.
    """

    __slots__ = ("data", "pos", "word", "left")

    def __init__(self, data: bytes):
        self.data = data
        self.pos = 0
        self.word = 0
        self.left = 0

    def bit(self) -> int:
        if self.left == 0:
            if self.pos + 4 > len(self.data):
                raise SfPackError("AVC bitstream exhausted")
            self.word = int.from_bytes(self.data[self.pos:self.pos + 4], "little")
            self.pos += 4
            self.left = 32
        self.left -= 1
        return (self.word >> self.left) & 1

    def bits(self, n: int) -> int:
        v = 0
        for _ in range(n):
            v = (v << 1) | self.bit()
        return v

    def rice(self, k: int) -> int:
        """Unary quotient (zeros until a 1) + k remainder bits. (0x409c72)"""
        q = 0
        while self.bit() == 0:
            q += 1
        return (q << k) | self.bits(k) if k else q

    def srice(self, k: int) -> int:
        """Signed value: rice(k+1) with the LSB as sign. (0x409d3f)"""
        v = self.rice(k + 1)
        return (v >> 1) if (v & 1) == 0 else ~(v >> 1)

    def varint(self) -> int:
        """Two level integer: n = rice(2), value = rice(n). (0x409d59/0x41327)"""
        return self.rice(self.rice(2))


class ByteBitReader:
    """MSB-first bit reader used by the meta-data symbol coder (0x404927)."""

    __slots__ = ("data", "pos", "acc", "n")

    def __init__(self, data: bytes):
        self.data = data
        self.pos = 0
        self.acc = 0
        self.n = 0

    def read(self, bits: int) -> int:
        while self.n < bits:
            if self.pos >= len(self.data):
                raise SfPackError("symbol stream exhausted")
            self.acc = ((self.acc << 8) | self.data[self.pos]) & 0xFFFFFFFF
            self.pos += 1
            self.n += 8
        self.n -= bits
        v = (self.acc >> self.n) & ((1 << bits) - 1)
        self.acc &= (1 << self.n) - 1
        return v


# ---------------------------------------------------------------------------
# AVC (Audio Vector Compression) sample decoder -- 0x401de6
# ---------------------------------------------------------------------------


class AvcDecoder:
    """Decodes one sample (one 'AVCStream') into signed 16-bit PCM.

    Stream syntax (all fields are Rice codes with the parameter shown):

        blockLen  = varint            block length, 3..0x800
        order     = varint            predictor history length
        seed      = varint            bias = seed - 33000
        repeat:
            op    = rice(2)
              0..4 -> sample block with predictor `op`
                       k     = rice(3)          residual width
                       if op == 4: n = rice(3); coef[n] = srice(5)
                       residual i = srice(k)
              5    -> integration = rice(0)   0 = first order, 1 = second
              6    -> shift       = rice(2)   left shift before integration
              7    -> silent block of blockLen samples (no payload)
              8    -> blockLen    = varint
              9    -> end of stream
    """

    def __init__(self, data: bytes):
        self.br = WordBitReader(data)

    def decode(self) -> List[int]:
        br = self.br
        block_len = br.varint()
        order = br.varint()
        bias = br.varint() - BIAS_OFFSET
        if block_len > MAX_BLOCK:
            raise SfPackError(f"block length {block_len} exceeds 0x800")
        if block_len <= order:
            raise SfPackError("invalid block length/order relation")

        hist_n = max(3, order)
        hist = [0] * hist_n
        out: List[int] = []
        shift = 0
        integration = 0

        while True:
            op = br.rice(2)
            if op == 9:
                break
            if op == 5:
                integration = br.rice(0)
                continue
            if op == 6:
                shift = br.rice(2)
                continue
            if op == 8:
                block_len = br.varint()
                if block_len > MAX_BLOCK:
                    raise SfPackError("block length out of range")
                continue

            if op == 7:
                blk = [0] * block_len
            else:
                k = br.rice(3)
                coefs = [br.srice(5) for _ in range(br.rice(3))] if op == 4 else []
                blk = self._decode_block(op, k, block_len, hist, coefs)

            # 0x402158: keep predictor history (pre integration domain)
            hist[:] = (hist + blk)[-hist_n:]
            # 0x402136: left shift
            if shift:
                blk = [v << shift for v in blk]
            # 0x402153: integrator
            if integration == 0:
                for i in range(len(blk)):
                    blk[i] += bias
                    bias = blk[i]
            elif integration == 1:
                for i in range(len(blk)):
                    blk[i] += blk[i - 1] if i else 0
                    blk[i] += bias
                    bias = blk[i]
            else:
                raise SfPackError(f"unknown integrator {integration}")
            out.extend(blk)

        # 0x402153 writes int16 samples; emulate the 16-bit wrap
        return [((v + 0x8000) & 0xFFFF) - 0x8000 for v in out]

    def _decode_block(self, mode: int, k: int, n: int, hist: List[int],
                      coefs: List[int]) -> List[int]:
        """Decode `n` residuals with predictor `mode`; `hist` is pre block."""
        br = self.br
        full = list(hist)      # history and the samples decoded so far
        blk: List[int] = []
        for _ in range(n):
            if mode == 0:
                pred = 0
            elif mode == 1:
                pred = full[-1]
            elif mode == 2:
                pred = 2 * full[-1] - full[-2]
            elif mode == 3:
                pred = 3 * (full[-1] - full[-2]) + full[-3]
            else:
                acc = 0x20
                for j, coef in enumerate(coefs, 1):
                    acc += coef * full[-j]
                pred = acc >> 5
            value = pred + br.srice(k)
            blk.append(value)
            full.append(value)
        return blk


# ---------------------------------------------------------------------------
# meta-data symbol coder -- adaptive prefix tree (0x404aa4..0x404d69)
# ---------------------------------------------------------------------------


class SymbolDecoder:
    """Adaptive prefix coder used for the INFO/pdta payloads and attachments.

    Nodes live in a 4096-entry arena of 16-byte records:
        +0 index, +4 symbol, +8 left child, +0xc right child
    Nodes 0..255 start as the alphabet, every seen symbol adds one node whose
    left child is the previously used node.  The transmitted code is the arena
    index of the current node in `code_bits` bits; consecutive repetitions of
    the same symbol cost nothing because the encoder stays on that node.
    """

    __slots__ = ("br", "nodes", "next_free", "code_bits", "symbols",
                 "sym_count", "sym_pos", "code", "prev")

    NULL = -1  # the binary uses pointer 0; node index 0 is a valid child

    def __init__(self, data: bytes):
        self.br = ByteBitReader(data)
        self.nodes = [[0, 0, self.NULL, self.NULL] for _ in range(NODE_CAPACITY)]
        for i in range(256):
            self.nodes[i][0] = i
            self.nodes[i][1] = i
        self.next_free = 256
        self.code_bits = 9
        self.symbols: List[int] = []
        self.sym_count = 0
        self.sym_pos = 0
        self.code = 0
        self.prev = 0

    def _reset(self) -> None:
        for nd in self.nodes:
            nd[2] = self.NULL
            nd[3] = self.NULL
        self.next_free = 256
        self.code_bits = 9

    def _emit(self, sym: int) -> None:
        if self.sym_count > NODE_CAPACITY:
            # a node can never be reached twice: the tree has a cycle, which
            # means the model desynchronised from the stream
            raise SfPackError("symbol model desync (cyclic node list)")
        if self.sym_count < len(self.symbols):
            self.symbols[self.sym_count] = sym
        else:
            self.symbols.append(sym)
        self.sym_count += 1

    def _traverse(self, root: int) -> None:
        """Iterative in-order walk (real archives build very deep spines)."""
        stack: List[int] = []
        node = root if root >= 0 else None
        hops = 0
        while stack or node is not None:
            while node is not None:
                hops += 1
                if hops > NODE_CAPACITY:
                    raise SfPackError("symbol model desync (cyclic left chain)")
                stack.append(node)
                child = self.nodes[node][2]
                node = child if child >= 0 else None
            node = stack.pop()
            self._emit(self.nodes[node][1])
            child = self.nodes[node][3]
            node = child if child >= 0 else None

    def _rebuild(self) -> None:
        first = self.symbols[0] if self.symbols else 0
        self.sym_count = 0
        self.sym_pos = 0
        if self.code < self.next_free:
            self._traverse(self.code)
        else:
            # code addresses the node that is about to be created: the list is
            # the previous node's in-order list plus the old head symbol
            self._traverse(self.prev)
            if self.sym_count < len(self.symbols):
                self.symbols[self.sym_count] = first
            else:
                self.symbols.append(first)
            self.sym_count += 1

    def _insert(self) -> None:
        idx = self.next_free
        if self.prev == idx:
            raise SfPackError("symbol model desync (self-referential node)")
        self.next_free += 1
        nd = self.nodes[idx]
        nd[0] = idx
        nd[1] = self.symbols[0] if self.symbols else 0
        nd[2] = self.prev          # left child = previously used node
        nd[3] = self.NULL
        if self.next_free + 1 == (1 << self.code_bits):
            self.code_bits += 1

    def get(self) -> int:
        if self.sym_count != 0:
            if self.next_free == NODE_CAPACITY - 1 and self.sym_pos == self.sym_count:
                # arena exhausted: 0x404d1b resets and then takes the plain read
                # path (0x404d26), which does not create a node
                self._reset()
                self.code = self.br.read(self.code_bits)
                self.prev = self.code
                self._rebuild()
            elif self.sym_pos == self.sym_count:
                self.code = self.br.read(self.code_bits)
                if self.code > NODE_CAPACITY:
                    raise SfPackError("bad symbol code")
                self._rebuild()
                self._insert()
                self.prev = self.code
        else:
            self.code = self.br.read(self.code_bits)
            self.prev = self.code
            self._rebuild()
        s = self.symbols[self.sym_pos]
        self.sym_pos += 1
        return s

    def read_bytes(self, n: int) -> bytes:
        return bytes(self.get() & 0xFF for _ in range(n))


# ---------------------------------------------------------------------------
# container
# ---------------------------------------------------------------------------


@dataclass
class Header:
    magic: bytes
    version: int
    flags: int
    original_size: int
    check: int


@dataclass
class Block:
    ident: bytes
    raw_size: int
    data: bytes          # decompressed payload


@dataclass
class SfPackFile:
    header: Header
    blocks: List[Block] = field(default_factory=list)
    samples: List[List[int]] = field(default_factory=list)
    text: Optional[str] = None
    license: Optional[str] = None
    offsets: List[int] = field(default_factory=list)

    @property
    def info(self) -> bytes:
        for b in self.blocks:
            if b.ident == b"INFO":
                return b.data
        return b""

    @property
    def pdta(self) -> bytes:
        for b in self.blocks:
            if b.ident == b"pdta":
                return b.data
        return b""


def xor_words(data: bytes, key: int, start: int, size: int) -> bytes:
    """XOR `size` bytes at `start` with the 32-bit key, word aligned.

    Encryption covers only the sample data area (the `[u32 size]` payload
    that follows the block table): the INFO/pdta symbol streams and the
    offset table are stored in the clear, as the archive written by the
    original tool shows. A trailing partial word is left untouched.
    """
    out = bytearray(data)
    k = struct.pack("<I", key & 0xFFFFFFFF)
    for i in range(start, start + (size & ~3), 4):
        out[i] ^= k[0]
        out[i + 1] ^= k[1]
        out[i + 2] ^= k[2]
        out[i + 3] ^= k[3]
    return bytes(out)


def password_key(password: str) -> int:
    """0x4097e5: key bytes start at 0 and are XORed with ~byte[i & 3].

    The binary keeps one byte per typed character: the low 8 bits of its
    UTF-16 code unit. It never transcodes to a codepage, so a EURO sign
    (U+20AC) reaches the key as 0xAC and not as Windows-1252's 0x80; over
    U+0000..U+00FF that is the same byte a Latin-1 encoding would give.
    """
    key = 0
    for i, code in enumerate(ord(ch) & 0xFF for ch in password):
        key ^= ((~code) & 0xFF) << ((i & 3) * 8)
    return key


def password_check(password: str) -> int:
    """0x409823: value stored in header.check for a given password.

    srand(password_key(password)) then 20 draws of the MSVC CRT rand()
    (state = state * 0x343FD + 0x269EC3; value = (state >> 16) & 0x7FFF),
    each xor-ed into one of the two 16-bit halves of the 32-bit result.
    """
    state = password_key(password)
    v = 0
    for i in range(20):
        state = (state * 0x343FD + 0x269EC3) & 0xFFFFFFFF
        r = (state >> 16) & 0x7FFF
        v ^= r << (16 * (i & 1))
    return v & 0xFFFFFFFF


def parse_header(data: bytes) -> Header:
    if len(data) < 16:
        raise SfPackError("file too small")
    magic, version, flags, size, check = struct.unpack_from("<4sHHII", data, 0)
    if magic != MAGIC:
        raise SfPackError("not a SFPack archive")
    return Header(magic, version, flags, size, check)


def parse(data: bytes, password: Optional[str] = None,
          decode_audio: bool = True) -> SfPackFile:
    hdr = parse_header(data)
    key = 0
    if hdr.flags & FLAG_PASSWORD:
        # Only None means "no password was given". "" is not a special case:
        # the binary never writes an encrypted archive with an empty box (it
        # leaves flags 0x0008 and check 0), so "" is just an attempt that
        # fails the check word like any other wrong password.
        if password is None:
            raise SfPackError("archive is encrypted, password required")
        if password_check(password) != hdr.check:
            raise SfPackError("wrong password")
        key = password_key(password)

    pos = 16
    out = SfPackFile(hdr)

    # attachment strings: [u32 blockSize][u32 length][symbol coded bytes]
    for flag, attr in ((FLAG_LICENSE, "license"), (FLAG_TEXT, "text")):
        if hdr.flags & flag:
            size, length = struct.unpack_from("<II", data, pos)
            coded = data[pos + 8:pos + 4 + size]
            s = SymbolDecoder(coded).read_bytes(length).decode("latin-1")
            setattr(out, attr, s)
            pos += 4 + size

    while True:
        if pos + 12 > len(data):
            raise SfPackError("truncated block table")
        size = struct.unpack_from("<I", data, pos)[0]
        ident = data[pos + 4:pos + 8]
        if ident not in (b"INFO", b"pdta"):
            break
        raw = struct.unpack_from("<I", data, pos + 8)[0]
        coded = data[pos + 12:pos + 4 + size]
        payload = SymbolDecoder(coded).read_bytes(raw)
        out.blocks.append(Block(ident, raw, payload))
        pos += 4 + size

    area_size = struct.unpack_from("<I", data, pos)[0]
    area_start = pos + 4
    if key:
        data = xor_words(data, key, area_start, area_size)
    table_off = area_start + area_size
    table_bytes = struct.unpack_from("<I", data, table_off)[0]
    count = table_bytes // 4
    out.offsets = list(struct.unpack_from("<%dI" % count, data, table_off + 4))
    out.offsets.append(table_off)

    if decode_audio:
        for i in range(count):
            blob = data[out.offsets[i]:out.offsets[i + 1]]
            out.samples.append(AvcDecoder(blob).decode())
    return out


# ---------------------------------------------------------------------------
# SF2 reconstruction (0x408adc writes exactly this layout)
# ---------------------------------------------------------------------------


def chunk(cid: bytes, payload: bytes) -> bytes:
    """RIFF chunk: id, u32 size, payload, padded to an even length."""
    pad = b"\x00" if len(payload) & 1 else b""
    return cid + struct.pack("<I", len(payload)) + payload + pad


def list_chunk(kind: bytes, payload: bytes) -> bytes:
    """RIFF LIST chunk of the given kind (`sfbk`, `INFO`, `sdta`, `pdta`)."""
    return chunk(b"LIST", kind + payload)


def list_payload(data: bytes, kind: bytes) -> bytes:
    """Payload of the first `LIST <kind>` in a RIFF file."""
    pos = data.find(kind)
    while pos >= 0:
        if pos >= 8 and data[pos - 8:pos - 4] == b"LIST":
            size = struct.unpack_from("<I", data, pos - 4)[0]
            return data[pos + 4:pos + size]   # LIST size counts its own fourcc
        pos = data.find(kind, pos + 4)
    raise SfPackError(f"no LIST {kind!r}")


SHDR_SIZE = 46
SAMPLE_PAD = 46  # FAQ: SFPack writes 46 zero bytes after every sample


def _pdta_entries(pdta_payload: bytes):
    """Yield (id, offset, size) of every sub chunk inside a pdta payload."""
    pos = 0
    while pos + 8 <= len(pdta_payload):
        cid = pdta_payload[pos:pos + 4]
        size = struct.unpack_from("<I", pdta_payload, pos + 4)[0]
        yield cid, pos + 8, size
        pos += 8 + size + (size & 1)


def build_sf2(info: bytes, pdta: bytes, samples: List[List[int]]) -> bytes:
    """Rebuild a .sf2 from the decompressed chunks and decoded PCM.

    The pdta payload stored in the archive still carries the packed sample
    offsets; they are rewritten for the unpacked layout, and 46 pad bytes are
    appended after every sample inside sdta exactly like the original tool.
    """
    pdta = bytearray(pdta)

    # locate shdr inside the pdta payload
    shdr_off = None
    for cid, off, size in _pdta_entries(pdta):
        if cid == b"shdr":
            shdr_off = off
            break
    if shdr_off is None:
        raise SfPackError("pdta payload without shdr")

    smpl = bytearray()
    cursor = 0
    for i, pcm in enumerate(samples):
        start = cursor
        smpl += struct.pack("<%dh" % len(pcm), *pcm)
        smpl += b"\x00" * SAMPLE_PAD
        cursor += len(pcm) + SAMPLE_PAD // 2
        # rewrite the sample header entry: start/end keep their relative loop
        rec = shdr_off + i * SHDR_SIZE + 20  # skip the 20 byte sample name
        if rec + 16 <= len(pdta):
            dw_start, dw_end, dw_loop, dw_loop_end = struct.unpack_from("<IIII", pdta, rec)
            delta = start - dw_start
            struct.pack_into("<IIII", pdta, rec,
                             start, dw_end + delta, dw_loop + delta, dw_loop_end + delta)

    sdta = list_chunk(b"sdta", chunk(b"smpl", bytes(smpl)))
    body = b"sfbk" + list_chunk(b"INFO", info) + sdta + list_chunk(b"pdta", bytes(pdta))
    return b"RIFF" + struct.pack("<I", len(body)) + body


# ---------------------------------------------------------------------------
# tiny CLI
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    import sys

    if len(sys.argv) < 2:
        print("usage: sfpack.py <archive.sfpack> [out.sf2] [password]")
        raise SystemExit(2)
    src = sys.argv[1]
    dst = sys.argv[2] if len(sys.argv) > 2 else src.rsplit(".", 1)[0] + ".sf2"
    pwd = sys.argv[3] if len(sys.argv) > 3 else None
    raw = open(src, "rb").read()
    arc = parse(raw, password=pwd)
    print(f"version {arc.header.version >> 8}.{arc.header.version & 0xFF} "
          f"flags 0x{arc.header.flags:04x} originalSize {arc.header.original_size}")
    for b in arc.blocks:
        print(f"  block {b.ident.decode()} raw={b.raw_size}")
    print(f"  samples={len(arc.samples)} "
          f"frames={sum(len(s) for s in arc.samples)}")
    blob = build_sf2(arc.info, arc.pdta, arc.samples)
    open(dst, "wb").write(blob)
    print(f"wrote {dst}: {len(blob)} bytes "
          f"(expected {arc.header.original_size})")

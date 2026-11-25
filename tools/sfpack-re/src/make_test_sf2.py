"""Build minimal but spec-shaped SF2 test files for SFPack experiments.

Creates RIFF/sfbk with INFO, sdta(smpl, 16-bit PCM, 46-byte pad), pdta
(phdr/pbag/pmod/pgen/inst/ibag/imod/igen/shdr) so SFPACK accepts it.

Usage: python tools/sfpack-re/src/make_test_sf2.py out.sf2 [pattern]
pattern: ramp | noise | sine | mixed | silence | stereo
"""
import math
import random
import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from sfpack import SAMPLE_PAD, chunk, list_chunk


def gen(pattern, n=4096):
    out = []
    rnd = random.Random(1234)
    for i in range(n):
        if pattern == "ramp":
            v = ((i * 64) % 65536) - 32768
        elif pattern == "noise":
            v = rnd.randint(-32768, 32767)
        elif pattern == "sine":
            v = int(22000 * math.sin(2 * math.pi * 3 * i / n))
        elif pattern == "silence":
            v = 0
        elif pattern == "mixed":
            if i < n // 4:
                v = 0
            elif i < n // 2:
                v = rnd.randint(-200, 200)
            elif i < 3 * n // 4:
                v = int(30000 * math.sin(2 * math.pi * 7 * i / n))
            else:
                v = ((i * 300) % 65536) - 32768
        else:
            v = 0
        out.append(max(-32768, min(32767, v)))
    return out


def build(samples, name="TEST"):
    # INFO
    info = list_chunk(
        b"INFO",
        chunk(b"ifil", struct.pack("<HH", 2, 1))
        + chunk(b"isng", b"EMU8000\x00")
        + chunk(b"INAM", name.encode("latin-1") + b"\x00"),
    )

    # sdta: one sample (or interleaved stereo)
    pcm = b"".join(struct.pack("<h", s) for s in samples)
    smpl = chunk(b"smpl", pcm + b"\x00" * SAMPLE_PAD)
    sdta = list_chunk(b"sdta", smpl)

    # pdta records
    def phdr_rec(nm, preset, bank, bagidx):
        b = nm.ljust(20, b"\x00")
        return b + struct.pack("<HHHHIII", preset, bank, bagidx, 0, 0, 0, 0)

    phdr = phdr_rec(b"TEST", 0, 0, 0) + phdr_rec(b"EOP", 0, 0, 1)

    # pbag: one zone -> gen index 0, then terminal
    pbag = struct.pack("<HH", 0, 0) + struct.pack("<HH", 1, 0)
    pmod = struct.pack("<HHHHH", 0, 0, 0, 0, 0) + struct.pack("<HHHHH", 0, 0, 0, 0, 0)
    # pgen: instrument, then end
    pgen = struct.pack("<HH", 41, 0) + struct.pack("<HH", 0, 0)

    inst = b"INST".ljust(20, b"\x00") + struct.pack("<H", 0) + b"EOI".ljust(20, b"\x00") + struct.pack("<H", 1)
    ibag = struct.pack("<HH", 0, 0) + struct.pack("<HH", 1, 0)
    imod = b"\x00" * 10 + b"\x00" * 10
    igen = struct.pack("<HH", 43, 0) + struct.pack("<HH", 0, 0)

    n = len(samples)
    shdr = b"SM01".ljust(20, b"\x00") + struct.pack(
        "<IIIIIBbHH", 0, n - 1, 0, n - 1, 44100, 60, 0, 0, 1
    )
    shdr += b"EOS ".ljust(20, b"\x00") + struct.pack("<IIIIIBbHH", 0, 0, 0, 0, 0, 0, 0, 0, 0)

    pdta = list_chunk(
        b"pdta",
        chunk(b"phdr", phdr)
        + chunk(b"pbag", pbag)
        + chunk(b"pmod", pmod)
        + chunk(b"pgen", pgen)
        + chunk(b"inst", inst)
        + chunk(b"ibag", ibag)
        + chunk(b"imod", imod)
        + chunk(b"igen", igen)
        + chunk(b"shdr", shdr),
    )

    body = b"sfbk" + info + sdta + pdta
    return b"RIFF" + struct.pack("<I", len(body)) + body


def main():
    out = sys.argv[1]
    pattern = sys.argv[2] if len(sys.argv) > 2 else "mixed"
    n = int(sys.argv[3]) if len(sys.argv) > 3 else 4096
    samples = gen(pattern, n)
    blob = build(samples, pattern.upper())
    open(out, "wb").write(blob)
    print(f"wrote {out}: {len(blob)} bytes, {len(samples)} samples, pattern={pattern}")


if __name__ == "__main__":
    main()

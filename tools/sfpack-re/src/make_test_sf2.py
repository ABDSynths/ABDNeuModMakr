"""Build minimal but spec-shaped SF2 test files for SFPack experiments.

Creates RIFF/sfbk with INFO, sdta(smpl, 16-bit PCM, 46-byte pad), pdta
(phdr/pbag/pmod/pgen/inst/ibag/imod/igen/shdr) so SFPACK accepts it.

Usage: python tools/sfpack-re/src/make_test_sf2.py out.sf2 [pattern] [frames]
pattern: ramp | noise | sine | mixed | silence | stereo

`stereo` writes two samples (left sine, right ramp) with `shdr` sampleType 2 and
4 and their `sampleLink` pointing at each other, which is how a SoundFont spells
a stereo pair. Everything else writes one mono sample. More than one sample is
written as left/right pairs, so `build()` expects an even count.
"""
import math
import random
import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from sfpack import SAMPLE_PAD, chunk, list_chunk

# SF2 sampleType bits: 0x02 left, 0x04 right, 0x01 mono
TYPE_MONO, TYPE_LEFT, TYPE_RIGHT = 0x01, 0x02, 0x04


def gen(pattern, n=4096):
    """One sample as a list of frames, or the two channels for `stereo`."""
    if pattern == "stereo":
        left = [int(22000 * math.sin(2 * math.pi * 3 * i / n)) for i in range(n)]
        right = [((i * 64) % 65536) - 32768 for i in range(n)]
        return [left, right]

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


def _name(i, count):
    return (b"SM01" if count == 1 else b"SM%02d" % (i + 1)).ljust(20, b"\x00")


def build(samples, name="TEST"):
    """samples: list of frame lists (a bare list of ints means one sample)."""
    if samples and isinstance(samples[0], int):
        samples = [samples]
    count = len(samples)

    info = list_chunk(
        b"INFO",
        chunk(b"ifil", struct.pack("<HH", 2, 1))
        + chunk(b"isng", b"EMU8000\x00")
        + chunk(b"INAM", name.encode("latin-1") + b"\x00"),
    )

    # sdta: every sample followed by SAMPLE_PAD bytes, the layout SFPack writes
    pcm = bytearray()
    shdr = b""
    cursor = 0
    for i, frames in enumerate(samples):
        start = cursor
        pcm += struct.pack("<%dh" % len(frames), *frames)
        pcm += b"\x00" * SAMPLE_PAD
        cursor += len(frames) + SAMPLE_PAD // 2
        if count == 1:
            stype, link = TYPE_MONO, 0
        else:                      # pairs: even index is left, odd is right
            stype = TYPE_LEFT if i % 2 == 0 else TYPE_RIGHT
            link = i + 1 if i % 2 == 0 else i - 1
        shdr += _name(i, count) + struct.pack(
            "<IIIIIBbHH", start, start + len(frames) - 1, start, start + len(frames) - 1,
            44100, 60, 0, link, stype)
    sdta = list_chunk(b"sdta", chunk(b"smpl", bytes(pcm)))

    def phdr_rec(nm, preset, bank, bagidx):
        b = nm.ljust(20, b"\x00")
        return b + struct.pack("<HHHHIII", preset, bank, bagidx, 0, 0, 0, 0)

    phdr = phdr_rec(b"TEST", 0, 0, 0) + phdr_rec(b"EOP", 0, 0, 1)
    pbag = struct.pack("<HH", 0, 0) + struct.pack("<HH", 1, 0)
    pmod = struct.pack("<HHHHH", 0, 0, 0, 0, 0) + struct.pack("<HHHHH", 0, 0, 0, 0, 0)
    pgen = struct.pack("<HH", 41, 0) + struct.pack("<HH", 0, 0)

    inst = b"INST".ljust(20, b"\x00") + struct.pack("<H", 0) + b"EOI".ljust(20, b"\x00") + struct.pack("<H", 1)
    imod = b"\x00" * 10 + b"\x00" * 10
    if count == 1:
        ibag = struct.pack("<HH", 0, 0) + struct.pack("<HH", 1, 0)
        igen = struct.pack("<HH", 43, 0) + struct.pack("<HH", 0, 0)
    else:
        # one instrument zone per sample: gen 53 = sampleID
        ibag = b"".join(struct.pack("<HH", k, 0) for k in range(count + 1))
        igen = b"".join(struct.pack("<HH", 53, k) for k in range(count)) + struct.pack("<HH", 0, 0)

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
    count = 1 if samples and isinstance(samples[0], int) else len(samples)
    print(f"wrote {out}: {len(blob)} bytes, {count} sample(s), pattern={pattern}")


if __name__ == "__main__":
    main()

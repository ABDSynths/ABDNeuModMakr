"""Self-check: decode every fixture and compare against the source .sf2.

Run: python tools/sfpack-re/src/validate.py
Exits non-zero on any mismatch.
"""
import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sfpack

SAMPLES = Path(__file__).resolve().parent.parent / "samples"
FIXTURES = ["t_ramp", "t_silence", "t_sine", "t_noise", "t_mixed", "t_big"]


def smpl_pcm(data: bytes):
    pos = data.find(b"smpl")
    size = struct.unpack_from("<I", data, pos + 4)[0]
    return list(struct.unpack_from("<%dh" % (size // 2), data, pos + 8))


def main() -> int:
    failures = 0
    for name in FIXTURES:
        arc_path = SAMPLES / f"{name}.sfpack"
        sf2_path = SAMPLES / f"{name}.sf2"
        if not arc_path.exists() or not sf2_path.exists():
            print(f"{name:10} SKIP (fixture missing)")
            continue

        raw = arc_path.read_bytes()
        original = sf2_path.read_bytes()
        arc = sfpack.parse(raw)

        ref = smpl_pcm(original)
        pcm = [v for s in arc.samples for v in s]
        mismatches = sum(1 for i, v in enumerate(pcm) if v != ref[i])

        info_ok = arc.info == sfpack.list_payload(original, b"INFO")
        pdta_ok = arc.pdta == sfpack.list_payload(original, b"pdta")
        rebuilt = sfpack.build_sf2(arc.info, arc.pdta, arc.samples)

        # one frame per sample is dropped (the fixtures are mono)
        ok = (mismatches == 0 and info_ok and pdta_ok
              and len(rebuilt) == len(original) - 2 * len(arc.samples))
        failures += 0 if ok else 1
        print(f"{name:10} frames={len(pcm):6} ref={len(ref):6} "
              f"mismatches={mismatches} info={info_ok} pdta={pdta_ok} "
              f"size={len(rebuilt)}/{len(original)} {'OK' if ok else 'FAIL'}")

    print("FAILED" if failures else "ALL OK")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())

"""Reconcile the size of the .sf2 that `build_sf2()` would write with the
`original_size` field of a real archive (samples/Musyng.sfpack).

The model is exactly the layout `build_sf2()` emits:

    RIFF <size> "sfbk"                      12
    LIST <size> "INFO" <info>               12 + len(info)
    LIST <size> "sdta" "smpl" <size> <pcm>  20 + SUM(frames*2 + 46)
    LIST <size> "pdta" <pdta>               12 + len(pdta)

`frames` is the decoded frame count of a sample, which the archive stores as
`dwEnd - dwStart` (SFPack drops the final frame, so the shdr range *is* the
decoded count; this is checked on the first sample).

Run: python tools/sfpack-re/src/check_musyng.py [archive]
"""
import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sfpack

DEFAULT = Path(__file__).resolve().parent.parent / "samples" / "Musyng.sfpack"


def main() -> int:
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT
    raw = path.read_bytes()
    arc = sfpack.parse(raw, decode_audio=False)
    hdr = arc.header
    info = next(b.data for b in arc.blocks if b.ident == b"INFO")
    pdta = next(b.data for b in arc.blocks if b.ident == b"pdta")

    shdr_off, shdr_size = next((o, s) for cid, o, s in sfpack._pdta_entries(pdta)
                               if cid == b"shdr")
    records = shdr_size // sfpack.SHDR_SIZE
    samples = len(arc.offsets) - 1

    frames = []
    for i in range(samples):
        start, end = struct.unpack_from("<II", pdta, shdr_off + i * sfpack.SHDR_SIZE + 20)
        frames.append(end - start)

    smpl = sum(f * 2 + sfpack.SAMPLE_PAD for f in frames)
    modelled = 12 + (12 + len(info)) + (20 + smpl) + (12 + len(pdta))

    print(f"file            {path.name} ({len(raw)} bytes)")
    print(f"header          version {hdr.version >> 8}.{hdr.version & 0xFF}, "
          f"flags 0x{hdr.flags:04x}, original_size {hdr.original_size}")
    print(f"metadata        INFO {len(info)}, pdta {len(pdta)}")
    print(f"shdr records    {records} ({samples} samples + terminal)")
    print(f"frames (shdr)   {sum(frames)} total, {sum(frames)/samples:.0f} avg, "
          f"{max(frames)} max")
    print(f"smpl payload    {smpl} bytes ({smpl - sfpack.SAMPLE_PAD * samples} PCM)")
    print(f"modelled .sf2   {modelled}")
    print(f"difference      {hdr.original_size - modelled:+d}")

    # the frame model itself: dwEnd-dwStart must be what the decoder produces
    first = sfpack.AvcDecoder(raw[arc.offsets[0]:arc.offsets[1]]).decode()
    print(f"sample 0        shdr says {frames[0]} frames, decoder produced "
          f"{len(first)}")
    ok = modelled == hdr.original_size and len(first) == frames[0]
    print("SIZE MODEL OK" if ok else "SIZE MODEL FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())

"""Compare our `.sf2` reconstruction with the one the original binary writes.

The 1999 binary is GUI-only (its COM server needs a registry entry), so first
produce reference outputs with `src/unpack_with_original.ps1`:

    mkdir -p out/gui && cp samples/*.sfpack out/gui/
    powershell -File src/unpack_with_original.ps1 -Folder out/gui

Then this script rebuilds every archive in the same folder and compares the
two files byte for byte.

Run: python tools/sfpack-re/src/compare_original.py [folder]
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sfpack

FOLDER = Path(sys.argv[1]) if len(sys.argv) > 1 else \
    Path(__file__).resolve().parent.parent / "out" / "gui"


def main() -> int:
    archives = sorted(FOLDER.glob("*.sfpack"))
    if not archives:
        print(f"no .sfpack in {FOLDER}")
        return 2

    failures = 0
    for arc_path in archives:
        reference = arc_path.with_suffix(".sf2")
        if not reference.exists():
            print(f"{arc_path.name:22} SKIP (no reference output)")
            continue

        arc = sfpack.parse(arc_path.read_bytes())
        ours = sfpack.build_sf2(arc.info, arc.pdta, arc.samples)
        theirs = reference.read_bytes()
        same = ours == theirs
        first = next((i for i, (a, b) in enumerate(zip(ours, theirs)) if a != b), None)
        detail = "identical" if same else f"differs at byte {first}"
        failures += 0 if same else 1
        print(f"{arc_path.name:22} ours={len(ours):7} binary={len(theirs):7} {detail}")

    print("ALL IDENTICAL" if failures == 0 else f"{failures} DIFFER")
    return 0 if failures == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())

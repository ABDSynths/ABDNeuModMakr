"""Validate the password branch against an archive made by the original tool.

`src/pack_encrypted.ps1` drives SFPACK.EXE to write `out/enc/t_ramp.sfpack`
with a known password; this script checks the model against it:

  * header flags carry FLAG_PASSWORD and header.check is non-zero
  * password_key()/password_check() reproduce header.check bit for bit
  * a missing or wrong password is rejected by the check word, while "" is a
    password attempt (see `check_empty_password_model`)
  * the archive decodes and rebuilds the same .sf2 the binary extracts

The binary's own extraction is produced by

    powershell -File src/unpack_with_original.ps1 -Folder out/enc-ref

Another archive can be checked against its own reference:

    python src/check_encrypted.py <archive> <reference> [password]

A password with 8-bit characters cannot travel through the command line
reliably, so it is given as `hex:<Latin-1 bytes>` (the model encodes the
password as Latin-1).
"""
import pathlib
import struct
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import sfpack

PASSWORD = "sfpack-re"
DEFAULT_ARCHIVE = pathlib.Path("out/enc/t_ramp.sfpack")
DEFAULT_REFERENCE = pathlib.Path("out/enc-ref/t_ramp.sf2")


def check_empty_password_model() -> bool:
    """Exercise the `password == ""` branch.

    The binary never writes an archive encrypted with "": confirming the box
    empty leaves the file in the clear (flags 0x0008, check 0). The model still
    accepts "", and with key 0 the sample area is read exactly as stored, so a
    plain archive carrying FLAG_PASSWORD plus `password_check("")` must come
    back byte-identical. Synthetic on purpose: no such archive exists to
    validate against, this only proves the branch works.
    """
    plain = pathlib.Path("out/gui/t_ramp.sfpack")
    reference = pathlib.Path("out/gui/t_ramp.sf2")
    if not (plain.exists() and reference.exists()):
        print("empty password   -> skipped (no plain archive under out/gui)")
        return True

    data = bytearray(plain.read_bytes())
    struct.pack_into("<H", data, 6,
                     struct.unpack_from("<H", data, 6)[0] | sfpack.FLAG_PASSWORD)
    struct.pack_into("<I", data, 12, sfpack.password_check(""))

    missing = None
    try:
        sfpack.parse(bytes(data), password=None)
    except sfpack.SfPackError as exc:
        missing = str(exc)
    arc = sfpack.parse(bytes(data), password="")
    blob = sfpack.build_sf2(arc.info, arc.pdta, arc.samples)
    same = blob == reference.read_bytes()
    print(f"empty password   -> key 0x{sfpack.password_key(''):08X} "
          f"check 0x{sfpack.password_check(''):08X}  None -> {missing or 'accepted (!)'}")
    print(f"                   \"\" accepted, output {'==' if same else '!='} the plain reference")
    return missing is not None and same


def main(argv: list) -> int:
    archive = pathlib.Path(argv[0]) if len(argv) > 0 else DEFAULT_ARCHIVE
    reference = pathlib.Path(argv[1]) if len(argv) > 1 else DEFAULT_REFERENCE
    password = argv[2] if len(argv) > 2 else PASSWORD
    if password.startswith("hex:"):
        password = bytes.fromhex(password[4:]).decode("latin-1")
    shown = password if password.isascii() else "hex:" + password.encode("latin-1").hex()

    data = archive.read_bytes()
    hdr = sfpack.parse_header(data)
    ok = True

    print(f"archive        {archive} ({len(data)} bytes)")
    print(f"password       {shown} ({len(password)} chars)")
    print(f"flags          0x{hdr.flags:04X}  password={bool(hdr.flags & sfpack.FLAG_PASSWORD)}"
          f"  original_size={hdr.original_size}")
    print(f"header.check   0x{hdr.check:08X}")
    if not hdr.flags & sfpack.FLAG_PASSWORD:
        print("FAIL: archive is not password protected")
        return 1
    if hdr.check == 0:
        print("FAIL: check word is zero for an encrypted archive")
        ok = False

    key = sfpack.password_key(password)
    check = sfpack.password_check(password)
    print(f"password_key   -> 0x{key:08X}")
    print(f"password_check -> 0x{check:08X}  match={check == hdr.check}")
    if check != hdr.check:
        print("FAIL: password_check does not reproduce header.check")
        ok = False

    for label, pwd in (("no password", None), ("wrong password", "not-the-password")):
        try:
            sfpack.parse(data, password=pwd)
        except sfpack.SfPackError as exc:
            print(f"{label:<14} -> SfPackError({exc})")
        else:
            print(f"{label:<14} -> FAIL: accepted")
            ok = False

    arc = sfpack.parse(data, password=password)
    frames = sum(len(s) for s in arc.samples)
    info_size = len(arc.info)
    pdta_size = len(arc.pdta)
    print(f"decoded        INFO {info_size}  pdta {pdta_size}  "
          f"samples {len(arc.samples)}  frames {frames}")

    blob = sfpack.build_sf2(arc.info, arc.pdta, arc.samples)
    # SFPack never stores the last frame of each sample: 2 bytes per sample
    expected = hdr.original_size - 2 * len(arc.samples)
    print(f"rebuilt        {len(blob)} bytes (original_size {hdr.original_size}, "
          f"one frame dropped per sample)")
    if len(blob) != expected:
        print(f"FAIL: rebuilt size {len(blob)} != original_size - 2*samples ({expected})")
        ok = False

    if not reference.exists():
        print(f"FAIL: no binary reference at {reference}")
        return 1
    ref = reference.read_bytes()
    if blob == ref:
        print(f"reference      {len(ref)} bytes, byte identical")
    else:
        diff = sum(1 for a, b in zip(blob, ref) if a != b) + abs(len(blob) - len(ref))
        print(f"FAIL: {diff} bytes differ from the binary's extraction")
        ok = False

    ok = check_empty_password_model() and ok

    print("ENCRYPTION OK" if ok else "ENCRYPTION FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))

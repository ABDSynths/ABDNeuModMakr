"""PE triage for SFPACK.EXE (1999, Megota Software).

Dumps: headers, sections, imports (ordinal/name), exports, resources,
and ASCII/UTF-16LE strings with file offsets (for xref work).

Usage: python tools/sfpack-re/src/pe_triage.py <exe> <outdir>
"""
import hashlib
import json
import os
import sys

import pefile


def rva_to_off(pe, rva):
    for s in pe.sections:
        if s.VirtualAddress <= rva < s.VirtualAddress + max(s.Misc_VirtualSize, s.SizeOfRawData):
            return s.PointerToRawData + (rva - s.VirtualAddress)
    return None


def dump_headers(pe, out):
    out.append("=== HEADERS ===")
    out.append(f"Machine: 0x{pe.FILE_HEADER.Machine:04X}")
    out.append(f"TimeDateStamp: 0x{pe.FILE_HEADER.TimeDateStamp:08X}")
    out.append(f"Characteristics: 0x{pe.FILE_HEADER.Characteristics:04X}")
    out.append(f"Subsystem: {pe.OPTIONAL_HEADER.Subsystem}")
    out.append(f"ImageBase: 0x{pe.OPTIONAL_HEADER.ImageBase:08X}")
    out.append(f"AddressOfEntryPoint: 0x{pe.OPTIONAL_HEADER.AddressOfEntryPoint:08X}")
    out.append(f"SizeOfImage: 0x{pe.OPTIONAL_HEADER.SizeOfImage:X}")
    out.append(f"DllCharacteristics: 0x{pe.OPTIONAL_HEADER.DllCharacteristics:04X}")
    out.append(f"Linker: {pe.OPTIONAL_HEADER.MajorLinkerVersion}.{pe.OPTIONAL_HEADER.MinorLinkerVersion}")
    out.append(
        f"OS version: {pe.OPTIONAL_HEADER.MajorOperatingSystemVersion}."
        f"{pe.OPTIONAL_HEADER.MinorOperatingSystemVersion}"
    )
    out.append("")
    out.append("=== SECTIONS ===")
    out.append(f"{'name':10} {'vaddr':>10} {'vsize':>10} {'rawptr':>10} {'rawsize':>10} {'flags':>10}")
    for s in pe.sections:
        name = s.Name.rstrip(b"\x00").decode("latin-1")
        out.append(
            f"{name:10} 0x{s.VirtualAddress:08X} 0x{s.Misc_VirtualSize:08X} "
            f"0x{s.PointerToRawData:08X} 0x{s.SizeOfRawData:08X} 0x{s.Characteristics:08X}"
        )
    # overlay
    end = max(s.PointerToRawData + s.SizeOfRawData for s in pe.sections)
    if len(pe.__data__) > end:
        out.append(f"OVERLAY: {len(pe.__data__) - end} bytes at 0x{end:X}")
    out.append("")


def dump_imports(pe, out):
    out.append("=== IMPORTS ===")
    if not hasattr(pe, "DIRECTORY_ENTRY_IMPORT"):
        out.append("(none)")
        return
    for entry in pe.DIRECTORY_ENTRY_IMPORT:
        dll = entry.dll.decode("latin-1")
        funcs = []
        for imp in entry.imports:
            name = imp.name.decode("latin-1") if imp.name else f"ord_{imp.ordinal}"
            funcs.append((name, imp.address))
        out.append(f"-- {dll} ({len(funcs)})")
        for name, addr in funcs:
            out.append(f"   {name}  @ IAT 0x{addr:08X}")
    out.append("")


def dump_exports(pe, out):
    out.append("=== EXPORTS ===")
    if not hasattr(pe, "DIRECTORY_ENTRY_EXPORT"):
        out.append("(none)")
        return
    exp = pe.DIRECTORY_ENTRY_EXPORT
    out.append(f"Name: {exp.name.decode('latin-1') if exp.name else '(none)'}")
    for sym in exp.symbols:
        nm = sym.name.decode("latin-1") if sym.name else f"ord_{sym.ordinal}"
        out.append(f"   {nm}  RVA 0x{sym.address:08X}")
    out.append("")


def dump_resources(pe, out):
    out.append("=== RESOURCES ===")
    if not hasattr(pe, "DIRECTORY_ENTRY_RESOURCE"):
        out.append("(none)")
        return
    rows = []

    def walk(d, path):
        for e in d.entries:
            name = e.name.decode("latin-1") if e.name is not None else str(e.id)
            if hasattr(e, "directory"):
                walk(e.directory, path + [name])
            else:
                data = e.data.struct
                rows.append(
                    {
                        "path": "\\".join(path + [name]),
                        "rva": data.OffsetToData,
                        "size": data.Size,
                        "codepage": data.CodePage,
                        "off": rva_to_off(pe, data.OffsetToData),
                    }
                )

    walk(pe.DIRECTORY_ENTRY_RESOURCE, [])
    for r in rows:
        out.append(
            f"{r['path']:40} rva=0x{r['rva']:08X} size={r['size']:<8} cp={r['codepage']} off=0x{(r['off'] or 0):08X}"
        )
    out.append("")
    return rows


def dump_strings(data, minlen=4):
    ascii_hits = []
    i = 0
    n = len(data)
    while i < n:
        c = data[i]
        if 0x20 <= c < 0x7F:
            j = i
            while j < n and 0x20 <= data[j] < 0x7F:
                j += 1
            if j - i >= minlen:
                ascii_hits.append((i, data[i:j].decode("latin-1")))
            i = j
        else:
            i += 1
    utf16 = []
    i = 0
    while i < n - 1:
        if 0x20 <= data[i] < 0x7F and data[i + 1] == 0:
            j = i
            chars = []
            while j < n - 1 and 0x20 <= data[j] < 0x7F and data[j + 1] == 0:
                chars.append(chr(data[j]))
                j += 2
            if len(chars) >= minlen:
                utf16.append((i, "".join(chars)))
            i = j
        else:
            i += 1
    return ascii_hits, utf16


def main():
    exe = sys.argv[1]
    outdir = sys.argv[2] if len(sys.argv) > 2 else "tools/sfpack-re/out"
    os.makedirs(outdir, exist_ok=True)
    data = open(exe, "rb").read()
    pe = pefile.PE(exe, fast_load=False)

    out = []
    dump_headers(pe, out)
    dump_imports(pe, out)
    dump_exports(pe, out)
    res_rows = dump_resources(pe, out)

    with open(os.path.join(outdir, "pe_report.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(out))

    meta = {
        "file": os.path.basename(exe),
        "size": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
        "sections": [
            {
                "name": s.Name.rstrip(b"\x00").decode("latin-1"),
                "vaddr": s.VirtualAddress,
                "vsize": s.Misc_VirtualSize,
                "raw": s.PointerToRawData,
                "rawsize": s.SizeOfRawData,
            }
            for s in pe.sections
        ],
        "imports": {
            e.dll.decode("latin-1"): [
                (i.name.decode("latin-1") if i.name else f"ord_{i.ordinal}")
                for i in e.imports
            ]
            for e in getattr(pe, "DIRECTORY_ENTRY_IMPORT", [])
        },
        "resources": res_rows,
    }
    with open(os.path.join(outdir, "pe_meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=1)

    # resource payloads
    resdir = os.path.join(outdir, "resources")
    os.makedirs(resdir, exist_ok=True)
    for r in res_rows:
        if r["off"] is None:
            continue
        safe = r["path"].replace("\\", "_").replace("/", "_")
        blob = data[r["off"]: r["off"] + r["size"]]
        with open(os.path.join(resdir, f"{safe}.bin"), "wb") as f:
            f.write(blob)

    ascii_hits, utf16 = dump_strings(data)
    with open(os.path.join(outdir, "strings_ascii.txt"), "w", encoding="utf-8") as f:
        for off, s in ascii_hits:
            f.write(f"{off:08X} {s}\n")
    with open(os.path.join(outdir, "strings_utf16.txt"), "w", encoding="utf-8") as f:
        for off, s in utf16:
            f.write(f"{off:08X} {s}\n")

    print(f"OK: {len(ascii_hits)} ascii strings, {len(utf16)} utf16 strings, "
          f"{len(res_rows)} resources")
    print(f"Wrote {outdir}/pe_report.txt, pe_meta.json, strings_*.txt, resources/")


if __name__ == "__main__":
    main()

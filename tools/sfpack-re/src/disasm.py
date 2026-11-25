"""Linear disassembly + function discovery for SFPACK.EXE.

Produces:
  out/disasm.txt        - full listing (addr, bytes, mnemonic, operands, comments)
  out/functions.json    - detected function starts (prologue / call targets / exports)
  out/strings_map.json  - code refs to immediates inside data (string xrefs)

Usage: python tools/sfpack-re/src/disasm.py [exe] [outdir]
"""
import json
import os
import sys

import capstone
import pefile

EXE = sys.argv[1] if len(sys.argv) > 1 else "tools/sfpack-re/bin/SFPACK.EXE"
OUT = sys.argv[2] if len(sys.argv) > 2 else "tools/sfpack-re/out"


def load():
    pe = pefile.PE(EXE, fast_load=False)
    data = open(EXE, "rb").read()
    return pe, data


def sect_by_rva(pe, rva):
    for s in pe.sections:
        if s.VirtualAddress <= rva < s.VirtualAddress + max(s.Misc_VirtualSize, s.SizeOfRawData):
            return s
    return None


def rva2off(pe, rva):
    s = sect_by_rva(pe, rva)
    if s is None:
        return None
    off = s.PointerToRawData + (rva - s.VirtualAddress)
    if off < 0 or off >= len(pe.__data__):
        return None
    return off


def read_cstr(data, off, maxlen=256):
    end = data.find(b"\x00", off)
    if end < 0:
        end = min(len(data), off + maxlen)
    return data[off:end].decode("latin-1", "replace")


def main():
    pe, data = load()
    base = pe.OPTIONAL_HEADER.ImageBase
    text = next(s for s in pe.sections if s.Name.startswith(b".text"))

    md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
    md.detail = True
    md.skipdata = False

    tstart = base + text.VirtualAddress
    tcode = data[text.PointerToRawData: text.PointerToRawData + text.SizeOfRawData]

    lines = []
    func_starts = set()
    str_xrefs = []
    call_targets = {}
    insn_count = 0

    # pass 1: linear sweep
    insns = []
    for ins in md.disasm(tcode, tstart):
        insns.append(ins)
        if ins.mnemonic == "call" and ins.operands and ins.operands[0].type == capstone.x86.X86_OP_IMM:
            tgt = ins.operands[0].imm
            call_targets[tgt] = call_targets.get(tgt, 0) + 1

    for ins in insns:
        insn_count += 1
        # function prologues
        b = ins.bytes
        if ins.mnemonic in ("push", "sub", "mov", "enter", "and") and ins.address in call_targets:
            func_starts.add(ins.address)
        if b[:3] in (b"\x55\x8b\xec",) or (ins.mnemonic == "push" and ins.op_str == "ebp" and len(b) == 1):
            func_starts.add(ins.address)
        if len(b) >= 3 and b[0] == 0x53 and b[1] in (0x56, 0x57):
            func_starts.add(ins.address)
        # string refs: push imm32 that lands in a data section
        if ins.mnemonic == "push" and ins.operands and ins.operands[0].type == capstone.x86.X86_OP_IMM:
            imm = ins.operands[0].imm
            if base <= imm < base + pe.OPTIONAL_HEADER.SizeOfImage:
                sec = sect_by_rva(pe, imm - base)
                if sec is not None and not sec.Name.startswith(b".text"):
                    off = rva2off(pe, imm - base)
                    if off is not None:
                        s = read_cstr(data, off)
                        if len(s) >= 4 and all(0x20 <= ord(c) < 0x7F for c in s[:4]):
                            str_xrefs.append({"at": f"0x{ins.address:08X}", "ptr": f"0x{imm:08X}", "str": s})
        lines.append(
            f"0x{ins.address:08X}  {ins.bytes.hex():<24} {ins.mnemonic:<8} {ins.op_str}"
        )

    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "disasm.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    with open(os.path.join(OUT, "functions.json"), "w", encoding="utf-8") as f:
        json.dump(
            {
                "prologues": sorted(f"0x{a:08X}" for a in func_starts),
                "call_targets": {f"0x{k:08X}": v for k, v in sorted(call_targets.items())},
            },
            f,
            indent=0,
        )
    with open(os.path.join(OUT, "strings_map.json"), "w", encoding="utf-8") as f:
        json.dump(str_xrefs, f, indent=0)

    print(f"instructions: {insn_count}")
    print(f"prologue-ish function starts: {len(func_starts)}")
    print(f"call targets: {len(call_targets)}")
    print(f"string refs: {len(str_xrefs)}")
    print(f"wrote {OUT}/disasm.txt ({os.path.getsize(os.path.join(OUT,'disasm.txt'))} bytes)")


if __name__ == "__main__":
    main()

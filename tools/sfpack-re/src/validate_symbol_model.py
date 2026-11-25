"""Check the metadata symbol model against both oracles.

The coder (spec section 2) is an adaptive tree.  The one design choice that is
not obvious from the binary is what a decoder does with the node it creates
after reading a code: the *encoder* (`0x404b44`) links the new node into the
current node's spine, so the natural guess is to mirror that.  It is wrong --
linking makes every stream cyclic -- and this script is the evidence.

Variants: `walk` decides whether the in-order walk follows right children
(irrelevant without linking, since no node ever gets one) and `link` decides
whether the new node is attached to the current node ("code"), to the previous
one ("prev") or left alone ("none", what the reference decoder does).

Oracle A: samples/Musyng.sfpack -- INFO must yield all 184 symbols and pdta all
          709 436, from 148 / 363 891 coded bytes.
Oracle B: the six fixtures must decode INFO and pdta byte-exactly.

Run: python tools/sfpack-re/src/validate_symbol_model.py   (0 = pass)
"""
import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sfpack

SAMPLES = Path(__file__).resolve().parent.parent / "samples"
FIXTURES = ("t_ramp", "t_silence", "t_sine", "t_noise", "t_mixed", "t_big")
NULL = sfpack.SymbolDecoder.NULL


class VariantDecoder(sfpack.SymbolDecoder):
    """Reference decoder with one knob: how a new node is linked."""

    __slots__ = ("walk", "link")

    def __init__(self, data: bytes, walk: str, link: str):
        super().__init__(data)
        self.walk = walk          # "left" | "both"
        self.link = link          # "none" | "code" | "prev"

    def _traverse(self, root: int) -> None:
        stack, node, hops = [], (root if root >= 0 else None), 0
        while stack or node is not None:
            while node is not None:
                hops += 1
                if hops > sfpack.NODE_CAPACITY:
                    raise sfpack.SfPackError("cyclic node list")
                stack.append(node)
                child = self.nodes[node][2]
                node = child if child >= 0 else None
            node = stack.pop()
            self._emit(self.nodes[node][1])
            child = self.nodes[node][3] if self.walk == "both" else NULL
            node = child if child >= 0 else None

    def _spine_tail(self, idx: int):
        """Encoder `0x404b20`: start at the left child, follow the right chain."""
        cur, steps, seen = self.nodes[idx][2], 0, set()
        if cur < 0:
            return idx, 0
        while True:
            if cur in seen or steps > sfpack.NODE_CAPACITY:
                raise sfpack.SfPackError("cyclic spine")
            seen.add(cur)
            nxt = self.nodes[cur][3]
            if nxt < 0:
                return cur, 1
            cur = nxt
            steps += 1

    def _insert(self) -> None:
        super()._insert()               # node, symbol, left = previous node
        if self.link == "none":
            return
        idx = self.next_free - 1
        target = self.code if self.link == "code" else self.prev
        if 0 <= target < idx:
            parent, side = self._spine_tail(target)
            if side == 0:
                self.nodes[parent][2] = idx
            else:
                self.nodes[parent][3] = idx


def blocks(path):
    raw = path.read_bytes()
    pos, out = 16, []
    while pos + 12 <= len(raw):
        size, = struct.unpack_from("<I", raw, pos)
        ident = raw[pos + 4:pos + 8]
        if ident not in (b"INFO", b"pdta") or size < 8:
            break
        raws, = struct.unpack_from("<I", raw, pos + 8)
        out.append((ident.decode(), raw[pos + 12:pos + 4 + size], raws))
        pos += 4 + size
    return out


def cases():
    out = [("musyng", SAMPLES / "Musyng.sfpack", None)]
    out += [(fn, SAMPLES / f"{fn}.sfpack", SAMPLES / f"{fn}.sf2") for fn in FIXTURES]
    return [c for c in out if c[1].exists()]


def run(walk: str, link: str):
    """Decode every block; report per case and whether the variant held up."""
    rows, ok = [], True
    for label, arc_path, sf2_path in cases():
        for ident, coded, raws in blocks(arc_path):
            dec = VariantDecoder(coded, walk, link)
            try:
                got = bytes(dec.get() & 0xFF for _ in range(raws))
            except Exception as exc:                    # noqa: BLE001
                rows.append((f"{label}/{ident}", f"FAIL {exc}", False))
                ok = False
                continue
            if sf2_path is None:
                rows.append((f"{label}/{ident}", f"{len(got)} bytes", True))
            else:
                exact = got == sfpack.list_payload(sf2_path.read_bytes(), ident.encode())
                rows.append((f"{label}/{ident}", "exact" if exact else "MISMATCH", exact))
                ok = ok and exact
    return rows, ok


def main() -> int:
    failures = 0
    for walk in ("left", "both"):
        for link in ("none", "code", "prev"):
            rows, ok = run(walk, link)
            verdict = "OK" if ok else "broken"
            print(f"walk={walk:4} link={link:4} -> {verdict}")
            for name, status, _ in rows:
                print(f"    {name:16} {status}")
            if link == "none" and not ok:
                failures += 1          # the shipped model must never regress
            if link != "none" and ok:
                print("    !! a linked variant suddenly decodes: revisit the spec")

    print("FAILED" if failures else "SYMBOL MODEL OK")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())

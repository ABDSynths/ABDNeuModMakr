"""ctypes mirror of the .sfpack container (on-disk, little endian).

The structs describe fixed layout only; the AVC stream header is Rice coded
(see docs/SFPACK_FORMAT.md §3) and therefore has no fixed-size struct.

Run this file to check the sizes against the specification.
"""
import ctypes as C

from sfpack import FLAG_FREEWARE, FLAG_LICENSE, FLAG_PASSWORD, FLAG_TEXT


class SfPackHeader(C.Structure):
    """16 byte archive header."""
    _pack_ = 1
    _fields_ = [
        ("magic", C.c_char * 4),        # "SFPK"
        ("version", C.c_uint16),        # 0x0100 == 1.0
        ("flags", C.c_uint16),          # FLAG_*
        ("original_size", C.c_uint32),  # unpacked .sf2 length
        ("check", C.c_uint32),          # password check word, 0 if none
    ]


class SfPackBlock(C.Structure):
    """A compressed meta-data block: blockSize counts everything after it."""
    _pack_ = 1
    _fields_ = [
        ("block_size", C.c_uint32),     # 8 + len(coded)
        ("ident", C.c_char * 4),        # "INFO" or "pdta"
        ("raw_size", C.c_uint32),       # decompressed payload length
        # "coded" follows: block_size - 8 bytes of symbol-coder stream
    ]


class SfPackSampleArea(C.Structure):
    """Audio area: coded streams, then the offset table at the end of file."""
    _pack_ = 1
    _fields_ = [
        ("area_size", C.c_uint32),      # bytes of coded audio
        # audio[area_size]
        # u32 table_bytes   (== sample_count * 4)
        # u32 offsets[sample_count]  absolute offsets, ascending
        #   sample i occupies [offsets[i], offsets[i+1]), last ends at
        #   the position of table_bytes
    ]


EXPECTED_SIZES = {SfPackHeader: 16, SfPackBlock: 12, SfPackSampleArea: 4}


if __name__ == "__main__":
    for struct, size in EXPECTED_SIZES.items():
        actual = C.sizeof(struct)
        print(f"{struct.__name__:20} {actual} bytes "
              f"({'ok' if actual == size else f'expected {size}'})")
        assert actual == size, (struct.__name__, actual, size)
    print("flags:", hex(FLAG_TEXT), hex(FLAG_LICENSE), hex(FLAG_PASSWORD),
          hex(FLAG_FREEWARE))

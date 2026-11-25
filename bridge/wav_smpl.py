"""RIFF 'smpl' chunk parser and canonical serializer."""

import struct


def parse_wav_smpl_chunk(wav_bytes):
    """Extract loopStart and loopEnd from RIFF 'smpl' chunk if present."""
    if len(wav_bytes) < 44:
        return None, None
    try:
        offset = 12
        while offset + 8 <= len(wav_bytes):
            chunk_id = wav_bytes[offset:offset + 4].decode('ascii', errors='ignore')
            chunk_size = struct.unpack('<I', wav_bytes[offset + 4:offset + 8])[0]
            if chunk_id == 'smpl' and chunk_size >= 36:
                data = wav_bytes[offset + 8:offset + 8 + chunk_size]
                num_loops = struct.unpack('<I', data[28:32])[0]
                if num_loops > 0 and len(data) >= 52:
                    loop_start = struct.unpack('<I', data[44:48])[0]
                    loop_end = struct.unpack('<I', data[48:52])[0]
                    return loop_start, loop_end
            offset += 8 + chunk_size
            if chunk_size % 2 == 1:
                offset += 1
    except Exception:
        pass
    return None, None


def create_smpl_chunk(loop_start, loop_end, root_key=60, sample_rate=96000):
    """Build a canonical RIFF 'smpl' chunk with 1 forward loop."""
    has_loop = loop_start is not None and loop_end is not None and loop_end > loop_start
    payload_size = 60 if has_loop else 36
    data = bytearray(payload_size)

    struct.pack_into('<I', data, 8, int(round(1_000_000_000 / sample_rate)))
    struct.pack_into('<I', data, 12, max(0, min(127, root_key)))
    struct.pack_into('<I', data, 16, 0)
    struct.pack_into('<I', data, 20, 0)
    struct.pack_into('<I', data, 24, 0)
    struct.pack_into('<I', data, 28, 1 if has_loop else 0)
    struct.pack_into('<I', data, 32, 0)

    if has_loop:
        struct.pack_into('<I', data, 36, 0)
        struct.pack_into('<I', data, 40, 0)
        struct.pack_into('<I', data, 44, int(loop_start))
        struct.pack_into('<I', data, 48, int(loop_end))
        struct.pack_into('<I', data, 52, 0)
        struct.pack_into('<I', data, 56, 0)

    chunk = bytearray(b'smpl')
    chunk.extend(struct.pack('<I', payload_size))
    chunk.extend(data)
    return bytes(chunk)

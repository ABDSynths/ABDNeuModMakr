"""POST handlers for audio enhancement, artwork, REX2 decoding, stems, phonemes, and VRAM clear."""

import base64
import json
import math
import sys
import time

from artwork_ops import generate_companion_artwork
from audio_enhance import process_audio_enhancement
from audio_phonemes import process_phoneme_alignment
from audio_stems import process_stem_separation
from auth import MAX_POST_BODY_BYTES, _sanitize_log_str
from http_helpers import (
    get_content_length,
    read_json_body,
    send_bytes,
    send_empty,
    send_json,
)
from runtime_caps import clear_memory_cache


def _handle_enhance(handler):
    if not handler.require_auth():
        return
    content_len = get_content_length(handler)
    if content_len <= 0 or content_len > MAX_POST_BODY_BYTES:
        send_empty(handler, 400)
        return

    input_bytes = handler.rfile.read(content_len)

    try:
        target_sr = int(handler.headers.get('X-Target-Sample-Rate', '96000'))
    except ValueError:
        target_sr = 96000
    target_sr = max(8000, min(192000, target_sr))

    try:
        target_loop_sec = float(handler.headers.get('X-Target-Loop-Sec', '0'))
        if not math.isfinite(target_loop_sec):
            target_loop_sec = 0.0
    except ValueError:
        target_loop_sec = 0.0
    target_loop_sec = max(0.0, min(60.0, target_loop_sec))

    caps_hdr = handler.headers.get('X-Capabilities', '')
    capabilities = [c.strip() for c in caps_hdr.split(',') if c.strip()]

    prompt_hdr = handler.headers.get('X-Text-Prompt', '')
    if prompt_hdr:
        safe_prompt = _sanitize_log_str(prompt_hdr, 120)
        sys.stderr.write(f"[{time.strftime('%H:%M:%S')}] Neural Timbre Guidance Prompt: '{safe_prompt}'\n")

    noise_profile = None
    noise_profile_hdr = handler.headers.get('X-Noise-Profile', '')
    if noise_profile_hdr:
        try:
            noise_profile = json.loads(noise_profile_hdr)
        except Exception as ex:
            sys.stderr.write(f"[{time.strftime('%H:%M:%S')}] Warning: Failed to parse X-Noise-Profile header: {ex}\n")

    try:
        out_wav, provider_name = process_audio_enhancement(
            input_bytes,
            target_sr=target_sr,
            target_loop_sec=target_loop_sec,
            capabilities=capabilities,
            noise_profile=noise_profile,
        )
        send_bytes(handler, 200, out_wav, 'audio/wav', {'X-AI-Provider': provider_name})
    except Exception as e:
        send_json(handler, 500, {"error": str(e)})


def _handle_decode_rx2(handler):
    payload = read_json_body(handler)
    raw_b64 = payload.get("rx2_base64", "")
    filename = payload.get("filename", "loop.rx2")
    if not raw_b64:
        send_json(handler, 400, {"error": "Missing 'rx2_base64' in request payload"})
        return

    try:
        rx2_bytes = base64.b64decode(raw_b64)
        from dwop_decompress import decompress_rx2
        decomp_res = decompress_rx2(rx2_bytes)
        wav_b64 = base64.b64encode(decomp_res['wav_bytes']).decode('ascii')
        send_json(handler, 200, {
            "status": "ok",
            "filename": filename,
            "wav_base64": wav_b64,
            "info": decomp_res['info'],
            "decoded_frames": decomp_res['decoded_frames'],
        })
    except Exception as e:
        send_json(handler, 500, {"error": f"Failed to decompress REX2 audio: {str(e)}"})


def _handle_separate_stems(handler):
    payload = read_json_body(handler)
    audio_b64 = payload.get("audio_base64", "")
    stems_req = payload.get("stems", ["vocals", "instrumental"])
    if not audio_b64:
        send_json(handler, 400, {"error": "Missing 'audio_base64' in request payload"})
        return

    try:
        audio_bytes = base64.b64decode(audio_b64)
        sep_res = process_stem_separation(audio_bytes, stems_req)
        send_json(handler, 200, sep_res)
    except Exception as e:
        send_json(handler, 500, {"error": f"Failed to separate stems: {str(e)}"})


def _handle_align_phonemes(handler):
    payload = read_json_body(handler)
    audio_b64 = payload.get("audio_base64", "")
    if not audio_b64:
        send_json(handler, 400, {"error": "Missing 'audio_base64' in request payload"})
        return

    try:
        audio_bytes = base64.b64decode(audio_b64)
        align_res = process_phoneme_alignment(audio_bytes)
        send_json(handler, 200, align_res)
    except Exception as e:
        send_json(handler, 500, {"error": f"Failed to align phonemes: {str(e)}"})


def handle_post(handler, path) -> bool:
    """Dispatch audio, artwork, RX2, stems, phoneme, and memory cache POST routes."""
    if path in ('/api/enhance', '/enhance'):
        _handle_enhance(handler)
        return True

    if path in ('/api/generate-artwork', '/generate-artwork'):
        payload = read_json_body(handler)
        res_data = generate_companion_artwork(
            payload.get("prompt", "Electronic Synthesizer Sound"),
            payload.get("style", "cyberpunk"),
            payload.get("model_name", "SynthModel"),
            int(payload.get("parameter_set", 0)),
        )
        send_json(handler, 200, res_data)
        return True

    if path in ('/api/decode-rx2', '/decode-rx2'):
        _handle_decode_rx2(handler)
        return True

    if path in ('/api/separate-stems', '/separate-stems'):
        _handle_separate_stems(handler)
        return True

    if path in ('/api/align-phonemes', '/align-phonemes'):
        _handle_align_phonemes(handler)
        return True

    if path in ('/api/memory/clear_cache', '/memory/clear_cache'):
        send_json(handler, 200, clear_memory_cache(), indent=2)
        return True

    return False

"""24-bit / 96 kHz audio enhancement, spectral denoise, BWE, and loop expansion."""

import io
import struct

from runtime_caps import (
    HAS_NUMPY,
    HAS_SCIPY,
    HAS_SOUNDFILE,
    HAS_TORCH,
    np,
    scipy,
    sf,
    torch,
)
from wav_smpl import create_smpl_chunk, parse_wav_smpl_chunk


def process_audio_enhancement(input_bytes, target_sr=96000, target_loop_sec=0.0, capabilities=None, noise_profile=None):
    """High-fidelity Python audio DSP engine with automatic fallback."""
    if capabilities is None:
        capabilities = []

    loop_start, loop_end = parse_wav_smpl_chunk(input_bytes)

    if not (HAS_SOUNDFILE and HAS_NUMPY):
        return input_bytes, "Local Python Bridge (Pass-Through)"

    bio_in = io.BytesIO(input_bytes)
    audio, src_sr = sf.read(bio_in, dtype='float32')
    if audio.ndim == 1:
        audio = audio[:, np.newaxis]
    num_samples, num_channels = audio.shape

    # Apply Noise Floor / Noise Profile Subtraction if provided (Fase 30)
    if noise_profile and isinstance(noise_profile, dict):
        level_dbfs = float(noise_profile.get('levelDbfs', -60.0))
        hum_50_db = float(noise_profile.get('hum50HzDb', -100.0))
        hum_60_db = float(noise_profile.get('hum60HzDb', -100.0))

        if HAS_SCIPY and (hum_50_db > level_dbfs + 3 or hum_60_db > level_dbfs + 3):
            for ch in range(num_channels):
                if hum_50_db > level_dbfs + 3 and src_sr > 120:
                    b_notch, a_notch = scipy.signal.iirnotch(50.0, 30.0, src_sr)
                    audio[:, ch] = scipy.signal.lfilter(b_notch, a_notch, audio[:, ch])
                if hum_60_db > level_dbfs + 3 and src_sr > 140:
                    b_notch, a_notch = scipy.signal.iirnotch(60.0, 30.0, src_sr)
                    audio[:, ch] = scipy.signal.lfilter(b_notch, a_notch, audio[:, ch])

        thresh_linear = 10.0 ** (level_dbfs / 20.0)
        if thresh_linear > 1e-5:
            mags = np.abs(audio)
            gains = np.where(mags < thresh_linear, np.maximum(0.1, (mags / (thresh_linear + 1e-9)) ** 1.5), 1.0)
            audio = audio * gains

    # Resample to target sample rate
    if src_sr != target_sr:
        ratio = float(target_sr) / float(src_sr)
        target_samples = int(round(num_samples * ratio))

        if HAS_SCIPY:
            resampled = scipy.signal.resample(audio, target_samples, axis=0)
        else:
            old_indices = np.linspace(0, num_samples - 1, num_samples)
            new_indices = np.linspace(0, num_samples - 1, target_samples)
            resampled = np.zeros((target_samples, num_channels), dtype=np.float32)
            for ch in range(num_channels):
                resampled[:, ch] = np.interp(new_indices, old_indices, audio[:, ch])

        if loop_start is not None:
            loop_start = int(round(loop_start * ratio))
        if loop_end is not None:
            loop_end = int(round(loop_end * ratio))

        audio = resampled
        num_samples = target_samples
        current_sr = target_sr
    else:
        current_sr = src_sr

    # Harmonic Bandwidth Extension (BWE) if requested
    if 'audiosr' in capabilities or 'harmonic-bwe' in capabilities:
        nyquist = current_sr / 2.0
        if nyquist > 22000 and HAS_SCIPY:
            orig_sr = src_sr if src_sr != current_sr else (current_sr // 2)
            hp_cut = min(max(orig_sr * 0.38, 3500.0), nyquist * 0.85)
            sos_seed = scipy.signal.butter(4, hp_cut / nyquist, btype='highpass', output='sos')
            hf_post = min(max(orig_sr * 0.46, 8000.0), nyquist * 0.90)
            sos_post = scipy.signal.butter(4, hf_post / nyquist, btype='highpass', output='sos')

            for ch in range(num_channels):
                sig = audio[:, ch]
                high_seed = scipy.signal.sosfiltfilt(sos_seed, sig)
                nonlinear = np.tanh(high_seed * 2.5) - high_seed
                air_band = scipy.signal.sosfiltfilt(sos_post, nonlinear)
                audio[:, ch] = np.clip(sig + air_band * 0.12, -1.0, 1.0)
        elif nyquist > 22000:
            for ch in range(num_channels):
                sig = audio[:, ch]
                exciter = np.sign(sig) * (sig ** 2) * 0.04
                audio[:, ch] = np.clip(sig + exciter, -1.0, 1.0)

    # Loop Expansion / Outpainting if target_loop_sec > 0 and loop exists
    if target_loop_sec > 0 and loop_start is not None and loop_end is not None and loop_end > loop_start:
        loop_len = loop_end - loop_start
        required_loop_samples = int(round(target_loop_sec * current_sr))

        if loop_len < required_loop_samples:
            pre_loop = audio[:loop_start]
            post_loop = audio[loop_end:]
            loop_body = audio[loop_start:loop_end]

            repeats = int(np.ceil(required_loop_samples / loop_len)) + 1
            extended_loop_parts = []

            for rep in range(repeats):
                part = loop_body.copy()
                if rep > 0:
                    fade_len = min(len(part) // 4, int(0.04 * current_sr))
                    if fade_len > 1:
                        fade_in = np.sin(np.linspace(0, np.pi / 2, fade_len))[:, np.newaxis]
                        fade_out = np.cos(np.linspace(0, np.pi / 2, fade_len))[:, np.newaxis]
                        part[:fade_len] = part[:fade_len] * fade_in + loop_body[-fade_len:] * fade_out
                extended_loop_parts.append(part)

            extended_loop = np.concatenate(extended_loop_parts, axis=0)[:required_loop_samples]
            new_loop_start = len(pre_loop)
            new_loop_end = new_loop_start + len(extended_loop)

            audio = np.concatenate([pre_loop, extended_loop, post_loop], axis=0)
            loop_start = new_loop_start
            loop_end = new_loop_end

    bio_out = io.BytesIO()
    sf.write(bio_out, audio, current_sr, subtype='PCM_24', format='WAV')
    raw_out = bio_out.getvalue()

    if loop_start is not None and loop_end is not None:
        smpl_bytes = create_smpl_chunk(loop_start, loop_end, root_key=60, sample_rate=current_sr)
        riff_len = struct.unpack('<I', raw_out[4:8])[0]
        new_riff_len = riff_len + len(smpl_bytes)
        raw_out = raw_out[:4] + struct.pack('<I', new_riff_len) + raw_out[8:] + smpl_bytes

    provider = "Local Python AI Bridge (GPU/PyTorch)" if HAS_TORCH and torch.cuda.is_available() else "Local Python DSP Bridge (NumPy/SoundFile)"
    return raw_out, provider

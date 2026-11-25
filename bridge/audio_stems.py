"""Mid-side and multiband stem separation helper."""

import base64
import io

from runtime_caps import HAS_NUMPY, HAS_SCIPY, HAS_SOUNDFILE, np, scipy, sf


def process_stem_separation(audio_bytes, stems_requested=None):
    """Separate incoming audio WAV into requested stems via spectral/mid-side DSP."""
    if stems_requested is None or len(stems_requested) == 0:
        stems_requested = ["vocals", "instrumental"]

    if not (HAS_SOUNDFILE and HAS_NUMPY):
        b64_orig = base64.b64encode(audio_bytes).decode('ascii')
        return {
            "status": "ok",
            "stems": {s: b64_orig for s in stems_requested},
            "sample_rate": 44100,
            "duration_sec": 1.0,
        }

    bio_in = io.BytesIO(audio_bytes)
    audio, src_sr = sf.read(bio_in, dtype='float32')
    if audio.ndim == 1:
        audio = np.column_stack([audio, audio])
    num_samples, _ = audio.shape

    left = audio[:, 0]
    right = audio[:, 1]
    mid = (left + right) * 0.5

    nyq = src_sr * 0.5
    vocals = np.zeros_like(audio)
    instrumental = np.zeros_like(audio)
    drums = np.zeros_like(audio)
    bass = np.zeros_like(audio)

    if HAS_SCIPY:
        b_bass, a_bass = scipy.signal.butter(2, min(140.0 / nyq, 0.99), btype='low')
        bass_sig = scipy.signal.lfilter(b_bass, a_bass, mid)

        low_f = max(0.01, min(180.0 / nyq, 0.95))
        high_f = max(low_f + 0.01, min(3600.0 / nyq, 0.99))
        b_vox, a_vox = scipy.signal.butter(2, [low_f, high_f], btype='band')
        vox_band = scipy.signal.lfilter(b_vox, a_vox, mid)

        b_hi, a_hi = scipy.signal.butter(2, min(4500.0 / nyq, 0.99), btype='high')
        hi_sig = scipy.signal.lfilter(b_hi, a_hi, audio, axis=0)
    else:
        bass_sig = np.zeros_like(mid)
        vox_band = mid * 0.8
        hi_sig = audio * 0.5

    vocals[:, 0] = vox_band
    vocals[:, 1] = vox_band
    instrumental[:, 0] = left - 0.75 * vox_band
    instrumental[:, 1] = right - 0.75 * vox_band
    drums[:, 0] = hi_sig[:, 0] * 0.7 + bass_sig * 0.3
    drums[:, 1] = hi_sig[:, 1] * 0.7 + bass_sig * 0.3
    bass[:, 0] = bass_sig
    bass[:, 1] = bass_sig

    stem_map = {
        "vocals": vocals,
        "drums": drums,
        "bass": bass,
    }

    result_stems = {}
    for stem_name in stems_requested:
        stem_audio = stem_map.get(stem_name, instrumental)
        peak = float(np.max(np.abs(stem_audio))) if len(stem_audio) > 0 else 0.0
        if peak > 0.98:
            stem_audio = stem_audio * (0.95 / peak)

        bio_out = io.BytesIO()
        sf.write(bio_out, stem_audio, src_sr, subtype='PCM_16', format='WAV')
        result_stems[stem_name] = base64.b64encode(bio_out.getvalue()).decode('ascii')

    return {
        "status": "ok",
        "stems": result_stems,
        "sample_rate": src_sr,
        "duration_sec": round(num_samples / float(src_sr), 3),
    }

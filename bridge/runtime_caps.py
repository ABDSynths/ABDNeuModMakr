"""Runtime optional audio/ML library detection, hardware capabilities, and VRAM management."""

import gc
import sys

HAS_NUMPY = False
HAS_SOUNDFILE = False
HAS_SCIPY = False
HAS_TORCH = False

try:
    import numpy as np
    HAS_NUMPY = True
except ImportError:
    np = None

try:
    import soundfile as sf
    HAS_SOUNDFILE = True
except ImportError:
    sf = None

try:
    import scipy.signal
    HAS_SCIPY = True
except ImportError:
    scipy = None

try:
    import torch
    HAS_TORCH = True
except ImportError:
    torch = None

SERVER_VERSION = "1.0.0"
DEFAULT_PORT = 7860


def get_system_capabilities():
    device = "cpu"
    gpu_name = "None"
    gpu_available = False

    if HAS_TORCH and torch.cuda.is_available():
        gpu_available = True
        device = f"cuda:{torch.cuda.current_device()}"
        gpu_name = torch.cuda.get_device_name(0)

    caps = [
        "resample-96k",
        "harmonic-bwe",
        "spectral-denoise",
        "loop-expansion",
        "fs-direct-access",
        "decode-rx2",
        "stem-separation",
        "phoneme-alignment",
        "hierarchical-sublibraries",
        "batch-autoslicer",
        "memory-management",
    ]
    if gpu_available:
        caps.extend(["cuda-acceleration", "demucs-ready"])

    return {
        "status": "ok",
        "app": "ABDNeuModMakr-Bridge",
        "version": SERVER_VERSION,
        # Fase 44.3: honest capability — process_* endpoints are provisional local DSP,
        # no torch.load / real neural inference yet.
        "neural_inference": False,
        "python": sys.version.split()[0],
        "device": device,
        "gpu": gpu_available,
        "gpu_name": gpu_name,
        "libraries": {
            "numpy": HAS_NUMPY,
            "soundfile": HAS_SOUNDFILE,
            "scipy": HAS_SCIPY,
            "torch": HAS_TORCH,
        },
        "capabilities": caps,
    }


def get_memory_status():
    """Return current system memory and GPU VRAM statistics."""
    vram_alloc_mb = 0.0
    vram_res_mb = 0.0
    vram_total_mb = 0.0
    device_name = "CPU"
    has_cuda = HAS_TORCH and torch.cuda.is_available()
    if has_cuda:
        try:
            device_name = torch.cuda.get_device_name(0)
            vram_alloc_mb = round(torch.cuda.memory_allocated() / (1024.0 * 1024.0), 2)
            vram_res_mb = round(torch.cuda.memory_reserved() / (1024.0 * 1024.0), 2)
            props = torch.cuda.get_device_properties(0)
            vram_total_mb = round(props.total_memory / (1024.0 * 1024.0), 2)
        except Exception:
            pass
    return {
        "status": "ok",
        "has_cuda": has_cuda,
        "device_name": device_name,
        "vram_allocated_mb": vram_alloc_mb,
        "vram_reserved_mb": vram_res_mb,
        "vram_total_mb": vram_total_mb,
    }


def clear_memory_cache():
    """Force Python garbage collection and clear PyTorch CUDA memory cache."""
    gc.collect()
    has_cuda = HAS_TORCH and torch.cuda.is_available()
    if has_cuda:
        try:
            torch.cuda.empty_cache()
            torch.cuda.ipc_collect()
        except Exception:
            pass
    status = get_memory_status()
    status["action"] = "cache_cleared"
    return status

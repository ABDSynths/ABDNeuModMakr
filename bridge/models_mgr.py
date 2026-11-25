"""Shared AiCore model registry, custom URL overrides, and background download worker."""

import os
import threading

from auth import (
    ALLOWED_DOWNLOAD_HOSTS,
    LEGACY_CHECKPOINTS_DIR,
    USER_DATA_DIR,
    assert_url_resolves_to_public_https,
    configure_shared_aicore_path,
)

configure_shared_aicore_path()

import abd_model_store

if os.path.isdir(LEGACY_CHECKPOINTS_DIR):
    try:
        abd_model_store.migrate_legacy_checkpoints(LEGACY_CHECKPOINTS_DIR)
    except Exception:
        pass

_MODEL_EXTRA_META = {
    "htdemucs": {
        "task": "source-separation",
        "category": "source-separation",
        "package": "@abdsynths/demucs",
        "runtime": "pytorch",
        "min_vram_mb": 2000,
    },
    "basicpitch": {
        "task": "pitch-tracking",
        "category": "pitch-tracking",
        "package": "@abdsynths/pitch-tracker",
        "runtime": "onnx",
        "min_vram_mb": 500,
    },
    "deepfilter": {
        "task": "noise-reduction",
        "category": "noise-reduction",
        "package": "@abdsynths/neural-denoise",
        "runtime": "onnx",
        "min_vram_mb": 500,
    },
    "whispertiny": {
        "task": "phoneme-alignment",
        "category": "phoneme-alignment",
        "package": "@abdsynths/speech-slicer",
        "runtime": "onnx",
        "min_vram_mb": 500,
    },
}


def _build_app_model_registry():
    raw = abd_model_store.get_app_model_registry("abdneumodmakr")
    reg = {}
    for m_id, meta in raw.items():
        extra = _MODEL_EXTRA_META.get(m_id, {})
        reg[m_id] = {
            "id": m_id,
            "name": meta["name"],
            "task": extra.get("task", "neural-audio"),
            "category": extra.get("category", "neural-audio"),
            "package": extra.get("package", f"@abdsynths/{m_id}"),
            "runtime": extra.get("runtime", "onnx"),
            "min_vram_mb": extra.get("min_vram_mb", 500),
            "filename": meta["filename"],
            "url": meta["default_url"],
            "size_mb": meta["size_mb"],
            "inference_wired": bool(meta.get("inference_wired", False)),
            "coming_soon": bool(meta.get("coming_soon", True)),
            "used_by": list(meta.get("used_by", [])),
            "description": meta.get("description_es", ""),
        }
    return reg


MODEL_REGISTRY = _build_app_model_registry()

DOWNLOAD_TASKS = {}
DOWNLOAD_LOCK = threading.Lock()
MODELS_CONFIG_FILE = os.path.join(USER_DATA_DIR, 'models_config.json')

DEAD_CUSTOM_URLS = frozenset([
    "https://huggingface.co/onnx-community/whisper-tiny/resolve/main/onnx/model_quantized.onnx",
    "https://huggingface.co/test/x.onnx",
])


def load_custom_model_urls():
    settings = abd_model_store.load_workspace_settings()
    return dict(settings.get("urlOverrides") or {})


def save_custom_model_urls(cfg):
    try:
        settings = abd_model_store.load_workspace_settings()
        settings["urlOverrides"] = dict(cfg or {})
        abd_model_store.save_workspace_settings(settings)
    except Exception:
        pass


def get_model_download_url(model_id):
    all_models = abd_model_store.load_catalog().get("models", {})
    info = all_models.get(model_id) or MODEL_REGISTRY.get(model_id)
    if not info:
        return ""
    custom = load_custom_model_urls()
    custom_url = custom.get(model_id)
    if custom_url and custom_url not in DEAD_CUSTOM_URLS:
        return custom_url
    return info.get("default_url") or info.get("url", "")


def download_model_worker(model_id):
    all_models = abd_model_store.load_catalog().get("models", {})
    model_info = all_models.get(model_id) or MODEL_REGISTRY.get(model_id)
    if not model_info:
        return

    expected_total = int(float(model_info.get("size_mb", 0)) * 1024 * 1024)
    with DOWNLOAD_LOCK:
        DOWNLOAD_TASKS[model_id] = {
            "model_id": model_id,
            "status": "downloading",
            "progress": 0.0,
            "downloaded_bytes": 0,
            "total_bytes": expected_total,
            "speed_mbps": 0.0,
            "error": None,
        }

    def _on_progress(prog):
        with DOWNLOAD_LOCK:
            DOWNLOAD_TASKS[model_id] = {
                "model_id": model_id,
                "status": prog.get("status", "downloading"),
                "progress": float(prog.get("progress", 0.0)),
                "downloaded_bytes": int(prog.get("downloaded_bytes", 0)),
                "total_bytes": int(prog.get("total_bytes", expected_total)),
                "speed_mbps": float(prog.get("speed_mbps", 0.0)),
                "error": prog.get("error"),
            }

    try:
        download_url = get_model_download_url(model_id)
        assert_url_resolves_to_public_https(download_url, ALLOWED_DOWNLOAD_HOSTS)
        res = abd_model_store.download_model_sync(model_id, progress_cb=_on_progress)
        final_bytes = int((res.get("manifest") or {}).get("size_bytes", expected_total))
        with DOWNLOAD_LOCK:
            DOWNLOAD_TASKS[model_id]["status"] = "ready"
            DOWNLOAD_TASKS[model_id]["progress"] = 100.0
            DOWNLOAD_TASKS[model_id]["downloaded_bytes"] = final_bytes
            DOWNLOAD_TASKS[model_id]["total_bytes"] = final_bytes
            DOWNLOAD_TASKS[model_id]["speed_mbps"] = 0.0
    except Exception as e:
        with DOWNLOAD_LOCK:
            DOWNLOAD_TASKS[model_id]["status"] = "error"
            DOWNLOAD_TASKS[model_id]["error"] = str(e)
            DOWNLOAD_TASKS[model_id]["progress"] = 0.0
            DOWNLOAD_TASKS[model_id]["speed_mbps"] = 0.0

"""GET routes for memory, AI model catalog/progress, native folder dialog, and filesystem scan."""

import os
from urllib.parse import parse_qs

from fs_safety import approve_user_dir, resolve_allowed_library_path
from http_helpers import send_json
from models_mgr import (
    DOWNLOAD_LOCK,
    DOWNLOAD_TASKS,
    MODEL_REGISTRY,
    abd_model_store,
    load_custom_model_urls,
)
from native_dialog import open_native_folder_dialog
from runtime_caps import get_memory_status

SCAN_EXTENSIONS = (
    '.model', '.sound', '.sf2', '.sfz', '.wav', '.aif', '.aiff', '.nmmodel',
    '.zip', '.iso', '.img', '.dsk', '.bin', '.hda', '.out', '.efe', '.ede',
    '.gkh', '.e4b', '.esi', '.exb', '.svz', '.x7u', '.x8u', '.x3a', '.krz',
    '.k25', '.k26', '.akp', '.pgm', '.set', '.s3p', '.sxt', '.dwp', '.xpn',
    '.xpm', '.dspreset', '.exs', '.fxp', '.vstpreset', '.nki', '.adv',
    '.multisample', '.kmp', '.dls',
)


def _handle_models_list(handler):
    with DOWNLOAD_LOCK:
        active_dl = {k: dict(v) for k, v in DOWNLOAD_TASKS.items()}
    workdir_info = abd_model_store.get_workdir_info()
    active_root = abd_model_store.resolve_models_root()[0]
    custom_urls = load_custom_model_urls()
    models_list = []

    for m_id, info in MODEL_REGISTRY.items():
        installed, actual_bytes = abd_model_store.check_model_installed(m_id, info, root=active_root)
        task = active_dl.get(m_id)
        status = "ready" if installed else "available"
        progress = 100.0 if installed else 0.0
        error = None
        downloaded_bytes = actual_bytes
        total_bytes = actual_bytes if installed else int(float(info.get("size_mb", 0)) * 1024 * 1024)
        speed_mbps = 0.0

        if task:
            status = task.get("status", status)
            progress = task.get("progress", progress)
            error = task.get("error")
            downloaded_bytes = task.get("downloaded_bytes", downloaded_bytes)
            total_bytes = task.get("total_bytes", total_bytes)
            speed_mbps = task.get("speed_mbps", 0.0)

        effective_url = custom_urls.get(m_id) or info["url"]
        model_folder = os.path.join(str(active_root), m_id)
        models_list.append({
            "id": m_id,
            "name": info["name"],
            "task": info["task"],
            "category": info.get("category", info["task"]),
            "package": info.get("package", f"@abdsynths/{m_id}"),
            "runtime": info.get("runtime", "onnx"),
            "min_vram_mb": info.get("min_vram_mb", 0),
            "filename": info["filename"],
            "folder_path": model_folder,
            "file_path": os.path.join(model_folder, info["filename"]),
            "size_mb": info["size_mb"],
            "description": info["description"],
            "url": effective_url,
            "default_url": info["url"],
            "is_custom_url": bool(custom_urls.get(m_id)),
            "installed": installed,
            "inference_wired": info.get("inference_wired", False),
            "coming_soon": info.get("coming_soon", True),
            "used_by": info.get("used_by", []),
            "status": status,
            "progress": progress,
            "downloaded_bytes": downloaded_bytes,
            "total_bytes": total_bytes,
            "speed_mbps": speed_mbps,
            "error": error,
        })

    send_json(handler, 200, {
        "models": models_list,
        "checkpoints_dir": str(active_root),
        "workdir": workdir_info,
        "packages_standard_version": "1.0.0",
    }, indent=2)


def _handle_fs_scan(handler, parsed):
    query = parse_qs(parsed.query)
    raw_target_dir = query.get('path', [os.getcwd()])[0]
    target_dir = resolve_allowed_library_path(raw_target_dir)
    if target_dir is None:
        send_json(handler, 403, {'error': 'library_path outside allowed roots'})
        return

    results = []
    if os.path.exists(target_dir) and os.path.isdir(target_dir):
        for root, dirs, files in os.walk(target_dir):
            for f in files:
                lower = f.lower()
                if lower.endswith(SCAN_EXTENSIONS):
                    full_path = os.path.join(root, f)
                    try:
                        sz = os.path.getsize(full_path)
                    except OSError:
                        sz = 0
                    results.append({
                        'name': f,
                        'path': full_path,
                        'size': sz,
                        'ext': os.path.splitext(lower)[1],
                    })
            rel = os.path.relpath(root, target_dir)
            if rel != '.' and len(rel.split(os.sep)) >= 8:
                dirs.clear()

    send_json(handler, 200, {
        'scanned_path': target_dir,
        'total_files': len(results),
        'files': results[:500],
    }, indent=2)


def handle_get(handler, path, parsed) -> bool:
    """Dispatch standard GET bridge endpoints; return True when handled."""
    if path in ('/api/memory/status', '/memory/status'):
        send_json(handler, 200, get_memory_status(), indent=2)
        return True

    if path in ('/api/models/workdir', '/models/workdir'):
        with DOWNLOAD_LOCK:
            active_dl = {k: dict(v) for k, v in DOWNLOAD_TASKS.items()}
        payload = abd_model_store.get_catalog_status(
            app_id="abdneumodmakr",
            active_downloads=active_dl,
        )
        payload["ok"] = True
        send_json(handler, 200, payload, indent=2)
        return True

    if path in ('/api/models', '/models'):
        _handle_models_list(handler)
        return True

    if path in ('/api/models/progress', '/models/progress'):
        query = parse_qs(parsed.query)
        m_id = query.get('model_id', [''])[0]
        with DOWNLOAD_LOCK:
            task = dict(DOWNLOAD_TASKS[m_id]) if m_id in DOWNLOAD_TASKS else None

        if not task:
            all_models = abd_model_store.load_catalog().get("models", {})
            meta = all_models.get(m_id) or MODEL_REGISTRY.get(m_id)
            if meta:
                installed, actual_bytes = abd_model_store.check_model_installed(m_id, meta)
            else:
                installed, actual_bytes = False, 0
            task = {
                "model_id": m_id,
                "status": "ready" if installed else "idle",
                "progress": 100.0 if installed else 0.0,
                "downloaded_bytes": actual_bytes,
                "total_bytes": actual_bytes,
                "speed_mbps": 0.0,
                "error": None,
            }

        send_json(handler, 200, task, indent=2)
        return True

    if path in ('/api/fs/browse_folder', '/fs/browse_folder'):
        if not handler.require_auth():
            return True
        query = parse_qs(parsed.query)
        init_dir = query.get('path', [''])[0]
        dlg_title = query.get('title', ['Seleccionar carpeta'])[0]
        res = open_native_folder_dialog(init_dir, dlg_title)
        chosen_folder = (res.get('path') or res.get('folder')) if isinstance(res, dict) else None
        approve_user_dir(chosen_folder)
        send_json(handler, 200, res)
        return True

    if path in ('/api/fs/scan', '/fs/scan'):
        _handle_fs_scan(handler, parsed)
        return True

    return False

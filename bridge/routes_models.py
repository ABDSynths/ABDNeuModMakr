"""POST handlers for AI model workdir, downloads, and local deletions."""

import threading

from http_helpers import read_json_body, send_json
from models_mgr import (
    DOWNLOAD_LOCK,
    DOWNLOAD_TASKS,
    MODEL_REGISTRY,
    abd_model_store,
    download_model_worker,
)
from native_dialog import open_native_folder_dialog


def _handle_workdir(handler):
    if not handler.require_auth():
        return
    payload = read_json_body(handler)
    action = (payload.get("action") or ("set" if "path" in payload else "get")).strip()
    with DOWNLOAD_LOCK:
        active_dl = {k: dict(v) for k, v in DOWNLOAD_TASKS.items()}

    try:
        if action == "set":
            raw_path = payload.get("path", "")
            abd_model_store.set_models_root(raw_path, create_if_missing=True, migrate_existing=True)
            data = abd_model_store.get_catalog_status("abdneumodmakr", active_downloads=active_dl)
            data["ok"] = True
            res_code = 200
        elif action == "reset":
            abd_model_store.reset_models_root()
            data = abd_model_store.get_catalog_status("abdneumodmakr", active_downloads=active_dl)
            data["ok"] = True
            res_code = 200
        elif action == "browse":
            current_root = abd_model_store.get_workdir_info().get("models_root", "")
            dlg_res = open_native_folder_dialog(current_root, "Seleccionar carpeta compartida de modelos IA")
            chosen = dlg_res.get("path", "") if isinstance(dlg_res, dict) else ""
            data = {"ok": True, "path": chosen, "cancelled": not bool(chosen)}
            res_code = 200
        elif action == "open":
            abd_model_store.open_in_file_manager()
            data = {"ok": True}
            res_code = 200
        else:
            data = abd_model_store.get_catalog_status("abdneumodmakr", active_downloads=active_dl)
            data["ok"] = True
            res_code = 200
    except ValueError as ve:
        data = {"ok": False, "error": str(ve)}
        res_code = 400
    except Exception as ex:
        data = {"ok": False, "error": str(ex)}
        res_code = 500

    send_json(handler, res_code, data, indent=2)


def _handle_download(handler):
    payload = read_json_body(handler)
    model_id = payload.get("model_id", "")
    all_models = abd_model_store.load_catalog().get("models", {})
    if model_id not in all_models and model_id not in MODEL_REGISTRY:
        send_json(handler, 404, {"error": f"Model '{model_id}' not found in registry"})
        return

    with DOWNLOAD_LOCK:
        task = DOWNLOAD_TASKS.get(model_id)
        if task and task.get("status") == "downloading":
            res = {"status": "already_downloading", "model_id": model_id}
        else:
            t = threading.Thread(target=download_model_worker, args=(model_id,), daemon=True)
            t.start()
            res = {"status": "started", "model_id": model_id}
    send_json(handler, 200, res)


def _handle_delete(handler):
    if not handler.require_auth():
        return
    payload = read_json_body(handler)
    model_id = payload.get("model_id", "")
    all_models = abd_model_store.load_catalog().get("models", {})
    if model_id not in all_models and model_id not in MODEL_REGISTRY:
        send_json(handler, 404, {"error": f"Model '{model_id}' not found in registry"})
        return
    try:
        del_res = abd_model_store.delete_model(model_id)
        freed_mb = float(del_res.get("freed_mb", 0.0))
        freed_bytes = int(freed_mb * 1024 * 1024)
    except Exception as e:
        send_json(handler, 500, {"error": f"Failed to delete model file: {e}"})
        return
    with DOWNLOAD_LOCK:
        if model_id in DOWNLOAD_TASKS:
            del DOWNLOAD_TASKS[model_id]
    send_json(handler, 200, {
        "status": "deleted",
        "model_id": model_id,
        "freed_bytes": freed_bytes,
        "freed_mb": freed_mb,
    })


def handle_post(handler, path) -> bool:
    """Dispatch /api/models/{workdir,download,delete} POST endpoints."""
    if path in ('/api/models/workdir', '/models/workdir'):
        _handle_workdir(handler)
        return True

    if path in ('/api/models/download', '/models/download'):
        _handle_download(handler)
        return True

    if path in ('/api/models/delete', '/models/delete'):
        _handle_delete(handler)
        return True

    return False

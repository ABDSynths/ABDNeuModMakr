"""POST handlers for native folder selection dialog and Axionik model reading."""

import os

from auth import BASE_DIR
from axionik_io import find_axionik_model_dir, read_axionik_model_files
from fs_safety import (
    ALLOWED_MODEL_EXTENSIONS,
    ALLOWED_MODEL_FILENAMES,
    approve_user_dir,
    is_safe_rel_path,
    is_safe_slug,
    is_safe_sublibrary,
    resolve_allowed_library_path,
    safe_join,
)
from http_helpers import read_json_body, send_json
from native_dialog import open_native_folder_dialog


def _handle_read_axionik_model(handler):
    if not handler.require_auth():
        return
    payload = read_json_body(handler)
    raw_lib_path = payload.get('library_path') or os.path.join(os.path.dirname(BASE_DIR), 'AxionikDB')
    library_path = resolve_allowed_library_path(raw_lib_path)
    if library_path is None:
        send_json(handler, 403, {'error': 'library_path outside allowed roots'})
        return

    slug = payload.get('slug', '')
    sublibrary = payload.get('sublibrary', 'Default')
    if sublibrary is None:
        sublibrary = 'Default'
    if not is_safe_slug(slug):
        send_json(handler, 400, {'error': 'invalid slug'})
        return
    if sublibrary and not is_safe_sublibrary(sublibrary):
        send_json(handler, 400, {'error': 'invalid sublibrary'})
        return

    model_dir = find_axionik_model_dir(
        library_path,
        slug,
        sublibrary or 'Default',
        safe_join=safe_join,
        is_safe_slug=is_safe_slug,
        is_safe_sublibrary=is_safe_sublibrary,
    )
    if model_dir is None:
        send_json(handler, 404, {'error': f'Model folder not found: {slug}'})
        return

    try:
        data = read_axionik_model_files(
            model_dir,
            ALLOWED_MODEL_FILENAMES,
            ALLOWED_MODEL_EXTENSIONS,
            is_safe_rel_path,
        )
    except ValueError as exc:
        send_json(handler, 413, {'error': str(exc)})
        return
    except OSError as exc:
        send_json(handler, 500, {'error': str(exc)})
        return

    send_json(handler, 200, {
        'status': 'ok',
        'slug': slug,
        'sublibrary': sublibrary or 'Default',
        'folder': model_dir,
        'files': data['files'],
        'total_bytes': data['total_bytes'],
    })


def handle_post(handler, path) -> bool:
    """Dispatch /api/fs/browse_folder and /api/fs/read_axionik_model POST routes."""
    if path in ('/api/fs/browse_folder', '/fs/browse_folder'):
        if not handler.require_auth():
            return True
        payload = read_json_body(handler)
        init_dir = payload.get('path', '')
        dlg_title = payload.get('title', 'Seleccionar carpeta')
        res = open_native_folder_dialog(init_dir, dlg_title)
        chosen_folder = (res.get('path') or res.get('folder')) if isinstance(res, dict) else None
        approve_user_dir(chosen_folder)
        send_json(handler, 200, res)
        return True

    if path in ('/api/fs/read_axionik_model', '/fs/read_axionik_model'):
        _handle_read_axionik_model(handler)
        return True

    return False

"""POST handlers for saving Axionik models and creating/deleting sublibraries."""

import base64
import json
import os
import shutil

from fs_safety import (
    ALLOWED_MODEL_EXTENSIONS,
    ALLOWED_MODEL_FILENAMES,
    is_safe_rel_path,
    is_safe_slug,
    is_safe_sublibrary,
    resolve_allowed_library_path,
    safe_join,
)
from http_helpers import read_json_body, send_json


def _resolve_payload_library(handler):
    payload = read_json_body(handler)
    raw_lib_path = payload.get('library_path', os.path.join(os.getcwd(), 'AxionikDB'))
    library_path = resolve_allowed_library_path(raw_lib_path)
    if library_path is None:
        send_json(handler, 403, {'error': 'library_path outside allowed roots'})
        return payload, None
    return payload, library_path


def _handle_save_model(handler):
    if not handler.require_auth():
        return
    payload, library_path = _resolve_payload_library(handler)
    if library_path is None:
        return

    slug = payload.get('slug', 'model')
    sublibrary = payload.get('sublibrary', 'Default')
    if not is_safe_sublibrary(sublibrary):
        sublibrary = 'Default'
    files = payload.get('files', [])
    if not is_safe_slug(slug) or not isinstance(files, list) or len(files) > 128:
        send_json(handler, 400, {'error': 'invalid slug (^[a-z0-9][a-z0-9-_]{0,63}$) o demasiados ficheros (max 128)'})
        return

    target_model_dir = (
        safe_join(library_path, 'Models', slug)
        if sublibrary == 'Default'
        else safe_join(library_path, 'Banks', sublibrary, slug)
    )
    if target_model_dir is None:
        send_json(handler, 400, {'error': 'library_path fuera de rango'})
        return
    os.makedirs(target_model_dir, exist_ok=True)

    written = 0
    for f_item in files:
        rel_path = f_item.get('path', '')
        if not is_safe_rel_path(rel_path):
            continue
        full_dest = safe_join(target_model_dir, *rel_path.replace('\\', '/').split('/'))
        if full_dest is None:
            continue
        fname = os.path.basename(full_dest)
        _, fext = os.path.splitext(fname.lower())
        if fname not in ALLOWED_MODEL_FILENAMES and fext not in ALLOWED_MODEL_EXTENSIONS:
            continue

        os.makedirs(os.path.dirname(full_dest), exist_ok=True)
        if 'content_b64' in f_item:
            if len(f_item['content_b64']) > 70 * 1024 * 1024:
                continue
            data = base64.b64decode(f_item['content_b64'])
            if len(data) > 50 * 1024 * 1024:
                continue
            with open(full_dest, 'wb') as fp:
                fp.write(data)
        elif 'content' in f_item:
            if len(f_item['content']) > 5 * 1024 * 1024:
                continue
            with open(full_dest, 'w', encoding='utf-8') as fp:
                fp.write(f_item['content'])
        written += 1

    send_json(handler, 200, {
        'status': 'ok',
        'slug': slug,
        'folder': target_model_dir,
        'files_written': written,
    })


def _handle_create_sublibrary(handler):
    if not handler.require_auth():
        return
    payload, library_path = _resolve_payload_library(handler)
    if library_path is None:
        return

    sub_name = (payload.get('name') or payload.get('sublibrary_name') or '').strip()
    desc = payload.get('description', f'Sub-library: {sub_name}')
    order = payload.get('order', 10)

    if not is_safe_sublibrary(sub_name):
        send_json(handler, 400, {'error': 'Invalid sublibrary name'})
        return

    sub_dir = safe_join(library_path, 'Banks', sub_name)
    if sub_dir is None:
        send_json(handler, 400, {'error': 'Path out of bounds'})
        return

    os.makedirs(sub_dir, exist_ok=True)
    meta_file = safe_join(library_path, 'sublibraries.json')
    if meta_file:
        try:
            meta_list = []
            if os.path.exists(meta_file):
                with open(meta_file, 'r', encoding='utf-8') as f:
                    meta_list = json.load(f)
            if not [s for s in meta_list if s.get('name') == sub_name]:
                meta_list.append({
                    'name': sub_name,
                    'description': desc,
                    'order': order,
                    'isDefault': sub_name == 'Default',
                })
                with open(meta_file, 'w', encoding='utf-8') as f:
                    json.dump(meta_list, f, indent=2)
        except Exception:
            pass

    send_json(handler, 200, {'status': 'ok', 'name': sub_name, 'folder': sub_dir})


def _handle_delete_sublibrary(handler):
    if not handler.require_auth():
        return
    payload, library_path = _resolve_payload_library(handler)
    if library_path is None:
        return

    sub_name = (payload.get('name') or payload.get('sublibrary_name') or '').strip()
    if not is_safe_sublibrary(sub_name) or sub_name.lower() == 'default':
        send_json(handler, 400, {'error': 'Cannot delete Default or invalid sublibrary name'})
        return

    sub_dir = safe_join(library_path, 'Banks', sub_name)
    if not sub_dir or not os.path.exists(sub_dir):
        sub_dir = safe_join(library_path, 'Models', sub_name)
    if not sub_dir or not os.path.exists(sub_dir):
        send_json(handler, 404, {'error': f'Sublibrary "{sub_name}" does not exist'})
        return

    # Strict safety check: never delete non-empty sublibrary containing models
    for _, _, files in os.walk(sub_dir):
        if 'manifest.json' in files:
            send_json(handler, 400, {'error': f'Cannot delete non-empty sublibrary "{sub_name}". Move or delete its models first.'})
            return

    try:
        shutil.rmtree(sub_dir)
        meta_file = safe_join(library_path, 'sublibraries.json')
        if meta_file and os.path.exists(meta_file):
            try:
                with open(meta_file, 'r', encoding='utf-8') as f:
                    s_list = json.load(f)
                s_list = [s for s in s_list if s.get('name') != sub_name]
                with open(meta_file, 'w', encoding='utf-8') as f:
                    json.dump(s_list, f, indent=2)
            except Exception:
                pass
        send_json(handler, 200, {'status': 'ok', 'name': sub_name})
    except Exception as e:
        send_json(handler, 500, {'error': str(e)})


def handle_post(handler, path) -> bool:
    """Dispatch save_axionik_model, create_sublibrary, and delete_sublibrary POST routes."""
    if path in ('/api/fs/save_axionik_model', '/fs/save_axionik_model'):
        _handle_save_model(handler)
        return True

    if path in ('/api/fs/create_sublibrary', '/fs/create_sublibrary'):
        _handle_create_sublibrary(handler)
        return True

    if path in ('/api/fs/delete_sublibrary', '/fs/delete_sublibrary'):
        _handle_delete_sublibrary(handler)
        return True

    return False

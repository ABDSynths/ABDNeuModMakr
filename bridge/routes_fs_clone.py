"""POST handlers for duplicating and renaming Axionik models."""

import json
import os
import shutil
import time

from fs_safety import (
    _safe_rmtree_model_dir,
    is_safe_slug,
    resolve_allowed_library_path,
    safe_join,
)
from http_helpers import read_json_body, send_json


def _update_manifest_identity(dest_dir, new_name):
    manifest_path = os.path.join(dest_dir, 'manifest.json')
    if not os.path.exists(manifest_path):
        return
    try:
        with open(manifest_path, 'r', encoding='utf-8') as fp:
            mdata = json.load(fp)
        mdata['modelName'] = new_name
        if 'processConfig' in mdata:
            mdata['processConfig']['modelName'] = new_name
        mdata['updatedAt'] = time.strftime('%Y-%m-%dT%H:%M:%SZ')
        with open(manifest_path, 'w', encoding='utf-8') as fp:
            json.dump(mdata, fp, indent=2)
    except Exception:
        pass


def _handle_clone_or_rename(handler, is_duplicate: bool):
    if not handler.require_auth():
        return
    payload = read_json_body(handler)
    raw_lib_path = payload.get('library_path', os.path.join(os.getcwd(), 'AxionikDB'))
    library_path = resolve_allowed_library_path(raw_lib_path)
    if library_path is None:
        send_json(handler, 403, {'error': 'library_path outside allowed roots'})
        return

    src_key = 'source_slug' if is_duplicate else 'old_slug'
    src_slug = payload.get(src_key, '')
    new_slug = payload.get('new_slug', '')
    new_name = payload.get('new_name', '')

    if not is_safe_slug(src_slug) or not is_safe_slug(new_slug):
        send_json(handler, 400, {'error': 'invalid slug'})
        return

    src_dir = safe_join(library_path, 'Models', src_slug)
    dest_dir = safe_join(library_path, 'Models', new_slug)
    if src_dir is None or dest_dir is None:
        send_json(handler, 400, {'error': 'library_path fuera de rango'})
        return

    if not os.path.exists(src_dir):
        prefix = 'Source model folder not found' if is_duplicate else 'Model folder not found'
        send_json(handler, 404, {'error': f"{prefix}: {src_slug}"})
        return

    if is_duplicate:
        if os.path.exists(dest_dir):
            if not _safe_rmtree_model_dir(dest_dir, library_path):
                send_json(handler, 400, {'error': 'Cannot safely remove destination directory'})
                return
        shutil.copytree(src_dir, dest_dir)
    elif src_dir != dest_dir:
        if os.path.exists(dest_dir):
            if not _safe_rmtree_model_dir(dest_dir, library_path):
                send_json(handler, 400, {'error': 'Cannot safely remove destination directory'})
                return
        os.rename(src_dir, dest_dir)

    _update_manifest_identity(dest_dir, new_name)

    if is_duplicate:
        send_json(handler, 200, {
            'status': 'ok',
            'source_slug': src_slug,
            'new_slug': new_slug,
            'dest_dir': dest_dir,
        })
    else:
        send_json(handler, 200, {
            'status': 'ok',
            'old_slug': src_slug,
            'new_slug': new_slug,
            'folder': dest_dir,
        })


def handle_post(handler, path) -> bool:
    """Dispatch duplicate_axionik_model and rename_axionik_model POST routes."""
    if path in ('/api/fs/duplicate_axionik_model', '/fs/duplicate_axionik_model'):
        _handle_clone_or_rename(handler, is_duplicate=True)
        return True

    if path in ('/api/fs/rename_axionik_model', '/fs/rename_axionik_model'):
        _handle_clone_or_rename(handler, is_duplicate=False)
        return True

    return False

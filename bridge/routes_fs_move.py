"""POST handlers for moving Axionik models across sublibraries and reordering."""

import json
import os
import shutil

from fs_safety import (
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


def _handle_move_model(handler):
    if not handler.require_auth():
        return
    payload, library_path = _resolve_payload_library(handler)
    if library_path is None:
        return

    slug = payload.get('slug', '')
    target_sub = (payload.get('target_sublibrary') or 'Default').strip()
    source_sub = (payload.get('source_sublibrary') or '').strip()

    if not is_safe_slug(slug) or not is_safe_sublibrary(target_sub):
        send_json(handler, 400, {'error': 'Invalid slug or sublibrary name'})
        return

    candidate_sources = []
    if source_sub:
        if source_sub == 'Default':
            candidate_sources.append(safe_join(library_path, 'Models', slug))
        else:
            candidate_sources.append(safe_join(library_path, 'Banks', source_sub, slug))
            candidate_sources.append(safe_join(library_path, 'Banks', source_sub, 'Models', slug))
            candidate_sources.append(safe_join(library_path, 'Models', source_sub, slug))
    candidate_sources.extend([
        safe_join(library_path, 'Models', slug),
        safe_join(library_path, 'Banks', target_sub, slug),
    ])
    banks_dir = safe_join(library_path, 'Banks')
    if banks_dir and os.path.exists(banks_dir):
        for b_item in os.listdir(banks_dir):
            candidate_sources.append(safe_join(banks_dir, b_item, slug))
            candidate_sources.append(safe_join(banks_dir, b_item, 'Models', slug))

    source_dir = None
    for cand in candidate_sources:
        if cand and os.path.exists(cand) and os.path.isdir(cand) and os.path.exists(os.path.join(cand, 'manifest.json')):
            source_dir = cand
            break

    if not source_dir:
        send_json(handler, 404, {'error': f'Model "{slug}" not found in library'})
        return

    target_dir = (
        safe_join(library_path, 'Models', slug)
        if target_sub == 'Default'
        else safe_join(library_path, 'Banks', target_sub, slug)
    )
    if target_dir is None:
        send_json(handler, 400, {'error': 'Target path out of bounds'})
        return

    if os.path.abspath(source_dir) != os.path.abspath(target_dir):
        os.makedirs(os.path.dirname(target_dir), exist_ok=True)
        shutil.move(source_dir, target_dir)

    manifest_file = os.path.join(target_dir, 'manifest.json')
    if os.path.exists(manifest_file):
        try:
            with open(manifest_file, 'r', encoding='utf-8') as mf:
                mdata = json.load(mf)
            if 'processConfig' not in mdata:
                mdata['processConfig'] = {}
            mdata['processConfig']['sublibrary'] = target_sub
            with open(manifest_file, 'w', encoding='utf-8') as mf:
                json.dump(mdata, mf, indent=2)
        except Exception:
            pass

    send_json(handler, 200, {
        'status': 'ok',
        'slug': slug,
        'target_sublibrary': target_sub,
        'folder': target_dir,
    })


def _handle_reorder_sublibrary(handler):
    if not handler.require_auth():
        return
    payload, library_path = _resolve_payload_library(handler)
    if library_path is None:
        return

    sub_name = (payload.get('sublibrary') or 'Default').strip()
    ordered_slugs = payload.get('ordered_slugs', [])

    reordered_count = 0
    for idx, s in enumerate(ordered_slugs):
        if not is_safe_slug(s):
            continue
        cand_paths = [
            safe_join(library_path, 'Banks', sub_name, s),
            safe_join(library_path, 'Banks', sub_name, 'Models', s),
            safe_join(library_path, 'Models', sub_name, s),
            safe_join(library_path, 'Models', s),
        ]
        for p in cand_paths:
            if p and os.path.exists(os.path.join(p, 'manifest.json')):
                try:
                    mf_path = os.path.join(p, 'manifest.json')
                    with open(mf_path, 'r', encoding='utf-8') as mf:
                        mdata = json.load(mf)
                    if 'processConfig' not in mdata:
                        mdata['processConfig'] = {}
                    mdata['processConfig']['sublibraryOrdinal'] = idx + 1
                    mdata['processConfig']['sublibrary'] = sub_name
                    with open(mf_path, 'w', encoding='utf-8') as mf:
                        json.dump(mdata, mf, indent=2)
                    reordered_count += 1
                except Exception:
                    pass
                break

    send_json(handler, 200, {
        'status': 'ok',
        'sublibrary': sub_name,
        'reordered': reordered_count,
    })


def handle_post(handler, path) -> bool:
    """Dispatch move_axionik_model and reorder_sublibrary POST routes."""
    if path in ('/api/fs/move_axionik_model', '/fs/move_axionik_model'):
        _handle_move_model(handler)
        return True

    if path in ('/api/fs/reorder_sublibrary', '/fs/reorder_sublibrary'):
        _handle_reorder_sublibrary(handler)
        return True

    return False

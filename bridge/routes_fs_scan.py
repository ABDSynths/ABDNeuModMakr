"""GET handler for AxionikDB model scanning and sublibrary listing."""

import json
import os
from urllib.parse import parse_qs

from fs_safety import resolve_allowed_library_path
from http_helpers import send_json


def handle_fs_scan_get(handler, path, parsed) -> bool:
    """Handle /api/fs/scan_axionik and /api/fs/list_sublibraries GET requests."""
    if path not in (
        '/api/fs/scan_axionik',
        '/fs/scan_axionik',
        '/api/fs/list_sublibraries',
        '/fs/list_sublibraries',
    ):
        return False

    query = parse_qs(parsed.query)
    raw_target = query.get('path', [os.path.join(os.getcwd(), 'AxionikDB')])[0]
    target_dir = resolve_allowed_library_path(raw_target)
    if target_dir is None:
        send_json(handler, 403, {'error': 'library_path outside allowed roots'})
        return True

    models_dir = os.path.join(target_dir, 'Models') if os.path.exists(os.path.join(target_dir, 'Models')) else target_dir
    banks_dir = os.path.join(target_dir, 'Banks')

    sublib_meta_file = os.path.join(target_dir, 'sublibraries.json')
    sublib_metadata = {}
    if os.path.exists(sublib_meta_file):
        try:
            with open(sublib_meta_file, 'r', encoding='utf-8') as f:
                for entry in json.load(f):
                    if isinstance(entry, dict) and 'name' in entry:
                        sublib_metadata[entry['name']] = entry
        except Exception:
            pass

    sublib_map = {
        'Default': {
            'name': 'Default',
            'description': sublib_metadata.get('Default', {}).get('description', 'Default root sub-library'),
            'order': sublib_metadata.get('Default', {}).get('order', 1),
            'modelCount': 0,
            'isDefault': True,
        }
    }

    results = []
    seen_slugs = set()

    def process_model_folder(m_folder, inferred_sublib='Default'):
        manifest_path = os.path.join(m_folder, 'manifest.json')
        if not os.path.exists(manifest_path):
            return None
        try:
            with open(manifest_path, 'r', encoding='utf-8') as mf:
                mdata = json.load(mf)
            cfg = mdata.get('processConfig', {})
            sublib_name = cfg.get('sublibrary') or inferred_sublib or 'Default'
            slug_name = os.path.basename(m_folder)
            cover_path = os.path.join(m_folder, '05_extended_model', 'cover.webp')
            has_cover = os.path.exists(cover_path)

            if sublib_name not in sublib_map:
                meta = sublib_metadata.get(sublib_name, {})
                sublib_map[sublib_name] = {
                    'name': sublib_name,
                    'description': meta.get('description', f'Sub-library: {sublib_name}'),
                    'order': meta.get('order', len(sublib_map) + 1),
                    'modelCount': 0,
                    'isDefault': False,
                }
            sublib_map[sublib_name]['modelCount'] += 1

            return {
                'slug': slug_name,
                'name': mdata.get('modelName') or cfg.get('modelName') or slug_name,
                'category': cfg.get('category') or mdata.get('category') or 'Complex Hybrid',
                'parameterSet': cfg.get('parameterSet', 0),
                'zoneCount': len(mdata.get('zones', [])),
                'complexity': cfg.get('complexity', 8),
                'hasCover': has_cover,
                'createdAt': mdata.get('createdAt', ''),
                'updatedAt': mdata.get('updatedAt', ''),
                'folderPath': m_folder,
                'sublibrary': sublib_name,
                'sublibraryOrdinal': cfg.get('sublibraryOrdinal', sublib_map[sublib_name]['modelCount']),
            }
        except Exception:
            return None

    def _add_model(m_folder, inferred_sublib):
        item_res = process_model_folder(m_folder, inferred_sublib)
        if item_res and item_res['slug'] not in seen_slugs:
            seen_slugs.add(item_res['slug'])
            results.append(item_res)

    # 1. Scan models under target_dir/Banks/<Sublibrary>/<slug>
    if os.path.exists(banks_dir) and os.path.isdir(banks_dir):
        for b_item in sorted(os.listdir(banks_dir)):
            b_sub = os.path.join(banks_dir, b_item)
            if not os.path.isdir(b_sub):
                continue
            if b_item not in sublib_map:
                meta = sublib_metadata.get(b_item, {})
                sublib_map[b_item] = {
                    'name': b_item,
                    'description': meta.get('description', f'Sub-library: {b_item}'),
                    'order': meta.get('order', len(sublib_map) + 1),
                    'modelCount': 0,
                    'isDefault': False,
                }
            for m_cand in sorted(os.listdir(b_sub)):
                m_path = os.path.join(b_sub, m_cand)
                if not os.path.isdir(m_path):
                    continue
                if m_cand == 'Models':
                    for sub_m in sorted(os.listdir(m_path)):
                        sub_p = os.path.join(m_path, sub_m)
                        if os.path.isdir(sub_p):
                            _add_model(sub_p, b_item)
                else:
                    _add_model(m_path, b_item)

    # 2. Scan models_dir (legacy or Default)
    if os.path.exists(models_dir) and os.path.isdir(models_dir):
        for item in sorted(os.listdir(models_dir)):
            sub_path = os.path.join(models_dir, item)
            if not os.path.isdir(sub_path):
                continue
            if os.path.exists(os.path.join(sub_path, 'manifest.json')):
                _add_model(sub_path, 'Default')
            else:
                for deep_item in sorted(os.listdir(sub_path)):
                    deep_path = os.path.join(sub_path, deep_item)
                    if os.path.isdir(deep_path) and os.path.exists(os.path.join(deep_path, 'manifest.json')):
                        _add_model(deep_path, item)

    sorted_sublibs = sorted(
        list(sublib_map.values()),
        key=lambda s: (0 if s.get('isDefault') else 1, s.get('order', 999), s.get('name', '')),
    )

    send_json(handler, 200, {
        'status': 'ok',
        'library_path': target_dir,
        'total_models': len(results),
        'models': results,
        'sublibraries': sorted_sublibs,
    }, indent=2)
    return True

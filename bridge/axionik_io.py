#!/usr/bin/env python3
"""
AxionikDB capsule reader helpers for Companion Bridge.
Safe path validation, symlink rejection, allowlist filtering, and bounded reads.
"""

import base64
import os
from typing import Callable, Optional, AbstractSet

MAX_READ_FILES = 256
MAX_SINGLE_FILE_BYTES = 50 * 1024 * 1024
MAX_TOTAL_READ_BYTES = 150 * 1024 * 1024
MAX_WALK_DEPTH = 4


def _is_within_root(path: str, root: str) -> bool:
    try:
        real_path = os.path.realpath(path)
        real_root = os.path.realpath(root)
        return os.path.commonpath([real_path, real_root]) == real_root
    except ValueError:
        return False


def _accept_model_dir(candidate: Optional[str], real_lib: str) -> Optional[str]:
    if not candidate or os.path.islink(candidate) or not os.path.isdir(candidate):
        return None
    real_cand = os.path.realpath(candidate)
    if real_cand == real_lib or not _is_within_root(real_cand, real_lib):
        return None
    return real_cand


def find_axionik_model_dir(
    library_path: str,
    slug: str,
    sublibrary: str = 'Default',
    *,
    safe_join: Callable[..., Optional[str]],
    is_safe_slug: Callable[[object], bool],
    is_safe_sublibrary: Callable[[object], bool],
) -> Optional[str]:
    if not library_path or not is_safe_slug(slug):
        return None
    real_lib = os.path.realpath(library_path)
    sub_clean = sublibrary.strip() if isinstance(sublibrary, str) else ''

    candidates = []
    if sub_clean and is_safe_sublibrary(sub_clean) and sub_clean != 'Default':
        candidates.extend([
            safe_join(real_lib, 'Banks', sub_clean, slug),
            safe_join(real_lib, 'Banks', sub_clean, 'Models', slug),
            safe_join(real_lib, 'Models', sub_clean, slug),
        ])

    candidates.append(safe_join(real_lib, 'Models', slug))

    for cand in candidates:
        accepted = _accept_model_dir(cand, real_lib)
        if accepted:
            return accepted

    banks_dir = safe_join(real_lib, 'Banks')
    if banks_dir and not os.path.islink(banks_dir) and os.path.isdir(banks_dir):
        for entry in sorted(os.listdir(banks_dir)):
            if entry.startswith('.'):
                continue
            sub_dir = os.path.join(banks_dir, entry)
            if os.path.islink(sub_dir) or not os.path.isdir(sub_dir):
                continue
            for fallback in (
                safe_join(sub_dir, slug),
                safe_join(sub_dir, 'Models', slug),
            ):
                accepted = _accept_model_dir(fallback, real_lib)
                if accepted:
                    return accepted

    models_dir = safe_join(real_lib, 'Models')
    if models_dir and not os.path.islink(models_dir) and os.path.isdir(models_dir):
        for entry in sorted(os.listdir(models_dir)):
            if entry.startswith('.'):
                continue
            sub_dir = os.path.join(models_dir, entry)
            if os.path.islink(sub_dir) or not os.path.isdir(sub_dir):
                continue
            accepted = _accept_model_dir(safe_join(sub_dir, slug), real_lib)
            if accepted:
                return accepted

    return None


def read_axionik_model_files(
    model_dir: str,
    allowed_filenames: AbstractSet[str],
    allowed_extensions: AbstractSet[str],
    is_safe_rel_path: Callable[[object], bool],
) -> dict:
    real_model_dir = os.path.realpath(model_dir)
    out_files = []
    total_bytes = 0

    for root, dirs, files in os.walk(real_model_dir, followlinks=False):
        rel_dir = os.path.relpath(root, real_model_dir)
        depth = 0 if rel_dir == '.' else len(rel_dir.replace('\\', '/').split('/'))
        if depth > MAX_WALK_DEPTH:
            dirs[:] = []
            continue

        dirs[:] = sorted(
            d
            for d in dirs
            if not d.startswith('.')
            and d != '__MACOSX'
            and not os.path.islink(os.path.join(root, d))
        )
        if depth >= MAX_WALK_DEPTH:
            dirs[:] = []

        for fname in sorted(files):
            if fname.startswith('.') or fname.startswith('._'):
                continue
            full_path = os.path.join(root, fname)
            if os.path.islink(full_path) or not os.path.isfile(full_path):
                continue
            if not _is_within_root(full_path, real_model_dir):
                continue

            rel_path = os.path.relpath(full_path, real_model_dir).replace('\\', '/')
            if not is_safe_rel_path(rel_path):
                continue

            _, fext = os.path.splitext(fname.lower())
            if fname not in allowed_filenames and fext not in allowed_extensions:
                continue

            if len(out_files) >= MAX_READ_FILES:
                raise ValueError(f'Too many files in model folder (max {MAX_READ_FILES})')

            file_size = os.path.getsize(full_path)
            if file_size > MAX_SINGLE_FILE_BYTES:
                raise ValueError(
                    f'File exceeds maximum allowed size ({MAX_SINGLE_FILE_BYTES} bytes): {rel_path}'
                )

            with open(full_path, 'rb') as fp:
                raw = fp.read(MAX_SINGLE_FILE_BYTES + 1)

            if len(raw) > MAX_SINGLE_FILE_BYTES:
                raise ValueError(
                    f'File exceeds maximum allowed size ({MAX_SINGLE_FILE_BYTES} bytes): {rel_path}'
                )
            if total_bytes + len(raw) > MAX_TOTAL_READ_BYTES:
                raise ValueError(
                    f'Model capsule exceeds total size limit ({MAX_TOTAL_READ_BYTES} bytes)'
                )

            total_bytes += len(raw)
            out_files.append({
                'path': rel_path,
                'content_b64': base64.b64encode(raw).decode('ascii'),
                'size': len(raw),
            })

    return {
        'files': out_files,
        'total_bytes': total_bytes,
    }

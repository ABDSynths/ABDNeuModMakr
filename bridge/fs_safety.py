"""Filesystem path containment, slug validation, and safe removal guards."""

import os
import re
import shutil
import sys
import threading

from auth import BASE_DIR

SLUG_RE = re.compile(r'^[a-z0-9][a-z0-9\-_]{0,63}$')
SUBLIBRARY_RE = re.compile(r'^[a-zA-Z0-9][a-zA-Z0-9\-_\. ]{0,63}$')

USER_APPROVED_DIRS = set()
USER_APPROVED_LOCK = threading.Lock()

ALLOWED_MODEL_FILENAMES = frozenset({
    'MName',
    'SName',
    'manifest.json',
    'provenance.json',
    'map.script',
    'sound.script',
    'sound.stickrec',
})

ALLOWED_MODEL_EXTENSIONS = frozenset({
    '.json', '.scape', '.sphere', '.script', '.stickrec',
    '.wav', '.aif', '.aiff', '.flac', '.webp', '.png', '.jpg', '.jpeg', '.mid', '.txt', '.md',
    '.nmmodel', '.neuronikmodel', '.zip', '.sfz', '.sf2', '.dspreset',
})


def approve_user_dir(chosen_folder) -> None:
    """Register a user-selected directory inside the allowed roots set."""
    if chosen_folder and isinstance(chosen_folder, str) and os.path.isdir(chosen_folder):
        with USER_APPROVED_LOCK:
            USER_APPROVED_DIRS.add(os.path.realpath(chosen_folder))


def get_allowed_library_roots():
    repo_root = os.path.realpath(os.path.dirname(BASE_DIR))
    roots = [
        os.path.realpath(os.path.join(repo_root, 'AxionikDB')),
        os.path.realpath(os.path.join(os.path.expanduser('~'), 'Documents', 'ABDSynths')),
        os.path.realpath(os.path.join(os.path.expanduser('~'), 'ABDSynths')),
    ]
    env_roots = os.environ.get('ABD_ALLOWED_LIBRARY_ROOTS', '').strip()
    if env_roots:
        sep = ';' if sys.platform.startswith('win') else ':'
        for r in env_roots.split(sep):
            if r.strip():
                roots.append(os.path.realpath(r.strip()))
    with USER_APPROVED_LOCK:
        roots.extend(USER_APPROVED_DIRS)
    return roots


def resolve_allowed_library_path(raw_path: str):
    if not raw_path or not isinstance(raw_path, str):
        return None
    repo_root = os.path.realpath(os.path.dirname(BASE_DIR))
    if raw_path == 'AxionikDB' or raw_path.strip() == 'AxionikDB':
        candidate = os.path.realpath(os.path.join(repo_root, 'AxionikDB'))
    else:
        candidate = os.path.realpath(raw_path)

    for allowed_root in get_allowed_library_roots():
        try:
            if os.path.commonpath([candidate, allowed_root]) == allowed_root:
                return candidate
        except ValueError:
            continue
    return None


def is_safe_slug(v) -> bool:
    return isinstance(v, str) and bool(SLUG_RE.match(v))


def is_safe_sublibrary(v) -> bool:
    return isinstance(v, str) and bool(SUBLIBRARY_RE.match(v.strip())) and ('..' not in v)


def _safe_rmtree_model_dir(dest_dir: str, lib_root: str) -> bool:
    """Verify dest_dir is strictly within <lib_root>/Models/ or <lib_root>/Banks/ before deleting."""
    if not dest_dir or not lib_root:
        return False
    norm_dest = os.path.realpath(dest_dir)
    norm_lib = os.path.realpath(lib_root)
    if os.path.islink(dest_dir):
        return False
    models_root = os.path.realpath(os.path.join(norm_lib, 'Models'))
    banks_root = os.path.realpath(os.path.join(norm_lib, 'Banks'))
    in_models = False
    in_banks = False
    try:
        in_models = os.path.commonpath([norm_dest, models_root]) == models_root and norm_dest != models_root
    except ValueError:
        pass
    try:
        in_banks = os.path.commonpath([norm_dest, banks_root]) == banks_root and norm_dest != banks_root
    except ValueError:
        pass
    if not (in_models or in_banks):
        return False
    shutil.rmtree(norm_dest)
    return True


def safe_join(base, *parts):
    joined = os.path.abspath(os.path.join(base, *parts))
    if joined != os.path.abspath(base) and not joined.startswith(os.path.abspath(base) + os.sep):
        return None
    return joined


def is_safe_rel_path(v) -> bool:
    if not isinstance(v, str) or len(v) == 0 or len(v) > 512:
        return False
    n = v.replace('\\', '/')
    if n.startswith('/') or re.match(r'^[a-zA-Z]:[\\/]', n) or '\0' in n:
        return False
    if '..' in n.split('/'):
        return False
    return True

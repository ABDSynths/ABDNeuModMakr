"""Authentication token, CORS origin allowlist, and public-HTTPS SSRF guards."""

import ipaddress
import os
import secrets
import socket
import sys
import tempfile
import urllib.request
from urllib.parse import urlparse

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
APP_ROOT_DIR = os.path.dirname(BASE_DIR)
_VENDOR_AICORE_DIR = os.path.realpath(os.path.join(APP_ROOT_DIR, 'vendor', '@abdsynths', 'shared', 'Code', 'AiCore'))
_DEV_SHARED_AICORE_DIR = os.path.realpath(os.path.join(APP_ROOT_DIR, '..', 'ABDShared', 'Packages', 'AiCore'))
LEGACY_CHECKPOINTS_DIR = os.path.join(BASE_DIR, 'models', 'checkpoints')


def configure_shared_aicore_path():
    """Prioritize vendor/@abdsynths/shared; read ../ABDShared only when ABD_DEV_SHARED=1."""
    use_dev = (os.environ.get('ABD_DEV_SHARED') or '').strip().lower() in ('1', 'true', 'yes')
    candidates = (_DEV_SHARED_AICORE_DIR, _VENDOR_AICORE_DIR) if use_dev else (_VENDOR_AICORE_DIR,)
    active = []
    for cand in reversed(candidates):
        if os.path.isdir(cand):
            while cand in sys.path:
                sys.path.remove(cand)
            sys.path.insert(0, cand)
            active.insert(0, cand)
    return active


configure_shared_aicore_path()


def _ensure_writable_dir(path: str):
    if not path:
        return None
    try:
        abs_dir = os.path.abspath(path)
        os.makedirs(abs_dir, exist_ok=True)
        probe = os.path.join(abs_dir, f'.write_probe_{os.getpid()}')
        with open(probe, 'w', encoding='utf-8') as f:
            f.write('ok')
        os.remove(probe)
        return abs_dir
    except Exception:
        return None


def _platform_app_data_dir() -> str:
    try:
        import abd_model_store
        return os.path.join(os.path.dirname(str(abd_model_store.get_workspace_settings_path())), 'NeuModMakr')
    except Exception:
        home = os.path.expanduser('~')
        if sys.platform == 'win32':
            base = os.environ.get('APPDATA') or os.path.join(home, 'AppData', 'Roaming')
        elif sys.platform == 'darwin':
            base = os.path.join(home, 'Library', 'Application Support')
        else:
            base = os.environ.get('XDG_CONFIG_HOME') or os.path.join(home, '.config')
        return os.path.join(base, 'ABDSynths', 'NeuModMakr')


def resolve_user_data_dir() -> str:
    """Resolve a writable user-data directory outside BASE_DIR with temp fallback."""
    candidates = (
        (os.environ.get('ABD_NEUMODMAKR_DATA_DIR') or '').strip(),
        _platform_app_data_dir(),
        os.path.join(tempfile.gettempdir(), 'ABDSynths', 'NeuModMakr'),
    )
    for cand in candidates:
        resolved = _ensure_writable_dir(cand)
        if resolved:
            return resolved
    return candidates[-1]


USER_DATA_DIR = resolve_user_data_dir()
CHECKPOINTS_DIR = os.path.join(USER_DATA_DIR, 'checkpoints')
BRIDGE_TOKEN_FILE = os.path.join(USER_DATA_DIR, '.bridge_token')


def _read_valid_token(path: str) -> str:
    if not os.path.isfile(path):
        return ''
    try:
        with open(path, 'r', encoding='utf-8') as f:
            content = f.read().strip()
        return content if len(content) >= 16 else ''
    except Exception:
        return ''


def _write_token_file(path: str, tok: str) -> None:
    try:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'w', encoding='utf-8') as f:
            f.write(tok)
        os.chmod(path, 0o600)
    except Exception:
        pass


def _load_or_create_bridge_token() -> str:
    env_token = (os.environ.get('ABD_BRIDGE_TOKEN') or '').strip()
    if env_token:
        return env_token
    for candidate in (BRIDGE_TOKEN_FILE, os.path.join(BASE_DIR, '.bridge_token')):
        existing = _read_valid_token(candidate)
        if existing:
            if candidate != BRIDGE_TOKEN_FILE:
                _write_token_file(BRIDGE_TOKEN_FILE, existing)
            return existing
    tok = secrets.token_hex(24)
    _write_token_file(BRIDGE_TOKEN_FILE, tok)
    return tok


# S5 hardening: auth + traversal + allowlists (SECURITY_STANDARDS.md)
BRIDGE_TOKEN = _load_or_create_bridge_token()

ALLOWED_ORIGINS = frozenset((
    'http://localhost:8388', 'http://127.0.0.1:8388',
    'http://localhost:7860', 'http://127.0.0.1:7860',
    'https://abd-neumodmakr.vercel.app',
))
ALLOWED_DOWNLOAD_HOSTS = frozenset((
    'huggingface.co', 'raw.githubusercontent.com', 'github.com', 'dl.fbaipublicfiles.com',
))
ALLOWED_REDIRECT_CDN_HOSTS = ALLOWED_DOWNLOAD_HOSTS | frozenset((
    'cdn-lfs.hf.co', 'cdn-lfs-us-1.hf.co', 'cdn-lfs-eu-1.hf.co', 'cas-bridge.xethub.hf.co',
    'objects.githubusercontent.com', 'release-assets.githubusercontent.com',
))
MAX_MODEL_DOWNLOAD_BYTES = 2 * 1024 * 1024 * 1024
MAX_POST_BODY_BYTES = 150 * 1024 * 1024


def assert_url_resolves_to_public_https(url: str, allowed_hosts=None) -> None:
    """Verify URL uses HTTPS, has no credentials, matches allowed_hosts, and resolves only to public IPs."""
    try:
        parsed = urlparse(url)
    except Exception as ex:
        raise ValueError(f'Invalid URL format: {ex}')
    if parsed.scheme != 'https':
        raise ValueError('Only HTTPS protocol is allowed')
    if not parsed.hostname:
        raise ValueError('URL missing hostname')
    if parsed.username or parsed.password:
        raise ValueError('User credentials in URL are prohibited')

    hostname = parsed.hostname.lower()
    if allowed_hosts is not None and hostname not in allowed_hosts:
        raise ValueError(f'Host "{hostname}" is not in the allowed hosts list')

    try:
        addr_info = socket.getaddrinfo(hostname, 443, proto=socket.IPPROTO_TCP)
    except Exception as ex:
        raise ValueError(f'Could not resolve hostname {hostname}: {ex}')

    for item in addr_info:
        ip_str = item[4][0]
        try:
            ip_obj = ipaddress.ip_address(ip_str)
        except ValueError:
            continue
        if (ip_obj.is_private or ip_obj.is_loopback or ip_obj.is_link_local
                or ip_obj.is_multicast or ip_obj.is_reserved or ip_obj.is_unspecified):
            raise ValueError(f'Blocked non-public IP ({ip_str}) for host {hostname}')


class _SafeHttpsRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        assert_url_resolves_to_public_https(newurl, ALLOWED_REDIRECT_CDN_HOSTS)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def is_allowed_custom_url(v) -> bool:
    try:
        u = urlparse(v)
    except Exception:
        return False
    if u.scheme != 'https' or len(v) > 2000:
        return False
    return (u.hostname or '').lower() in ALLOWED_DOWNLOAD_HOSTS


def _sanitize_log_str(s: str, max_len: int = 120) -> str:
    """Strip control characters and truncate to max_len."""
    if not s or not isinstance(s, str):
        return ""
    cleaned = "".join(ch for ch in s if ord(ch) >= 32 and ord(ch) != 127)
    return cleaned[:max_len]

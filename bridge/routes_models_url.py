"""POST handlers for AI model URL override updates and HTTPS reachability checks."""

import urllib.request

from auth import (
    ALLOWED_DOWNLOAD_HOSTS,
    _SafeHttpsRedirectHandler,
    assert_url_resolves_to_public_https,
    is_allowed_custom_url,
)
from http_helpers import read_json_body, send_json
from models_mgr import MODEL_REGISTRY, abd_model_store


def _handle_model_url(handler):
    if not handler.require_auth():
        return
    payload = read_json_body(handler)
    model_id = payload.get("model_id", "")
    new_url = payload.get("url", "").strip()
    all_models = abd_model_store.load_catalog().get("models", {})

    if model_id not in all_models and model_id not in MODEL_REGISTRY:
        send_json(handler, 404, {"error": f"Model '{model_id}' not found in registry"})
        return

    if new_url and not is_allowed_custom_url(new_url):
        send_json(handler, 400, {'error': 'custom URL host not allowlisted (https + host permitido)'})
        return

    try:
        default_url = (all_models.get(model_id) or MODEL_REGISTRY.get(model_id) or {}).get("default_url") or ""
        active_url, is_custom = abd_model_store.set_model_url_override(
            model_id,
            None if (not new_url or new_url == default_url) else new_url,
        )
    except ValueError as ve:
        send_json(handler, 400, {'error': str(ve)})
        return

    send_json(handler, 200, {
        "status": "updated",
        "model_id": model_id,
        "url": active_url,
        "is_custom_url": is_custom,
    })


def _handle_check_url(handler):
    if not handler.require_auth():
        return
    payload = read_json_body(handler)
    check_url = payload.get("url", "").strip()
    if not check_url or not is_allowed_custom_url(check_url):
        send_json(handler, 200, {
            "reachable": False,
            "error": "URL host not allowed or invalid HTTPS (allowed: huggingface.co, github.com)",
        })
        return

    try:
        assert_url_resolves_to_public_https(check_url, ALLOWED_DOWNLOAD_HOSTS)
        opener = urllib.request.build_opener(_SafeHttpsRedirectHandler())
        req = urllib.request.Request(
            check_url,
            headers={'User-Agent': 'ABDNeuModMakr/1.0', 'Range': 'bytes=0-1024'},
        )
        with opener.open(req, timeout=7) as resp:
            status_code = resp.getcode()
            content_range = resp.headers.get('Content-Range')
            total_bytes = None
            if content_range and '/' in content_range:
                tot_str = content_range.split('/')[-1]
                if tot_str.isdigit():
                    total_bytes = int(tot_str)
            if not total_bytes:
                cl = resp.headers.get('Content-Length')
                if cl and cl.isdigit() and int(cl) > 1024:
                    total_bytes = int(cl)

            send_json(handler, 200, {
                "reachable": status_code in (200, 206, 301, 302),
                "status_code": status_code,
                "size_bytes": total_bytes,
            })
    except Exception as e:
        send_json(handler, 200, {"reachable": False, "error": str(e)})


def handle_post(handler, path) -> bool:
    """Dispatch /api/models/url and /api/models/check_url POST endpoints."""
    if path in ('/api/models/url', '/models/url'):
        _handle_model_url(handler)
        return True

    if path in ('/api/models/check_url', '/models/check_url'):
        _handle_check_url(handler)
        return True

    return False

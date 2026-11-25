"""POST handler for the local LLM loopback relay (/api/local-llm/proxy)."""

import json
import urllib.error
import urllib.request
from urllib.parse import urlparse

from http_helpers import read_json_body, send_json


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, hdrs, newurl):
        return None


def handle_post(handler, path) -> bool:
    """Handle /api/local-llm/proxy requests with loopback, port, and path allowlists."""
    if path not in ('/api/local-llm/proxy', '/local-llm/proxy'):
        return False

    payload = read_json_body(handler)
    base_url = str(payload.get('baseUrl', '')).strip()
    req_path = str(payload.get('path', '')).strip()
    method = str(payload.get('method', 'GET')).upper()
    req_body = payload.get('body', None)

    if method not in ('GET', 'POST'):
        send_json(handler, 400, {'error': 'method must be GET or POST'})
        return True

    try:
        parsed_u = urlparse(base_url)
        if parsed_u.scheme != 'http' or parsed_u.username or parsed_u.password:
            raise ValueError('invalid scheme or credentials')
        if parsed_u.hostname not in ('127.0.0.1', 'localhost'):
            raise ValueError('host must be loopback')
        port = parsed_u.port or 80
        if port not in (11434, 1234, 8080, 8000):
            raise ValueError('port not allowed')
    except Exception as e:
        send_json(handler, 400, {'error': f'invalid baseUrl: {str(e)}'})
        return True

    allowed_paths = ('/v1/models', '/api/tags', '/v1/chat/completions', '/api/chat')
    if req_path not in allowed_paths:
        send_json(handler, 400, {'error': f'path {req_path} not in allowed whitelist'})
        return True

    target_url = f"{parsed_u.scheme}://{parsed_u.hostname}:{port}{req_path}"
    post_data = None
    req_headers = {
        'User-Agent': 'ABDNeuModMakr-Bridge-LocalLlm/1.0',
        'Accept': 'application/json',
    }
    if method == 'POST':
        req_headers['Content-Type'] = 'application/json'
        post_data = json.dumps(req_body or {}).encode('utf-8')

    try:
        opener = urllib.request.build_opener(_NoRedirect)
        preq = urllib.request.Request(target_url, data=post_data, headers=req_headers, method=method)
        with opener.open(preq, timeout=60) as resp:
            resp_status = resp.status
            resp_bytes = resp.read(2 * 1024 * 1024)
            try:
                resp_json = json.loads(resp_bytes.decode('utf-8'))
            except Exception:
                resp_json = {'raw': resp_bytes.decode('utf-8', errors='replace')}

            send_json(handler, 200, {
                'ok': resp_status < 400,
                'status': resp_status,
                'json': resp_json,
            })
            return True
    except urllib.error.HTTPError as he:
        err_bytes = he.read(64 * 1024)
        try:
            err_json = json.loads(err_bytes.decode('utf-8'))
        except Exception:
            err_json = {'error': err_bytes.decode('utf-8', errors='replace')}
        send_json(handler, 200, {
            'ok': False,
            'status': he.code,
            'json': err_json,
        })
        return True
    except Exception as ex:
        send_json(handler, 502, {
            'ok': False,
            'status': 502,
            'error': str(ex),
        })
        return True

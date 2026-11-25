"""HTTP request/response helper utilities for Companion Bridge."""

import json


def send_json(handler, status, payload, indent=None):
    """Serialize payload as UTF-8 JSON and write an HTTP response with CORS headers."""
    body = json.dumps(payload, indent=indent).encode('utf-8')
    handler.send_response(status)
    handler.send_cors_headers()
    handler.send_header('Content-Type', 'application/json')
    handler.send_header('Content-Length', str(len(body)))
    handler.end_headers()
    handler.wfile.write(body)


def send_bytes(handler, status, body, content_type, extra_headers=None):
    """Send raw binary or text payload with CORS and optional extra headers."""
    handler.send_response(status)
    handler.send_cors_headers()
    handler.send_header('Content-Type', content_type)
    if extra_headers:
        for key, value in extra_headers.items():
            handler.send_header(key, value)
    handler.send_header('Content-Length', str(len(body)))
    handler.end_headers()
    handler.wfile.write(body)


def send_empty(handler, status):
    """Send a status-only response with CORS headers."""
    handler.send_response(status)
    handler.send_cors_headers()
    handler.end_headers()


def get_content_length(handler) -> int:
    """Safely parse Content-Length header as an integer."""
    try:
        return int(handler.headers.get('Content-Length', 0))
    except (TypeError, ValueError):
        return 0


def read_raw_body(handler) -> bytes:
    """Read Content-Length bytes from request stream."""
    content_len = get_content_length(handler)
    if content_len <= 0:
        return b''
    return handler.rfile.read(content_len)


def read_json_body(handler) -> dict:
    """Read and parse a JSON object body, returning an empty dict on blank or invalid input."""
    content_len = get_content_length(handler)
    if content_len <= 0:
        return {}
    try:
        parsed = json.loads(handler.rfile.read(content_len).decode('utf-8'))
        return parsed if isinstance(parsed, dict) else {}
    except Exception:
        return {}

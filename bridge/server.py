#!/usr/bin/env python3
"""
ABDNeuModMakr — Local Companion Bridge Server (Fase 10.B)

Modular HTTP entrypoint delegating endpoints to routes_* and bridge support modules.
"""

import argparse
import os
import secrets
import sys

sys.dont_write_bytecode = True

import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from socketserver import ThreadingMixIn
from urllib.parse import urlparse

for _stream in (sys.stdout, sys.stderr):
    if hasattr(_stream, 'reconfigure'):
        _stream.reconfigure(encoding='utf-8', errors='replace')

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from auth import ALLOWED_ORIGINS, BRIDGE_TOKEN, BRIDGE_TOKEN_FILE, MAX_POST_BODY_BYTES
from fs_safety import (
    ALLOWED_MODEL_EXTENSIONS,
    ALLOWED_MODEL_FILENAMES,
    is_safe_rel_path,
    is_safe_slug,
    is_safe_sublibrary,
    safe_join,
)
from http_helpers import get_content_length, send_empty, send_json
from models_mgr import MODEL_REGISTRY
from runtime_caps import DEFAULT_PORT, SERVER_VERSION, get_system_capabilities
import routes_audio
import routes_fs_clone
import routes_fs_move
import routes_fs_read
import routes_fs_scan
import routes_fs_write
import routes_get
import routes_llm
import routes_models
import routes_models_url

_POST_ROUTERS = (
    routes_llm,
    routes_models,
    routes_models_url,
    routes_audio,
    routes_fs_read,
    routes_fs_write,
    routes_fs_move,
    routes_fs_clone,
)


class ThreadedHTTPServer(ThreadingMixIn, HTTPServer):
    daemon_threads = True


class BridgeRequestHandler(BaseHTTPRequestHandler):
    def send_cors_headers(self):
        origin = self.headers.get('Origin', '')
        allowed = origin if origin in ALLOWED_ORIGINS else 'http://127.0.0.1:8388'
        self.send_header('Access-Control-Allow-Origin', allowed)
        self.send_header('Vary', 'Origin')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header(
            'Access-Control-Allow-Headers',
            'Content-Type, X-Target-Sample-Rate, X-Target-Loop-Sec, X-Capabilities, X-Requested-With, X-Bridge-Token',
        )
        self.send_header('Access-Control-Expose-Headers', 'X-AI-Provider, Content-Length, Content-Type')

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_cors_headers()
        self.send_header('Content-Length', '0')
        self.end_headers()

    def require_auth(self):
        provided = (self.headers.get('X-Bridge-Token') or '').strip()
        if not provided or not secrets.compare_digest(provided, BRIDGE_TOKEN):
            send_json(self, 401, {'error': 'unauthorized (missing/invalid X-Bridge-Token)'})
            return False
        return True

    def check_get_origin(self):
        origin = self.headers.get('Origin', '')
        if origin and origin not in ALLOWED_ORIGINS:
            send_json(self, 403, {'error': 'forbidden origin'})
            return False
        return True

    def check_post_origin(self):
        origin = self.headers.get('Origin', '')
        if origin and origin not in ALLOWED_ORIGINS:
            send_json(self, 403, {'error': 'forbidden origin'})
            return False
        return True

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path.rstrip('/')

        if path in ('', '/health', '/api/health'):
            send_json(self, 200, get_system_capabilities(), indent=2)
            return

        if not self.require_auth():
            return

        if routes_get.handle_get(self, path, parsed):
            return
        if routes_fs_scan.handle_fs_scan_get(self, path, parsed):
            return

        send_empty(self, 404)

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path.rstrip('/')
        if not self.check_post_origin():
            return
        if get_content_length(self) > MAX_POST_BODY_BYTES:
            send_json(self, 413, {'error': f'request body too large (max {MAX_POST_BODY_BYTES} bytes)'})
            return
        if not self.require_auth():
            return

        for router in _POST_ROUTERS:
            if router.handle_post(self, path):
                return

        send_empty(self, 404)

    def log_message(self, format, *args):
        sys.stderr.write(f"[{time.strftime('%H:%M:%S')}] {args[0]} - {args[1]} {args[2]}\n")


def run_server(port=DEFAULT_PORT):
    server_address = ('127.0.0.1', port)
    try:
        httpd = ThreadedHTTPServer(server_address, BridgeRequestHandler)
    except OSError:
        print(f"[WARN] Port {port} occupied, attempting fallback to {port + 1}...")
        server_address = ('127.0.0.1', port + 1)
        httpd = ThreadedHTTPServer(server_address, BridgeRequestHandler)

    caps = get_system_capabilities()
    print("=" * 64)
    print("  ABDSynths — NEURON MODELmaker Local AI Companion Bridge")
    print(f"  Version: {SERVER_VERSION}  |  Python: {caps['python']}")
    print(f"  Device: {caps['device']} ({caps['gpu_name']})")
    print(f"  Libraries: NumPy={caps['libraries']['numpy']} SoundFile={caps['libraries']['soundfile']} Torch={caps['libraries']['torch']}")
    print(f"  Listening on: http://127.0.0.1:{server_address[1]}")
    print(f"  [TOKEN] X-Bridge-Token ACTIVO (obligatorio): {BRIDGE_TOKEN} (guardado en {BRIDGE_TOKEN_FILE} — pegalo una vez en Settings -> Companion Bridge)")
    print("  Compatible with Vercel Web & Local UI. Press Ctrl+C to stop.")
    print("=" * 64)

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping Local Companion Bridge...")
        httpd.shutdown()
        httpd.server_close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description="ABDNeuModMakr Local AI Companion Bridge")
    parser.add_argument('--port', type=int, default=DEFAULT_PORT, help=f"Port to listen on (default: {DEFAULT_PORT})")
    args = parser.parse_args()
    run_server(args.port)

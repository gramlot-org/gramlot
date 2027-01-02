"""Loopback-only reference adapter of the server protocol GC-230, for the core tests
and the browser checks. Not a production server or application demo.

``python tests/http_server.py PAGES [--prefix /mount] [--csp POLICY] [--page-ttl SECONDS]`` prints
its base URL (mount prefix included) and serves until stopped. The runtime and the
themes come from the ``gramlot`` package on the path: build the runtime first.
The adapter keeps only the HTTP part: the rules shared by every server are calls of
the core API (``theme_file``, ``companion_file``, ``decode_body``, ``call``, ``close``,
``open_page``, ``close_all``).
"""
import argparse
import asyncio
import json
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from secrets import token_urlsafe
from urllib.parse import unquote, urlsplit

from gramlot.server import GramlotFileServer, InvalidRequest, PageNotFound, ServerCapacity, runtime_asset

from fixture_collection_resources import fixture_collection_resource

OWNER_COOKIE = "gramlot_owner"
JSON_MEDIA_TYPE = "application/json"
ANSWER_MEDIA_TYPE = "application/jsonl"
MEDIA_TYPES = {".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8"}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, status, content=b"", content_type="text/plain; charset=utf-8", headers=()):
        body = content.encode() if isinstance(content, str) else content
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for name, value in headers:
            self.send_header(name, value)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def owner(self):
        morsel = SimpleCookie(self.headers.get("Cookie", "")).get(OWNER_COOKIE)
        return morsel.value if morsel else None

    def dispatch(self):
        url = urlsplit(self.path)
        path, prefix, gramlot = unquote(url.path), self.server.prefix, self.server.gramlot
        if prefix:
            if path == prefix:
                return self.reply(301, headers=[("Location", prefix + "/" + (f"?{url.query}" if url.query else ""))])
            if not path.startswith(prefix + "/"):
                return self.reply(404, "Not found")
            path = path[len(prefix):]
        suffix = Path(path).suffix
        if path == gramlot.runtime_url or path.startswith("/themes/") or suffix in MEDIA_TYPES:
            if self.command not in ("GET", "HEAD"):
                return self.reply(405, "Method not allowed", headers=[("Allow", "GET, HEAD")])
            if path == gramlot.runtime_url:
                return self.reply(200, runtime_asset().read_bytes(), MEDIA_TYPES[".js"])
            collection = fixture_collection_resource(path)
            if collection is not None:
                return self.reply(200, collection, MEDIA_TYPES.get(suffix, "application/octet-stream"))
            filename = gramlot.theme_file(path) or gramlot.companion_file(path)
            if filename is None:
                return self.reply(404, "Not found")
            kind = "application/json" if suffix == ".json" else MEDIA_TYPES.get(suffix, "application/octet-stream")
            return self.reply(200, filename.read_bytes(), kind)
        if path in (gramlot.rpc_url, gramlot.close_url):
            if self.command != "POST":
                return self.reply(405, "Method not allowed", headers=[("Allow", "POST")])
            return self.operation(path)
        if self.command != "GET":
            return self.reply(405, "Method not allowed", headers=[("Allow", "GET")])
        owner = self.owner() or token_urlsafe(24)
        try:
            opened = asyncio.run(gramlot.open_page(path, owner=owner, prefix=prefix))
        except PageNotFound:
            return self.reply(404, "Page not found")
        except ServerCapacity:
            return self.reply(503, "Page registry capacity reached")
        headers = [("Set-Cookie", f"{OWNER_COOKIE}={owner}; Path={prefix or '/'}; HttpOnly; SameSite=Lax")]
        if self.server.csp is not None:
            headers.append(("Content-Security-Policy", self.server.csp.replace("{nonce}", opened.nonce)))
        self.reply(200, opened.html, "text/html; charset=utf-8", headers)

    def operation(self, path):
        gramlot = self.server.gramlot
        if self.headers.get("Content-Type", "").split(";")[0].strip().lower() != JSON_MEDIA_TYPE:
            return self.reply(415, "Expected application/json")
        owner = self.owner()
        try:
            text = gramlot.decode_body(self.rfile.read(int(self.headers.get("Content-Length") or 0)))
            if path == gramlot.rpc_url:
                return self.reply(200, asyncio.run(gramlot.call(text, owner=owner)), ANSWER_MEDIA_TYPE,
                                  [("X-TYTX-Transport", "jsonl")])
            gramlot.close(text, owner=owner)
        except InvalidRequest as error:
            return self.reply(400, str(error))
        self.reply(200, json.dumps({"ok": True}), JSON_MEDIA_TYPE)

    do_GET = do_HEAD = do_POST = do_PUT = do_DELETE = do_PATCH = dispatch


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("pages")
    parser.add_argument("--prefix", default="")
    parser.add_argument("--csp")
    parser.add_argument("--page-ttl", type=float)
    args = parser.parse_args()
    http_server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    http_server.gramlot = GramlotFileServer(args.pages, **({} if args.page_ttl is None else {"page_ttl": args.page_ttl}))
    http_server.prefix = "/" + args.prefix.strip("/") if args.prefix.strip("/") else ""
    http_server.csp = args.csp
    print(f"http://127.0.0.1:{http_server.server_port}{http_server.prefix}", flush=True)
    try:
        http_server.serve_forever()
    finally:
        http_server.gramlot.close_all()


if __name__ == "__main__":
    main()

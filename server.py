#!/usr/bin/env python3
"""Local static server for the game with no-store headers and a 1914 cache-bust redirect."""
import os
import urllib.parse
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

ROOT = os.path.dirname(os.path.abspath(__file__))
CACHE_BUSTER = "10"


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def _strip_conditionals(self):
        for header in ("If-Modified-Since", "If-None-Match"):
            if header in self.headers:
                del self.headers[header]

    def do_GET(self):
        self._strip_conditionals()
        parsed = urllib.parse.urlparse(self.path)
        params = urllib.parse.parse_qs(parsed.query, keep_blank_values=True)
        if parsed.path == "/play.html" and "1914" in params.get("problem", ()) and "cb" not in params:
            query = parsed.query + ("&" if parsed.query else "") + f"cb={CACHE_BUSTER}"
            self.send_response(302)
            self.send_header("Location", f"/play.html?{query}")
            self.end_headers()
            return
        super().do_GET()

    def do_HEAD(self):
        self._strip_conditionals()
        super().do_HEAD()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()
"""Dev server for reviewing the site locally: python tools/serve.py  ->  http://127.0.0.1:8765/

The same as `python -m http.server`, with one difference: every response tells the browser not to
keep a copy (Cache-Control: no-store), so a reload always shows the latest files. The plain server
sends no caching instructions, so browsers reuse old copies on a guess; on 2026-11-27 that left a
stale page loading the old red-pen font beside new styles asking for the new one.
"""
import functools
import http.server
import os

PORT = 8765
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # the repo: this file lives in tools/


class NoStoreHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')                   # never reuse: always fetch fresh
        super().end_headers()


if __name__ == '__main__':
    handler = functools.partial(NoStoreHandler, directory=ROOT)
    print(f'Serving {ROOT} at http://127.0.0.1:{PORT}/ (no caching)')
    http.server.ThreadingHTTPServer(('127.0.0.1', PORT), handler).serve_forever()

"""Local server for «Под клетками» while developing: serves the project root and tells the browser not to cache,
so after an edit a reload always runs the new modules (plain `python3 -m http.server` lets the browser keep old ones).

    python3 tools/serve.py [PORT]      # default 8766, on 127.0.0.1
"""
import functools, http.server, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parents[1]

class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8766
srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(NoCache, directory=str(ROOT)))
print(f'http://127.0.0.1:{port}/')
srv.serve_forever()

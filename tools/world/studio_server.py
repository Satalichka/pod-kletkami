# Serves ROOT (the project: studio.html at /tools/world/studio.html, models at /assets-src/...), saves the PNGs that
# studio.html posts to /save into OUT and the meta it posts to /meta as JSON.
#   python3 tools/world/studio_server.py . /tmp/studio-out 8790   → http://127.0.0.1:8790/tools/world/studio.html
import base64, json, os, re, sys, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial

def handler(out):
    class H(SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
        def end_headers(self):
            self.send_header('Cache-Control', 'no-store'); super().end_headers()
        def do_POST(self):
            data = json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0))).decode())
            if self.path.startswith('/save'):
                name = re.sub(r'[^A-Za-z0-9_\-]', '', data['name'])
                with open(os.path.join(out, name + '.png'), 'wb') as f: f.write(base64.b64decode(data['png'].split(',', 1)[1]))
            elif self.path.startswith('/meta'):
                fn = re.sub(r'[^A-Za-z0-9_\-]', '', data['file'])
                with open(os.path.join(out, fn + '.json'), 'w') as f: json.dump(data['data'], f, indent=1, ensure_ascii=False)
            self.send_response(200); self.end_headers(); self.wfile.write(b'ok')
    return H

def serve(root, out, port, background=False):
    os.makedirs(out, exist_ok=True)
    srv = ThreadingHTTPServer(('127.0.0.1', port), partial(handler(out), directory=root))
    if background: threading.Thread(target=srv.serve_forever, daemon=True).start(); return srv
    srv.serve_forever()

if __name__ == '__main__':
    serve(sys.argv[1], sys.argv[2], int(sys.argv[3]))

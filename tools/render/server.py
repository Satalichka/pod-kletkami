# Tiny local server: serves the scratchpad root and saves rendered sprites sent by render.html.
import base64, json, os, re, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial

ROOT, OUT, PORT = sys.argv[1], sys.argv[2], int(sys.argv[3])
os.makedirs(OUT, exist_ok=True)

class H(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass
    def do_POST(self):
        n = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(n).decode()
        if self.path.startswith('/save'):
            data = json.loads(body)
            name = re.sub(r'[^A-Za-z0-9_\-]', '', data['name'])
            png = base64.b64decode(data['png'].split(',', 1)[1])
            with open(os.path.join(OUT, name + '.png'), 'wb') as f:
                f.write(png)
        elif self.path.startswith('/manifest2'):
            with open(os.path.join(OUT, 'manifest_props.json'), 'w') as f:
                f.write(body)
        elif self.path.startswith('/manifest'):
            with open(os.path.join(OUT, 'manifest.json'), 'w') as f:
                f.write(body)
        self.send_response(200); self.end_headers(); self.wfile.write(b'ok')

ThreadingHTTPServer(('127.0.0.1', PORT), partial(H, directory=ROOT)).serve_forever()

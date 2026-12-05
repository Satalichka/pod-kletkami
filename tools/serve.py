"""Local server for «Под клетками» while developing: serves the project root and tells the browser not to cache,
so after an edit a reload always runs the new modules (plain `python3 -m http.server` lets the browser keep old ones).

    python3 tools/serve.py [PORT]          # default 8766, only this computer (127.0.0.1)
    python3 tools/serve.py [PORT] --lan    # also phones and computers on the same Wi-Fi: prints the address to open

With --lan anyone on that network can open the game while the server runs. Hidden files and folders (.git, .claude…)
are never served.
"""
import functools, http.server, pathlib, socket, sys, urllib.parse

ROOT = pathlib.Path(__file__).resolve().parents[1]

class NoCache(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        parts = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path).split('/')
        if any(p.startswith('.') for p in parts if p):
            self.send_error(404); return None
        return super().send_head()
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

def lan_ip():
    # The address this computer has on the local network (a UDP "connect" sends nothing, it only picks the route).
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try: s.connect(('192.0.2.1', 9)); return s.getsockname()[0]
    except OSError: return None
    finally: s.close()

args = sys.argv[1:]
lan = '--lan' in args
port = next((int(a) for a in args if a.isdigit()), 8766)
# The map asks for many sprites at once; the default listen queue (5) drops some of them (connection reset).
class Server(http.server.ThreadingHTTPServer): request_queue_size = 128; daemon_threads = True
srv = Server(('0.0.0.0' if lan else '127.0.0.1', port), functools.partial(NoCache, directory=str(ROOT)))
print(f'http://127.0.0.1:{port}/')
if lan:
    ip = lan_ip()
    print(f'в той же Wi-Fi сети: http://{ip}:{port}/index.html' if ip else 'адрес в сети не найден: подключитесь к Wi-Fi')
sys.stdout.flush()
srv.serve_forever()

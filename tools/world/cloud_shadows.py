"""Cloud shadows for the map (iteration 7): the ground footprint of KayKit's clouds (Medieval Hexagon Pack,
decoration/nature/cloud_big and cloud_small), seen by the map's camera, blurred soft.

    python3 tools/world/cloud_shadows.py

Writes sprites/fx_cloud_big.webp and sprites/fx_cloud_small.webp: 1 px per CSS px, a dark green-grey with the
shadow in the alpha; the map (src/app/map.js, layoutFx) lays them over the grass at low opacity and lets them drift.
"""
import json, math, pathlib, struct
from PIL import Image, ImageDraw, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / 'assets-src/hex/Assets/gltf/decoration/nature'
CAM = (.45, .62, 1)            # the map camera's direction (tools/world/studio.html)
SIZE = {'cloud_big': 300, 'cloud_small': 200}   # CSS px across
COLOR = (24, 58, 46)

def tris(name):
    g = json.loads((SRC / f'{name}.gltf').read_text()); buf = (SRC / g['buffers'][0]['uri']).read_bytes()
    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; f = {5126: 'f', 5123: 'H', 5125: 'I'}[a['componentType']]
        st = v.get('byteStride') or n * struct.calcsize(f)
        return [struct.unpack_from('<' + f * n, buf, o + k * st) for k in range(a['count'])]
    out = []
    for p in g['meshes'][0]['primitives']:
        P = acc(p['attributes']['POSITION']); I = [i[0] for i in acc(p['indices'])] if 'indices' in p else list(range(len(P)))
        out += [[P[I[k]], P[I[k + 1]], P[I[k + 2]]] for k in range(0, len(I), 3)]
    return out

def main():
    l = math.sqrt(sum(c * c for c in CAM)); d = [c / l for c in CAM]
    r = [d[2], 0, -d[0]]; rl = math.hypot(r[0], r[2]); r = [r[0] / rl, 0, r[2] / rl]
    u = [d[1] * r[2] - d[2] * r[1], d[2] * r[0] - d[0] * r[2], d[0] * r[1] - d[1] * r[0]]
    scr = lambda x, z: (x * r[0] + z * r[2], -(x * u[0] + z * u[2]))   # a ground point (y = 0) on screen
    for name, width in SIZE.items():
        T = [[scr(p[0], p[2]) for p in t] for t in tris(name)]   # the footprint: every triangle dropped to the ground
        xs = [p[0] for t in T for p in t]; ys = [p[1] for t in T for p in t]
        k = width / (max(xs) - min(xs)); pad = int(width * .14)
        W, H = width + 2 * pad, int((max(ys) - min(ys)) * k) + 2 * pad
        m = Image.new('L', (W * 4, H * 4), 0); dr = ImageDraw.Draw(m)
        for t in T: dr.polygon([((p[0] - min(xs)) * k * 4 + pad * 4, (p[1] - min(ys)) * k * 4 + pad * 4) for p in t], fill=255)
        m = m.resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(width * .035))
        img = Image.new('RGBA', (W, H), COLOR + (0,)); img.putalpha(m)
        f = ROOT / f'sprites/fx_{name}.webp'; img.save(f, 'WEBP', quality=80, alpha_quality=70, method=6)
        print(f, (W, H), f.stat().st_size, 'bytes')

if __name__ == '__main__':
    main()

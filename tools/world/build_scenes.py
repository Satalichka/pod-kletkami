"""Renders the map's mini-scenes (MAP_SCENES in tools/world/scenes.js) and puts them into the game.

    python3 tools/world/build_scenes.py                    # all scenes, with animals and people
    python3 tools/world/build_scenes.py m_mill w_mill      # only these (m_ compact, w_ wide)

Needs the packs unpacked in assets-src/ (see tools/world/README.md) and three.js from jsdelivr (network).
Writes sprites/scene_<name>.png (2 px per CSS px) and src/app/scene-data.js: per scene its size and anchor, the door
(where its path to the road starts), wet points (must stand in the river), fx (what moves: spin — a part the map
turns, its picture sprites/scene_<name>_spin<i>.png; smoke — chimney tops; live — people and animals, each a strip
of frames of its clip, sprites/scene_<name>_live<i>.webp) and two masks in CSS px from the anchor,
as spans [dy, dx0, dx1] of CELL-sized cells: body (everything drawn) and foot (what stands on the ground).
The map (src/app/map.js) uses them to find room for each scene and to keep trees off it.
"""
import asyncio, json, math, pathlib, sys, tempfile
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from studio_server import serve

ROOT = pathlib.Path(__file__).resolve().parents[2]
CELL = 6          # CSS px: must match SCENE_CELL in src/app/map.js
PORT = 8797
KINDS = ['person', 'animal']
DEFAULT_ON = ['animal', 'person']   # kinds in the game (all of them since iteration 4); others only with --with

args = sys.argv[1:]
with_kinds = []
if '--with' in args:
    i = args.index('--with'); with_kinds = args[i + 1].split(','); del args[i:i + 2]
skip = [k for k in KINDS if k not in with_kinds and k not in DEFAULT_ON]
only = args

def hull(pts):
    pts = sorted(set(pts))
    cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]

def spans(occ, ax, ay, ppu, w, h):
    """occ(x0, y0, x1, y1) → bool for an output-px box; cells are centred on multiples of CELL from the anchor."""
    c = CELL * ppu; out = []
    j0, j1 = int(-(ay // c)) - 1, int((h - ay) // c) + 1
    i0, i1 = int(-(ax // c)) - 1, int((w - ax) // c) + 1
    for j in range(j0, j1 + 1):
        row = [i for i in range(i0, i1 + 1) if occ(ax + (i - .5) * c, ay + (j - .5) * c, ax + (i + .5) * c, ay + (j + .5) * c)]
        k = 0
        while k < len(row):
            s = k
            while k + 1 < len(row) and row[k + 1] == row[k] + 1: k += 1
            out.append([j * CELL, row[s] * CELL, row[k] * CELL]); k += 1
    return out

def spin_poly(s, n=24):
    """The disc a spinning part sweeps, as a polygon in output px (its face-on circle through the matrix m)."""
    a, b, c, d = s['m']; ox, oy = s['o']; r = s['size'] / 2
    return [(ox + a * r * math.cos(t) + c * r * math.sin(t), oy + b * r * math.cos(t) + d * r * math.sin(t))
            for t in (2 * math.pi * k / n for k in range(n))]

def process(name, png, meta):
    im = Image.open(png).convert('RGBA'); ppu = meta['ppu']
    spins = meta.get('spin', [])
    lives = []   # (meta, frames cropped to what they ever cover, that box in output px)
    for L in meta.get('live', []):
        strips = [L['file']] + ([L['walk']['back']] if L.get('walk') else [])   # a walker has a strip for each way
        fr = []
        for f in strips:
            st = Image.open(png.parent / f'{f}.png').convert('RGBA')
            fr += [st.crop((k * L['w'], 0, (k + 1) * L['w'], L['h'])) for k in range(L['n'])]
        bb = [f.getbbox() for f in fr if f.getbbox()]
        if not bb: continue
        u = (min(q[0] for q in bb), min(q[1] for q in bb), max(q[2] for q in bb), max(q[3] for q in bb))
        lives.append((L, [f.crop(u) for f in fr], (L['x'] + u[0], L['y'] + u[1], L['x'] + u[2], L['y'] + u[3])))
    def reach(L, box):   # the boxes a person or animal covers: where it stands, and where a walker turns back
        x0, y0, x1, y1 = box; w = L.get('walk')
        return [box] + ([(x0 + w['dx'], y0 + w['dy'], x1 + w['dx'], y1 + w['dy'])] if w else [])
    l, t, r, b = im.getbbox() or (0, 0, 1, 1)
    for L, _, box in lives:
        for (x0, y0, x1, y1) in reach(L, box): l, t, r, b = min(l, x0), min(t, y0), max(r, x1), max(b, y1)
    for s in spins:   # a turning sail reaches past the still picture
        P = spin_poly(s); l, t = min(l, min(x for x, y in P)), min(t, min(y for x, y in P)); r, b = max(r, max(x for x, y in P)), max(b, max(y for x, y in P))
    l, t, r, b = int(l) - 2, int(t) - 2, int(r) + 3, int(b) + 3   # past the canvas is fine: crop pads it transparent
    im = im.crop((l, t, r, b)); ax, ay = meta['ax'] - l, meta['ay'] - t
    # foot: the scene's lot on the ground, the convex hull of every item's and decal's ground box (a pasture owns the
    # grass inside its fence too); body: everything drawn, plus the lot
    foot = Image.new('L', im.size, 0)
    ImageDraw.Draw(foot).polygon(hull([(q[k] - l, q[k + 1] - t) for q in meta['foot'] for k in range(0, 8, 2)]), fill=255)
    alpha = Image.eval(im.split()[3], lambda v: 255 if v > 100 else 0)
    alpha.paste(255, mask=foot)
    for s in spins: ImageDraw.Draw(alpha).polygon([(x - l, y - t) for x, y in spin_poly(s)], fill=255)
    for L, fr, box in lives:   # everywhere a person or animal ever reaches (a walker: both ends and the way between)
        ends = reach(L, box)
        for f in fr:
            m = Image.eval(f.split()[3], lambda v: 255 if v > 100 else 0)
            for k in range(5 if len(ends) > 1 else 1):
                x0 = ends[0][0] + (ends[-1][0] - ends[0][0]) * k / 4; y0 = ends[0][1] + (ends[-1][1] - ends[0][1]) * k / 4
                alpha.paste(255, (int(x0 - l), int(y0 - t)), m)
    def frac(img, need):
        def f(x0, y0, x1, y1):
            x0, y0, x1, y1 = max(0, int(x0)), max(0, int(y0)), min(img.width, int(x1)), min(img.height, int(y1))
            if x1 <= x0 or y1 <= y0: return False
            hist = img.crop((x0, y0, x1, y1)).histogram()
            return hist[255] >= need * (x1 - x0) * (y1 - y0)
        return f
    key = name[2:] if name.startswith('m_') else name[2:] + '_wide' if name.startswith('w_') else name
    im.save(ROOT / 'sprites' / f'scene_{key}.png', optimize=True)
    css = lambda p: [round((p[0] - meta['ax']) / ppu, 1), round((p[1] - meta['ay']) / ppu, 1)]
    fx = {}
    for i, s in enumerate(spins):
        img = f'scene_{key}_spin{i}'
        Image.open(png.parent / f'{s["file"]}.png').save(ROOT / 'sprites' / f'{img}.png', optimize=True)
        fx.setdefault('spin', []).append({'img': img, 'at': css(s['o']), 'size': s['size'], 'm': s['m']})
    if meta.get('smoke'): fx['smoke'] = [css(p) for p in meta['smoke']]
    for i, (L, fr, (x0, y0, x1, y1)) in enumerate(lives):
        img = f'scene_{key}_live{i}'; fw, fh = x1 - x0, y1 - y0; n = L['n']
        for part, sfx in [(fr[:n], ''), (fr[n:], 'b')]:
            if not part: continue
            st = Image.new('RGBA', (fw * n, fh))
            for k, f in enumerate(part): st.paste(f, (k * fw, 0))
            st.save(ROOT / 'sprites' / f'{img}{sfx}.webp', quality=88, method=6)   # lossy WebP: a strip in PNG is ~2× bigger
        w = L.get('walk')
        fx.setdefault('live', []).append({'img': img, 'at': css((x0, y0)), 'w': fw, 'h': fh, 'n': n, 'dur': L['dur'], **({'alt': 1} if L.get('alt') else {}),
                                          **({'walk': {'img': img + 'b', 'dx': round(w['dx'] / ppu, 1), 'dy': round(w['dy'] / ppu, 1), 't': w['t']}} if w else {})})
    return key, {'w': im.width, 'h': im.height, 'ax': round(ax, 1), 'ay': round(ay, 1),
                 'door': css(meta['door']) if meta.get('door') else None, 'wet': [css(p) for p in meta.get('wet', [])],
                 **({'fx': fx} if fx else {}),
                 'body': spans(frac(alpha, .08), ax, ay, ppu, im.width, im.height),
                 'foot': spans(frac(foot, .3), ax, ay, ppu, im.width, im.height)}

async def main():
    out = pathlib.Path(tempfile.mkdtemp(prefix='scenes-'))
    serve(str(ROOT), str(out), PORT, background=True)
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        page = await b.new_page()
        page.on('console', lambda m: m.type == 'error' and print('  console:', m.text))
        await page.goto(f'http://127.0.0.1:{PORT}/tools/world/studio.html')
        await page.wait_for_function('!!window.renderScene', timeout=60000)
        names = await page.evaluate("async () => (await import('/tools/world/scenes.js')).MAP_SCENES.map(s => s.name)")
        names = [n for n in names if not only or n in only]
        for n in names:
            await page.evaluate("""async ([n, skip]) => { const M = await import('/tools/world/scenes.js'), S = M.MAP_SCENES.find(s => s.name === n), Z = M.SIZE;
              return renderScene(S, {skip, scale:n.startsWith('w_') ? Z.wide : Z.compact, kindScale:{person:Z.person, animal:Z.animal}, live:M.LIVE}); }""", [n, skip])
            print('rendered', n)
        await b.close()
    data_f = ROOT / 'src/app/scene-data.js'
    data = {}
    if data_f.exists():
        txt = data_f.read_text(); data = json.loads(txt[txt.index('{'):txt.rindex('}') + 1])
    for n in names:
        k, v = process(n, out / f'{n}.png', json.load(open(out / f'meta_scenes_{n}.json')))
        data[k] = v; print(f'  {k}: {v["w"]}×{v["h"]} px, body {len(v["body"])} spans, foot {len(v["foot"])}')
    body = ',\n'.join(f'  {json.dumps(k)}:{json.dumps(v, separators=(",", ":"))}' for k, v in sorted(data.items()))
    data_f.write_text('/* Generated by tools/world/build_scenes.py: do not edit. Mini-scenes of the map: sprite size and anchor (px, 2 per CSS px),\n'
                      '   door and wet points, body and foot masks as [dy, dx0, dx1] spans of 6 px cells (CSS px from the anchor). */\n'
                      f'export const SCN = {{\n{body}\n}};\n')
    print('wrote', data_f.relative_to(ROOT), 'with', len(data), 'scenes;', 'people/animals left out:', skip or 'none')

asyncio.run(main())

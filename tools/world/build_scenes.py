"""Renders the map's mini-scenes (MAP_SCENES in tools/world/scenes.js) and puts them into the game.

    python3 tools/world/build_scenes.py                    # all scenes, with animals and people
    python3 tools/world/build_scenes.py m_mill w_mill      # only these (m_ compact, w_ wide)

Needs the packs unpacked in assets-src/ (see tools/world/README.md) and three.js from jsdelivr (network).
Writes sprites/scene_<name>.png (2 px per CSS px) and src/app/scene-data.js: per scene its size and anchor, the door
(where its path to the road starts), wet points (must stand in the river), fx (what moves: spin — a part the map
turns, its picture sprites/scene_<name>_spin<i>.png; smoke — chimney tops; live — people and animals, each a strip
sheet of frames of its acts, sprites/scene_<name>_live<i>.webp, with the spots it may stand on and the steps between them) and two masks in CSS px from the anchor,
as spans [dy, dx0, dx1] of CELL-sized cells: body (everything drawn) and foot (what stands on the ground).
The map (src/app/map.js) uses them to find room for each scene and to keep trees off it.
"""
import asyncio, json, math, os, pathlib, sys, tempfile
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

def key_of(name):
    """m_mill → mill, w_mill → mill_wide: the scene's name in the game."""
    return name[2:] if name.startswith('m_') else name[2:] + '_wide' if name.startswith('w_') else name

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
    # people and animals: a sheet each (identical animals share one), a row of frames per act and facing; cropped to
    # the box all its frames ever cover. lives: (meta, sheet index, mask of every pixel it ever covers, the frame's
    # top-left from its ground point), sheets: {file: (rows of cropped frames, frame w, h)}
    sheets, lives = {}, []
    for L in meta.get('live', []):
        f = L['file']
        if f not in sheets:
            st = Image.open(png.parent / f'{f}.png').convert('RGBA'); fw, fh = L['fw'], L['fh']
            rows = {}
            for u in L['rows']: rows.setdefault(u['r'], [st.crop((k * fw, u['r'] * fh, (k + 1) * fw, (u['r'] + 1) * fh)) for k in range(u['n'])])
            bb = [fr.getbbox() for row in rows.values() for fr in row if fr.getbbox()]
            box = (min(q[0] for q in bb), min(q[1] for q in bb), max(q[2] for q in bb), max(q[3] for q in bb))
            rows = {r: [fr.crop(box) for fr in row] for r, row in rows.items()}
            mask = Image.new('L', (box[2] - box[0], box[3] - box[1]), 0)
            for row in rows.values():
                for fr in row: mask.paste(255, mask=Image.eval(fr.split()[3], lambda v: 255 if v > 100 else 0))
            sheets[f] = (rows, box, mask, len(sheets))
        rows, box, mask, si = sheets[f]
        lives.append((L, si, mask, (L['ox'] + box[0], L['oy'] + box[1])))
    def spots(L):   # where its frame stands: on each spot and halfway along each step
        P = [tuple(p) for p in L['nodes']]
        return P + [((P[a][0] + P[b][0]) / 2, (P[a][1] + P[b][1]) / 2) for a, b, _ in L['edges']]
    l, t, r, b = im.getbbox() or (0, 0, 1, 1)
    for L, _, mask, (ox, oy) in lives:
        for x, y in spots(L): l, t, r, b = min(l, x + ox), min(t, y + oy), max(r, x + ox + mask.width), max(b, y + oy + mask.height)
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
    for L, _, mask, (ox, oy) in lives:   # everywhere a person or animal ever reaches
        for x, y in spots(L): alpha.paste(255, (int(x + ox - l), int(y + oy - t)), mask)
    def frac(img, need):
        def f(x0, y0, x1, y1):
            x0, y0, x1, y1 = max(0, int(x0)), max(0, int(y0)), min(img.width, int(x1)), min(img.height, int(y1))
            if x1 <= x0 or y1 <= y0: return False
            hist = img.crop((x0, y0, x1, y1)).histogram()
            return hist[255] >= need * (x1 - x0) * (y1 - y0)
        return f
    key = key_of(name)
    im.save(ROOT / 'sprites' / f'scene_{key}.png', optimize=True)
    css = lambda p: [round((p[0] - meta['ax']) / ppu, 1), round((p[1] - meta['ay']) / ppu, 1)]
    fx = {}
    for i, s in enumerate(spins):
        img = f'scene_{key}_spin{i}'
        Image.open(png.parent / f'{s["file"]}.png').save(ROOT / 'sprites' / f'{img}.png', optimize=True)
        fx.setdefault('spin', []).append({'img': img, 'at': css(s['o']), 'size': s['size'], 'm': s['m']})
    if meta.get('smoke'): fx['smoke'] = [css(p) for p in meta['smoke']]
    for f, (rows, box, mask, si) in sheets.items():   # rows keep their index; a row is as long as its frames
        fw, fh = box[2] - box[0], box[3] - box[1]
        st = Image.new('RGBA', (fw * max(len(r) for r in rows.values()), fh * (max(rows) + 1)))
        for r, row in rows.items():
            for k, fr in enumerate(row): st.paste(fr, (k * fw, r * fh))
        st.save(ROOT / 'sprites' / f'scene_{key}_live{si}.webp', quality=80, alpha_quality=80, method=6)   # lossy WebP: PNG is ~2× bigger
    for L, si, mask, (ox, oy) in lives:
        fx.setdefault('live', []).append({'img': f'scene_{key}_live{si}', 'w': round(mask.width / ppu, 1), 'h': round(mask.height / ppu, 1),
            'ax': round(-ox / ppu, 1), 'ay': round(-oy / ppu, 1), 'rows': [[u['act'], u['dir'], u['r'], u['n'], u['dur']] for u in L['rows']],
            'acts': L['acts'], 'nodes': [css(p) for p in L['nodes']], 'edges': L['edges'], 'home': L['home'], 'step': L['stepT'], 'kind': L['kind']})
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
        async def studio():
            page = await b.new_page()
            page.on('console', lambda m: m.type == 'error' and print('  console:', m.text))
            await page.goto(f'http://127.0.0.1:{PORT}/tools/world/studio.html')
            await page.wait_for_function('!!window.renderScene', timeout=60000)
            return page
        page = await studio()
        names = await page.evaluate("async () => (await import('/tools/world/scenes.js')).MAP_SCENES.map(s => s.name)")
        defined = {key_of(n) for n in names}
        names = [n for n in names if not only or n in only]
        # a few studios side by side (a render keeps one core busy); each takes the next scene when it is done
        queue = list(names)
        async def work(page):
            while queue:
                n = queue.pop(0); await render(page, n); print('rendered', n, flush=True)
        async def render(page, n):
            await page.evaluate("""async ([n, skip]) => { const M = await import('/tools/world/scenes.js'), S = M.MAP_SCENES.find(s => s.name === n), Z = M.SIZE;
              return renderScene(S, {skip, scale:n.startsWith('w_') ? Z.wide : Z.compact, kindScale:{person:Z.person, animal:Z.animal}, live:M.LIVE}); }""", [n, skip])
        pages = [page] + [await studio() for _ in range(min(len(names), max(1, min(6, (os.cpu_count() or 2) // 2))) - 1)]
        await asyncio.gather(*(work(q) for q in pages))
        await b.close()
    data_f = ROOT / 'src/app/scene-data.js'
    data = {}
    if data_f.exists():
        txt = data_f.read_text(); data = json.loads(txt[txt.index('{'):txt.rindex('}') + 1])
    for k in [k for k in data if k not in defined]:   # scenes no longer in MAP_SCENES go, with their pictures
        fx = data.pop(k).get('fx', {})
        for f in {f'scene_{k}.png'} | {s['img'] + '.png' for s in fx.get('spin', [])} | {s['img'] + '.webp' for s in fx.get('live', [])}:
            (ROOT / 'sprites' / f).unlink(missing_ok=True)
        print(f'  {k}: removed')
    for n in names:
        k, v = process(n, out / f'{n}.png', json.load(open(out / f'meta_scenes_{n}.json')))
        data[k] = v; print(f'  {k}: {v["w"]}×{v["h"]} px, body {len(v["body"])} spans, foot {len(v["foot"])}')
    body = ',\n'.join(f'  {json.dumps(k)}:{json.dumps(v, separators=(",", ":"))}' for k, v in sorted(data.items()))
    data_f.write_text('/* Generated by tools/world/build_scenes.py: do not edit. Mini-scenes of the map: sprite size and anchor (px, 2 per CSS px),\n'
                      '   door and wet points, body and foot masks as [dy, dx0, dx1] spans of 6 px cells (CSS px from the anchor). */\n'
                      f'export const SCN = {{\n{body}\n}};\n')
    print('wrote', data_f.relative_to(ROOT), 'with', len(data), 'scenes;', 'people/animals left out:', skip or 'none')

asyncio.run(main())

"""Exports the meshes of an old .blend (2.7x, uncompressed) to glTF without Blender: one .gltf per root object
(its child objects baked in), flat-shaded triangles with the loop (vertex) colours, or the material colour without them.

    python3 tools/world/blend2gltf.py ~/Downloads/FarmAnimals_v1.1.blend assets-src/farmanimals

Reads the file's own SDNA, so struct offsets come from the file. Only what the map's low-poly props use:
MVert/MPoly/MLoop/MLoopCol, the object's world matrix (obmat) and parent, material diffuse colour.
Blender is Z-up; glTF is Y-up: (x, y, z) → (x, z, -y).
"""
import base64, json, math, pathlib, struct, sys

class Blend:
    def __init__(self, path):
        d = self.d = pathlib.Path(path).read_bytes()
        if d[:7] != b'BLENDER': raise SystemExit('not an uncompressed .blend (a gzip one: gunzip it first)')
        self.ps = 8 if d[7:8] == b'-' else 4; self.e = '<' if d[8:9] == b'v' else '>'
        self.blocks, self.by_ptr = [], {}
        off = 12; hs = 16 + self.ps
        while off < len(d):
            code = d[off:off + 4].rstrip(b'\0').decode('latin1')
            size, = struct.unpack(self.e + 'i', d[off + 4:off + 8])
            ptr, = struct.unpack(self.e + ('Q' if self.ps == 8 else 'I'), d[off + 8:off + 8 + self.ps])
            sdna, count = struct.unpack(self.e + 'ii', d[off + 8 + self.ps:off + hs])
            b = {'code': code, 'off': off + hs, 'size': size, 'ptr': ptr, 'sdna': sdna, 'count': count}
            self.blocks.append(b); self.by_ptr[ptr] = b
            if code == 'DNA1': self._dna(off + hs)
            if code == 'ENDB': break
            off += hs + size

    def _dna(self, o):
        d, e = self.d, self.e
        def tag(t):
            nonlocal o
            assert d[o:o + 4] == t, (t, d[o:o + 4]); o += 4
        def strs(n):
            nonlocal o
            out = []
            for _ in range(n):
                j = d.index(b'\0', o); out.append(d[o:j].decode('latin1')); o = j + 1
            o = (o + 3) & ~3; return out
        tag(b'SDNA'); tag(b'NAME'); n, = struct.unpack(e + 'i', d[o:o + 4]); o += 4; names = strs(n)
        tag(b'TYPE'); n, = struct.unpack(e + 'i', d[o:o + 4]); o += 4; types = strs(n)
        tag(b'TLEN'); tlen = struct.unpack(e + f'{len(types)}h', d[o:o + 2 * len(types)]); o += 2 * len(types); o = (o + 3) & ~3
        tag(b'STRC'); n, = struct.unpack(e + 'i', d[o:o + 4]); o += 4
        self.structs = []   # [(type name, {field: (offset, type, name)})]
        for _ in range(n):
            t, nf = struct.unpack(e + 'hh', d[o:o + 4]); o += 4; fields = {}; at = 0
            for _ in range(nf):
                ft, fn = struct.unpack(e + 'hh', d[o:o + 4]); o += 4; name = names[fn]
                arr = 1
                for part in name.split('[')[1:]: arr *= int(part.split(']')[0])
                size = self.ps * arr if ('*' in name or '(' in name) else tlen[ft] * arr
                key = name.lstrip('*').split('[')[0].replace('(', '').replace(')', '')
                fields[key] = (at, types[ft], name); at += size
            self.structs.append((types[t], fields, tlen[t]))
        self.sidx = {s[0]: i for i, s in enumerate(self.structs)}

    def field(self, struct_name, base, key, fmt=None):
        off, t, name = self.structs[self.sidx[struct_name]][1][key]
        if '*' in name: fmt = 'Q' if self.ps == 8 else 'I'
        fmt = fmt or {'float': 'f', 'int': 'i', 'short': 'h', 'char': 'b', 'uchar': 'B'}[t]
        n = 1
        for part in name.split('[')[1:]: n *= int(part.split(']')[0])
        if t == 'char' and n > 1 and '*' not in name: return self.d[base + off:base + off + n].split(b'\0')[0].decode('latin1')
        v = struct.unpack(self.e + fmt * n, self.d[base + off:base + off + struct.calcsize(fmt) * n])
        return v[0] if n == 1 else v

    def arr(self, ptr, struct_name):
        b = self.by_ptr.get(ptr)
        if not b: return []
        size = self.structs[self.sidx[struct_name]][2]
        return [b['off'] + i * size for i in range(b['size'] // size)]

def mat4(m):   # Blender obmat[4][4]: obmat[c] is column c
    return [[m[c * 4 + r] for c in range(4)] for r in range(4)]
def mul(a, b): return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]
def inv(m):    # affine inverse
    r = [[m[j][i] for j in range(3)] for i in range(3)]
    # general 3x3 inverse (non-uniform scale allowed)
    a = [row[:3] for row in m[:3]]
    det = a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) - a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) + a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0])
    c = lambda i, j: ((a[(j + 1) % 3][(i + 1) % 3] * a[(j + 2) % 3][(i + 2) % 3]) - (a[(j + 1) % 3][(i + 2) % 3] * a[(j + 2) % 3][(i + 1) % 3])) / det
    r = [[c(i, j) for j in range(3)] for i in range(3)]
    t = [-sum(r[i][k] * m[k][3] for k in range(3)) for i in range(3)]
    return [r[0] + [t[0]], r[1] + [t[1]], r[2] + [t[2]], [0, 0, 0, 1]]
def apply(m, p): return [sum(m[i][k] * p[k] for k in range(3)) + m[i][3] for i in range(3)]
def srgb2lin(c): return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4

def main(src, out):
    B = Blend(src); out = pathlib.Path(out); out.mkdir(parents=True, exist_ok=True)
    obs = {}
    for b in B.blocks:
        if b['code'] != 'OB': continue
        o = b['off']
        name_at = o + B.structs[B.sidx['Object']][1]['id'][0] + B.structs[B.sidx['ID']][1]['name'][0]   # Object.id.name, 'OB' + name
        obs[b['ptr']] = {'name': B.d[name_at:name_at + 66].split(b'\0')[0].decode('latin1')[2:],
                         'parent': B.field('Object', o, 'parent'), 'data': B.field('Object', o, 'data'),
                         'type': B.field('Object', o, 'type'), 'mat': mat4(B.field('Object', o, 'obmat'))}
    kids = {}
    for p, ob in obs.items(): kids.setdefault(ob['parent'], []).append(p)
    def mesh_tris(ob, M):
        mb = B.by_ptr.get(ob['data'])
        if not mb or mb['code'] != 'ME': return []
        mo = mb['off']
        verts = [B.field('MVert', v, 'co') for v in B.arr(B.field('Mesh', mo, 'mvert'), 'MVert')]
        polys = [(B.field('MPoly', p, 'loopstart'), B.field('MPoly', p, 'totloop'), B.field('MPoly', p, 'mat_nr')) for p in B.arr(B.field('Mesh', mo, 'mpoly'), 'MPoly')]
        loops = [B.field('MLoop', l, 'v') for l in B.arr(B.field('Mesh', mo, 'mloop'), 'MLoop')]
        cols = [tuple(B.field('MLoopCol', c, k, 'B') for k in 'rgb') for c in B.arr(B.field('Mesh', mo, 'mloopcol'), 'MLoopCol')]   # DNA says char: read unsigned
        # material diffuse colours (Mesh.mat → Material*), multiplied in
        mats = []
        for mp in [B.field('Mesh', mo, 'mat')]:
            mb2 = B.by_ptr.get(mp)
            if mb2:
                for k in range(mb2['size'] // B.ps):
                    ptr, = struct.unpack(B.e + ('Q' if B.ps == 8 else 'I'), B.d[mb2['off'] + k * B.ps:mb2['off'] + (k + 1) * B.ps])
                    m = B.by_ptr.get(ptr)
                    mats.append((B.field('Material', m['off'], 'r'), B.field('Material', m['off'], 'g'), B.field('Material', m['off'], 'b')) if m else (1, 1, 1))
        tris = []
        for ls, n, mn in polys:
            idx = list(range(ls, ls + n)); mc = mats[mn] if mn < len(mats) else (1, 1, 1)
            for k in range(1, n - 1):
                tri = []
                for li in (idx[0], idx[k], idx[k + 1]):
                    p = apply(M, list(verts[loops[li]]))
                    c = cols[li] if cols else (255, 255, 255)
                    tri.append(([p[0], p[2], -p[1]], [srgb2lin(c[j] / 255) * (1 if cols else mc[j]) for j in range(3)]))   # vertex colours replace the material colour
                tris.append(tri)
        return tris
    roots = [p for p, ob in obs.items() if not ob['parent'] or ob['parent'] not in obs]
    for r in roots:
        R = obs[r]; base = inv(R['mat'])
        # keep the root's own scale and rotation, drop its place in the file's scene
        keep = [row[:] for row in R['mat']]; keep[0][3] = keep[1][3] = keep[2][3] = 0
        tris, stack = [], [r]
        while stack:
            p = stack.pop(); stack += kids.get(p, [])
            tris += mesh_tris(obs[p], mul(keep, mul(base, obs[p]['mat'])))
        if not tris: continue
        pos, nor, col = [], [], []
        for t in tris:
            a, b_, c = (v[0] for v in t)
            u = [b_[i] - a[i] for i in range(3)]; v = [c[i] - a[i] for i in range(3)]
            n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; l = math.sqrt(sum(x * x for x in n)) or 1
            for p, cc in t: pos += p; nor += [x / l for x in n]; col += cc + [1]
        nv = len(pos) // 3
        buf = struct.pack(f'<{len(pos)}f', *pos) + struct.pack(f'<{len(nor)}f', *nor) + struct.pack(f'<{len(col)}f', *col)
        mn = [min(pos[i::3]) for i in range(3)]; mx = [max(pos[i::3]) for i in range(3)]
        g = {'asset': {'version': '2.0', 'generator': 'blend2gltf.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}],
             'nodes': [{'name': R['name'], 'mesh': 0}],
             'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'COLOR_0': 2}, 'material': 0}]}],
             'materials': [{'name': 'vtx', 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': 1}}],
             'buffers': [{'byteLength': len(buf), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(buf).decode()}],
             'bufferViews': [{'buffer': 0, 'byteOffset': 0, 'byteLength': nv * 12}, {'buffer': 0, 'byteOffset': nv * 12, 'byteLength': nv * 12},
                             {'buffer': 0, 'byteOffset': nv * 24, 'byteLength': nv * 16}],
             'accessors': [{'bufferView': 0, 'componentType': 5126, 'count': nv, 'type': 'VEC3', 'min': mn, 'max': mx},
                           {'bufferView': 1, 'componentType': 5126, 'count': nv, 'type': 'VEC3'},
                           {'bufferView': 2, 'componentType': 5126, 'count': nv, 'type': 'VEC4'}]}
        f = out / f'{R["name"]}.gltf'; f.write_text(json.dumps(g))
        print(f'{f}: {len(tris)} triangles, size {[round(mx[i] - mn[i], 2) for i in range(3)]} (x, y up, z)')

if __name__ == '__main__':
    main(*sys.argv[1:3])

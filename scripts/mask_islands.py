"""Cleans a surface mask in 3D: each triangle takes the majority surface of its UV footprint, then a few
rounds of majority smoothing over neighbouring triangles (shared 3D positions) remove speckle while keeping
real part boundaries; the result is rasterised back to UV. For modules where texture colour alone is
ambiguous (e.g. RIBBON sisal top). Run after surface_masks.py.

usage: python3 scripts/mask_islands.py <ID> [iterations=4] [--soft-up THR]
       --soft-up: faces whose normal points up (n.y > THR) are the soft surface, the rest wood (metal kept) —
       for parts whose top is entirely one covering, verified against the original render (RIBBON: sisal top).
(rewrites public/collection/masks/<ID>.png, prints stats)
"""
import io, json, struct, sys
import numpy as np
from PIL import Image, ImageDraw

CT = {5120: ('i1', 127), 5121: ('u1', 255), 5122: ('i2', 32767), 5123: ('u2', 65535), 5125: ('u4', 1), 5126: ('f4', 1)}

def acc(j, b0, b, i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; dt, sc = CT[a['componentType']]
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    stride = bv.get('byteStride'); o = b0 + bv.get('byteOffset', 0) + a.get('byteOffset', 0); isz = np.dtype(dt).itemsize
    if stride and stride != isz * n:
        raw = np.frombuffer(b[o:o + stride * a['count']], np.uint8).reshape(a['count'], stride)[:, :isz * n].copy().view(dt).reshape(a['count'], n)
    else:
        raw = np.frombuffer(b[o:o + isz * n * a['count']], dt).reshape(a['count'], n)
    x = raw.astype(np.float64)
    return x / sc if a.get('normalized') else x

args = [a for a in sys.argv[1:]]
SOFT_UP = float(args[args.index('--soft-up') + 1]) if '--soft-up' in args else None
if SOFT_UP is not None: del args[args.index('--soft-up'):args.index('--soft-up') + 2]
ID = args[0]; ITER = int(args[1]) if len(args) > 1 else 4; N = 512; OUT = f'public/collection/masks/{ID}.png'
b = open(f'public/collection/{ID}.lite.glb', 'rb').read(); jl = struct.unpack_from('<I', b, 12)[0]
j = json.loads(b[20:20 + jl]); b0 = 20 + jl + 8
pr = j['meshes'][0]['primitives'][0]
P = acc(j, b0, b, pr['attributes']['POSITION']); UV = acc(j, b0, b, pr['attributes']['TEXCOORD_0'])
I = acc(j, b0, b, pr['indices']).astype(np.int64).reshape(-1, 3)
m = np.asarray(Image.open(OUT).convert('RGB')) > 127

# 1) per-triangle majority over its UV footprint (sampled at centroid + vertices + edge midpoints)
uv = UV[I]; pts = [uv.mean(1)] + [uv[:, k] for k in range(3)] + [(uv[:, k] + uv[:, (k + 1) % 3]) / 2 for k in range(3)]
votes = np.zeros((len(I), 4))
for q in pts:
    x = np.clip((q[:, 0] * N).astype(int), 0, N - 1); y = np.clip((q[:, 1] * N).astype(int), 0, N - 1)
    s = m[y, x]; votes[:, :3] += s; votes[:, 3] += ~s.any(-1)
cls = np.where(votes[:, :3].sum(1) > 0, votes[:, :3].argmax(1), -1)

# 2) 3D adjacency through welded positions (UV seams split vertices, geometry does not)
_, weld = np.unique(np.round(P, 5), axis=0, return_inverse=True); weld = weld.ravel()
W = weld[I]
from collections import defaultdict
v2t = defaultdict(list)
for t, tri in enumerate(W):
    for v in tri: v2t[v].append(t)
nbr = [np.unique(np.concatenate([v2t[v] for v in tri])) for tri in W]
for _ in range(ITER):
    new = cls.copy()
    for t, nb in enumerate(nbr):
        c = cls[nb]; c = c[c >= 0]
        if len(c): new[t] = np.bincount(c, minlength=3).argmax()
    cls = new

if SOFT_UP is not None:
    v = P[I]; nrm = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]); nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-12)
    cls = np.where(cls == 2, 2, np.where(nrm[:, 1] > SOFT_UP, 1, 0))

# 3) rasterise back to UV
out = np.zeros((N, N, 3), np.uint8); img = [Image.new('L', (N, N), 0) for _ in range(3)]; dr = [ImageDraw.Draw(i) for i in img]
for t, c in enumerate(cls):
    if c >= 0: dr[c].polygon([tuple(p) for p in UV[I[t]] * N], fill=255)
for k in range(3): out[..., k] = np.asarray(img[k])
# gutter: grow each surface 6 px into empty UV space (no seams from texture filtering)
from PIL import ImageFilter
for _ in range(3):
    empty = ~(out > 127).any(-1)
    grown = [np.asarray(Image.fromarray(out[..., k]).filter(ImageFilter.MaxFilter(5))) for k in range(3)]
    for k in range(3):
        take = empty & (grown[k] > 127) & ~np.stack([(grown[q] > 127) for q in range(k)], -1).any(-1) if k else empty & (grown[k] > 127)
        out[..., k][take] = 255
Image.fromarray(out).save(OUT, optimize=True)

pbr = j['materials'][0]['pbrMetallicRoughness']; im = j['images'][j['textures'][pbr['baseColorTexture']['index']]['source']]; bv = j['bufferViews'][im['bufferView']]
col = np.asarray(Image.open(io.BytesIO(b[b0 + bv.get('byteOffset', 0):b0 + bv.get('byteOffset', 0) + bv['byteLength']])).convert('RGB').resize((N, N), Image.BILINEAR), np.float32) / 255
lin = np.where(col <= 0.04045, col / 12.92, ((col + 0.055) / 1.055) ** 2.4); lum = lin @ np.array([0.2126, 0.7152, 0.0722], np.float32)
a = out > 127
print(json.dumps({ID: {n: {'cover': round(float(a[..., k].mean()), 3), 'mean': round(float(lum[a[..., k]].mean()), 4) if a[..., k].any() else 0} for k, n in enumerate(['wood', 'soft', 'metal'])}}))

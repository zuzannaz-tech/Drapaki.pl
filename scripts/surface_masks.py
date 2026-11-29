"""Derive per-module SURFACE MASKS from the baked PBR textures (UV space).

R = wood, G = soft surface (fabric / sisal), B = metal.  Written as public/collection/masks/<ID>.png
(512 px) plus mean linear luminance per surface (JSON on stdout) — used by the material shader to
re-tint a surface while keeping its own detail (grain, weave, fibres).

usage: python3 scripts/surface_masks.py <ID> [<ID> ...]   (reads public/collection/<ID>.lite.glb)
"""
import io, json, struct, sys
from PIL import Image, ImageFilter
import numpy as np

def textures(path):
    b = open(path, 'rb').read()
    jl = struct.unpack_from('<I', b, 12)[0]
    j = json.loads(b[20:20 + jl]); bin0 = 20 + jl + 8
    def img(tex_index):
        im = j['images'][j['textures'][tex_index]['source']]; bv = j['bufferViews'][im['bufferView']]
        o = bin0 + bv.get('byteOffset', 0)
        return Image.open(io.BytesIO(b[o:o + bv['byteLength']])).convert('RGB')
    pbr = j['materials'][0]['pbrMetallicRoughness']
    color = img(pbr['baseColorTexture']['index'])
    mr = img(pbr['metallicRoughnessTexture']['index']) if 'metallicRoughnessTexture' in pbr else None
    return color, mr

out = {}
for ID in sys.argv[1:]:
    color, mr = textures(f'public/collection/{ID}.lite.glb')
    N = 512
    c = np.asarray(color.resize((N, N), Image.BILINEAR), dtype=np.float32) / 255.0
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    lum = lin @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    mx, mn = c.max(-1), c.min(-1)
    sat = np.where(mx > 1e-4, (mx - mn) / np.maximum(mx, 1e-4), 0)
    metal = np.zeros((N, N), bool)
    if mr is not None:
        m = np.asarray(mr.resize((N, N), Image.BILINEAR), dtype=np.float32)[..., 2] / 255.0  # glTF: metalness in B
        metal = m > 0.5
    soft = (~metal) & (lum > 0.32) & (sat < 0.26)
    wood = (~metal) & (~soft) & (lum > 0.012)
    mask = np.stack([wood, soft, metal], -1).astype(np.uint8) * 255
    im = Image.fromarray(mask).filter(ImageFilter.MedianFilter(5))
    im.save(f'public/collection/masks/{ID}.png', optimize=True)
    a = np.asarray(im) > 127
    stats = {}
    for k, name in enumerate(['wood', 'soft', 'metal']):
        cover = float(a[..., k].mean())
        stats[name] = {'cover': round(cover, 3), 'mean': round(float(lum[a[..., k]].mean()), 4) if cover > 0 else 0}
    out[ID] = stats
print(json.dumps(out))

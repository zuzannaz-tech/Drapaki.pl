"""Build a valid GLB from a TRUNCATED upload, keeping only buffer views that arrived complete.

Textures whose image data is incomplete are removed from the material (reported on stdout).
Geometry views must be complete, otherwise the script fails. Intended as a temporary measure
until the full file is re-sent.

usage: python3 scripts/salvage_truncated_glb.py in.glb out.glb
"""
import json, struct, sys

b = open(sys.argv[1], 'rb').read()
jl = struct.unpack_from('<I', b, 12)[0]
j = json.loads(b[20:20 + jl])
bin0 = 20 + jl + 8
avail = len(b) - bin0
ok = [bv.get('byteOffset', 0) + bv['byteLength'] <= avail for bv in j['bufferViews']]

geom_views = set()
for m in j['meshes']:
    for p in m['primitives']:
        for a in list(p['attributes'].values()) + ([p['indices']] if 'indices' in p else []):
            geom_views.add(j['accessors'][a]['bufferView'])
bad_geom = [v for v in geom_views if not ok[v]]
if bad_geom:
    sys.exit(f'geometry incomplete (views {bad_geom}) — cannot salvage')

lost_images = {i for i, im in enumerate(j['images']) if not ok[im['bufferView']]}
lost_textures = {t for t, tex in enumerate(j['textures']) if tex['source'] in lost_images}
for mat in j['materials']:
    pbr = mat.get('pbrMetallicRoughness', {})
    for key in ('baseColorTexture', 'metallicRoughnessTexture'):
        if key in pbr and pbr[key]['index'] in lost_textures:
            print('removed', key); del pbr[key]
            if key == 'metallicRoughnessTexture':
                pbr['metallicFactor'] = 0.0; pbr['roughnessFactor'] = 0.8
    for key in ('normalTexture', 'occlusionTexture', 'emissiveTexture'):
        if key in mat and mat[key]['index'] in lost_textures:
            print('removed', key); del mat[key]

# remap textures / images / views
keep_tex = [t for t in range(len(j['textures'])) if t not in lost_textures]
keep_img = [i for i in range(len(j['images'])) if i not in lost_images]
tmap = {o: n for n, o in enumerate(keep_tex)}; imap = {o: n for n, o in enumerate(keep_img)}
for mat in j['materials']:
    pbr = mat.get('pbrMetallicRoughness', {})
    for ref in [pbr.get('baseColorTexture'), pbr.get('metallicRoughnessTexture'), mat.get('normalTexture'), mat.get('occlusionTexture'), mat.get('emissiveTexture')]:
        if ref: ref['index'] = tmap[ref['index']]
j['textures'] = [dict(j['textures'][t], source=imap[j['textures'][t]['source']]) for t in keep_tex]
j['images'] = [j['images'][i] for i in keep_img]

keep_views = [v for v in range(len(j['bufferViews'])) if ok[v]]
vmap = {}
out = bytearray()
for v in keep_views:
    bv = j['bufferViews'][v]
    while len(out) % 4: out.append(0)
    data = b[bin0 + bv.get('byteOffset', 0): bin0 + bv.get('byteOffset', 0) + bv['byteLength']]
    bv = dict(bv, byteOffset=len(out)); out += data
    vmap[v] = bv
new_views = [vmap[v] for v in keep_views]
idx = {v: n for n, v in enumerate(keep_views)}
for a in j['accessors']:
    if 'bufferView' in a: a['bufferView'] = idx[a['bufferView']]
for im in j['images']: im['bufferView'] = idx[im['bufferView']]
j['bufferViews'] = new_views
while len(out) % 4: out.append(0)
j['buffers'] = [{'byteLength': len(out)}]
j.setdefault('asset', {}).setdefault('extras', {})['salvaged'] = {'reason': 'truncated upload', 'removedImages': len(lost_images)}
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
total = 12 + 8 + len(js) + 8 + len(out)
with open(sys.argv[2], 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, total)); f.write(struct.pack('<II', len(js), 0x4E4F534A) + js); f.write(struct.pack('<II', len(out), 0x004E4942) + bytes(out))
print(sys.argv[2], f'{total/1e6:.2f} MB, lost images: {len(lost_images)}')

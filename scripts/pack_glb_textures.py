"""Re-encode the textures embedded in a GLB (geometry untouched).

usage: python3 scripts/pack_glb_textures.py in.glb out.glb <color_px> <normal_px> <mr_px>
color: original bytes kept when color_px equals the source size; otherwise JPEG q90.
normal: JPEG q92 (alpha dropped); metallic-roughness: JPEG q88.
"""
import io, json, struct, sys
from PIL import Image

src, dst, cpx, npx, mpx = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
b = open(src, 'rb').read()
jl = struct.unpack_from('<I', b, 12)[0]
j = json.loads(b[20:20 + jl])
bin0 = 20 + jl + 8
views = j['bufferViews']
blobs = [b[bin0 + v.get('byteOffset', 0): bin0 + v.get('byteOffset', 0) + v['byteLength']] for v in views]

def enc(data, px, q, keep_if_same):
    im = Image.open(io.BytesIO(data))
    if keep_if_same and im.size[0] == px and data[:2] == b'\xff\xd8':
        return data
    im = im.convert('RGB')
    if im.size[0] != px:
        im = im.resize((px, px), Image.LANCZOS)
    out = io.BytesIO()
    im.save(out, 'JPEG', quality=q, optimize=True)
    return out.getvalue()

# texture role from the material (works for unnamed images too)
role = {}
for m in j.get('materials', []):
    pbr = m.get('pbrMetallicRoughness', {})
    for key, r in (('normalTexture', 'normal'),):
        if key in m: role[j['textures'][m[key]['index']]['source']] = r
    if 'metallicRoughnessTexture' in pbr: role[j['textures'][pbr['metallicRoughnessTexture']['index']]['source']] = 'mr'
    if 'baseColorTexture' in pbr: role[j['textures'][pbr['baseColorTexture']['index']]['source']] = 'color'

for k, im in enumerate(j['images']):
    name = im.get('name', '') or role.get(k, '')
    i = im['bufferView']
    if 'normal' in name:
        blobs[i] = enc(blobs[i], npx, 92, False)
    elif 'metallic' in name or name == 'mr':
        blobs[i] = enc(blobs[i], mpx, 88, False)
    else:
        blobs[i] = enc(blobs[i], cpx, 90, True)
    im['mimeType'] = 'image/jpeg'

out_bin = bytearray()
for v, blob in zip(views, blobs):
    while len(out_bin) % 4:
        out_bin.append(0)
    v['byteOffset'] = len(out_bin)
    v['byteLength'] = len(blob)
    out_bin += blob
while len(out_bin) % 4:
    out_bin.append(0)
j['buffers'][0]['byteLength'] = len(out_bin)
js = json.dumps(j, separators=(',', ':')).encode()
js += b' ' * ((4 - len(js) % 4) % 4)
total = 12 + 8 + len(js) + 8 + len(out_bin)
with open(dst, 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, total))
    f.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
    f.write(struct.pack('<II', len(out_bin), 0x004E4942) + bytes(out_bin))
print(dst, f'{total/1e6:.2f} MB')

"""Convert a GLB into an equivalent self-contained glTF JSON (buffer embedded as base64).

Used only for hosts that cannot serve .glb (e.g. the private claude.ai preview).
usage: python3 scripts/glb_to_gltf_json.py in.glb out.gltf.json
"""
import base64, json, struct, sys

b = open(sys.argv[1], 'rb').read()
jl = struct.unpack_from('<I', b, 12)[0]
j = json.loads(b[20:20 + jl])
bl = struct.unpack_from('<I', b, 20 + jl)[0]
binary = b[20 + jl + 8: 20 + jl + 8 + bl]
j['buffers'][0]['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(binary).decode()
open(sys.argv[2], 'w').write(json.dumps(j, separators=(',', ':')))

// Build a lighter LOD of a single-mesh GLB (Boska Anomalia web exports).
// Geometry is simplified with meshoptimizer; the ORIGINAL attribute encoding
// (KHR_mesh_quantization, node matrix, material, textures) is kept as-is —
// only the index buffer changes and unused vertices are dropped.
//
// usage: node scripts/lod_glb.mjs in.glb out.glb <targetTriangles>
import fs from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer/meshopt_simplifier.module.js';

const [src, dst, targetStr] = process.argv.slice(2);
const target = Number(targetStr);
const b = fs.readFileSync(src);
const jl = b.readUInt32LE(12);
const j = JSON.parse(b.subarray(20, 20 + jl).toString());
const bin = b.subarray(20 + jl + 8, 20 + jl + 8 + b.readUInt32LE(20 + jl));

const CSIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const view = (acc) => {
  const bv = j.bufferViews[acc.bufferView];
  const elem = CSIZE[acc.componentType] * NCOMP[acc.type];
  return { start: (bv.byteOffset || 0) + (acc.byteOffset || 0), stride: bv.byteStride || elem, elem };
};
const readFloat = (acc) => {
  const { start, stride } = view(acc);
  const n = NCOMP[acc.type];
  const out = new Float32Array(acc.count * n);
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const get = { 5120: (o) => dv.getInt8(o), 5121: (o) => dv.getUint8(o), 5122: (o) => dv.getInt16(o, true), 5123: (o) => dv.getUint16(o, true), 5125: (o) => dv.getUint32(o, true), 5126: (o) => dv.getFloat32(o, true) }[acc.componentType];
  for (let i = 0; i < acc.count; i++) for (let c = 0; c < n; c++) out[i * n + c] = get(start + i * stride + c * CSIZE[acc.componentType]);
  return out;
};

if (j.meshes.length !== 1 || j.meshes[0].primitives.length !== 1) throw new Error('expected one mesh / one primitive');
const prim = j.meshes[0].primitives[0];
const idxAcc = j.accessors[prim.indices];
const indices = Uint32Array.from(readFloat(idxAcc));
const pos = readFloat(j.accessors[prim.attributes.POSITION]);

await MeshoptSimplifier.ready;
const targetIdx = Math.min(indices.length, target * 3);
const [simplified, err] = MeshoptSimplifier.simplify(indices, pos, 3, targetIdx, 0.01);

// compact vertices
const remap = new Int32Array(pos.length / 3).fill(-1);
const order = [];
for (const v of simplified) if (remap[v] < 0) (remap[v] = order.length), order.push(v);
const newIdx = Uint32Array.from(simplified, (v) => remap[v]);

// rebuild buffer: attributes (original encoding, tightly packed) + indices + untouched images
const chunks = [];
let offset = 0;
const push = (buf) => {
  const pad = (4 - (offset % 4)) % 4;
  if (pad) chunks.push(Buffer.alloc(pad)), (offset += pad);
  const at = offset;
  chunks.push(buf);
  offset += buf.length;
  return at;
};
const newViews = [];
const newAccessors = j.accessors.map((a) => ({ ...a }));
for (const [name, ai] of Object.entries(prim.attributes)) {
  const acc = j.accessors[ai];
  const { start, stride, elem } = view(acc);
  const out = Buffer.alloc(order.length * elem);
  order.forEach((v, i) => bin.copy(out, i * elem, start + v * stride, start + v * stride + elem));
  newViews.push({ buffer: 0, byteOffset: push(out), byteLength: out.length, target: 34962 });
  Object.assign(newAccessors[ai], { bufferView: newViews.length - 1, byteOffset: 0, count: order.length });
  if (name === 'POSITION') {
    const p = new Float32Array(order.length * 3);
    // keep min/max consistent with the stored (quantized) values
    const raw = readFloat(acc);
    const mn = [Infinity, Infinity, Infinity];
    const mx = [-Infinity, -Infinity, -Infinity];
    order.forEach((v, i) => {
      for (let c = 0; c < 3; c++) {
        const x = raw[v * 3 + c];
        p[i * 3 + c] = x;
        mn[c] = Math.min(mn[c], x);
        mx[c] = Math.max(mx[c], x);
      }
    });
    newAccessors[ai].min = mn;
    newAccessors[ai].max = mx;
  }
}
const use16 = order.length < 65536;
const ib = use16 ? Buffer.from(Uint16Array.from(newIdx).buffer) : Buffer.from(newIdx.buffer);
newViews.push({ buffer: 0, byteOffset: push(ib), byteLength: ib.length, target: 34963 });
Object.assign(newAccessors[prim.indices], { bufferView: newViews.length - 1, byteOffset: 0, count: newIdx.length, componentType: use16 ? 5123 : 5125 });
delete newAccessors[prim.indices].min;
delete newAccessors[prim.indices].max;
for (const im of j.images) {
  const bv = j.bufferViews[im.bufferView];
  const data = bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
  newViews.push({ buffer: 0, byteOffset: push(Buffer.from(data)), byteLength: data.length });
  im.bufferView = newViews.length - 1;
}
const pad = (4 - (offset % 4)) % 4;
if (pad) chunks.push(Buffer.alloc(pad)), (offset += pad);
j.bufferViews = newViews;
j.accessors = newAccessors;
j.buffers = [{ byteLength: offset }];
j.asset = { ...j.asset, extras: { ...(j.asset.extras || {}), lod: { targetTriangles: target, triangles: newIdx.length / 3, sourceTriangles: indices.length / 3, error: err } } };
let js = Buffer.from(JSON.stringify(j));
js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
const body = Buffer.concat(chunks);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + js.length + 8 + body.length, 8);
const jh = Buffer.alloc(8);
jh.writeUInt32LE(js.length, 0);
jh.writeUInt32LE(0x4e4f534a, 4);
const bh = Buffer.alloc(8);
bh.writeUInt32LE(body.length, 0);
bh.writeUInt32LE(0x004e4942, 4);
fs.writeFileSync(dst, Buffer.concat([header, jh, js, bh, body]));
console.log(`${dst}: ${indices.length / 3} → ${newIdx.length / 3} tris, ${pos.length / 3} → ${order.length} verts, error ${err.toFixed(4)}`);

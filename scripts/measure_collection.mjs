// Measure attachment geometry of the collection GLBs (model units, after the node matrix).
// usage: node scripts/measure_collection.mjs public/collection/<NAME>.lite.glb ...
import fs from 'node:fs';
const CS = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
for (const f of process.argv.slice(2)) {
  const b = fs.readFileSync(f);
  const jl = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + jl).toString());
  const bin = b.subarray(20 + jl + 8);
  const acc = j.accessors[j.meshes[0].primitives[0].attributes.POSITION];
  const bv = j.bufferViews[acc.bufferView];
  const stride = bv.byteStride || CS[acc.componentType] * 3;
  const m = j.nodes[0].matrix || [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const P = [];
  for (let i = 0; i < acc.count; i++) {
    const o = (bv.byteOffset || 0) + (acc.byteOffset || 0) + i * stride;
    const r = [0, 1, 2].map((c) => (acc.componentType === 5126 ? bin.readFloatLE(o + c * 4) : bin.readUInt16LE(o + c * 2)));
    P.push([r[0] * m[0] + m[12], r[1] * m[5] + m[13], r[2] * m[10] + m[14]]);
  }
  const mn = [0, 1, 2].map((c) => Math.min(...P.map((p) => p[c])));
  const mx = [0, 1, 2].map((c) => Math.max(...P.map((p) => p[c])));
  // end slabs (5 % of the extent) on ±x and ±z: centroid + count → where a bracket is
  const slab = (axis, sign) => {
    const lim = sign > 0 ? mx[axis] - (mx[axis] - mn[axis]) * 0.05 : mn[axis] + (mx[axis] - mn[axis]) * 0.05;
    const S = P.filter((p) => (sign > 0 ? p[axis] >= lim : p[axis] <= lim));
    const c = [0, 1, 2].map((k) => S.reduce((a, p) => a + p[k], 0) / S.length);
    const ys = S.map((p) => p[1]);
    return { n: S.length, c: c.map((v) => +v.toFixed(4)), yMin: +Math.min(...ys).toFixed(4), yMax: +Math.max(...ys).toFixed(4) };
  };
  const name = f.split('/').pop().replace('.lite.glb', '');
  console.log(JSON.stringify({ name, min: mn.map((v) => +v.toFixed(4)), max: mx.map((v) => +v.toFixed(4)), px: slab(0, 1), nx: slab(0, -1), pz: slab(2, 1), nz: slab(2, -1) }));
}

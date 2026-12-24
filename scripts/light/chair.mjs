// Writes the armchair as plain triangles for bake.cpp: node chair.mjs <objects.glb> <out.txt>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { writeFileSync } from 'node:fs';
await MeshoptDecoder.ready;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(process.argv[2]);
const node = doc.getRoot().listNodes().find((n) => n.getName() === 'ArmChair_01');
const out = [];
const visit = (n) => {
  const m = n.getMesh();
  if (m) for (const p of m.listPrimitives()) {
    const pos = p.getAttribute('POSITION'), nor = p.getAttribute('NORMAL'), idx = p.getIndices();
    const w = n.getWorldMatrix(), a = [], b = [], e = [0, 0, 0];
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, e); a.push(w[0]*e[0]+w[4]*e[1]+w[8]*e[2]+w[12], w[1]*e[0]+w[5]*e[1]+w[9]*e[2]+w[13], w[2]*e[0]+w[6]*e[1]+w[10]*e[2]+w[14]);
      nor.getElement(i, e); const v=[w[0]*e[0]+w[4]*e[1]+w[8]*e[2], w[1]*e[0]+w[5]*e[1]+w[9]*e[2], w[2]*e[0]+w[6]*e[1]+w[10]*e[2]]; const l=Math.hypot(...v)||1; b.push(v[0]/l,v[1]/l,v[2]/l);
    }
    out.push({ mat: p.getMaterial().getName(), a, b, idx: Array.from(idx.getArray()) });
  }
  n.listChildren().forEach(visit);
};
visit(node);
let t = `${out.reduce((n, o) => n + o.a.length / 3, 0)} ${out.reduce((n, o) => n + o.idx.length / 3, 0)}\n`, base = 0, tri = '';
for (const o of out) { for (let i = 0; i < o.a.length; i += 3) t += [...o.a.slice(i, i + 3), ...o.b.slice(i, i + 3)].map((x) => x.toFixed(5)).join(' ') + '\n'; for (let i = 0; i < o.idx.length; i += 3) tri += o.idx.slice(i, i + 3).map((x) => x + base).join(' ') + '\n'; base += o.a.length / 3; }
writeFileSync(process.argv[3], t + tri);

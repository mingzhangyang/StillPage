/*
 * Puts the scanned things on the beach into public/shore/objects.glb, small enough to be fetched.
 *
 *   npm install --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
 *   node scripts/shore/objects.mjs <folder>
 *
 * The folder holds the 1k glTF versions from https://polyhaven.com (CC0), each in a folder of its
 * own: <name>/<name>.gltf with its .bin and textures.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
const [, , folder, modules = '.'] = process.argv;
const need = createRequire(path.resolve(modules, 'x.js'));
const { NodeIO } = need('@gltf-transform/core');
const { ALL_EXTENSIONS } = need('@gltf-transform/extensions');
const { dedup, meshopt, prune, simplify, textureCompress, unpartition, weld } = need('@gltf-transform/functions');
const { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = need('meshoptimizer');
const sharp = need('sharp');

/** Name, which share of its triangles stays, how far they may be off, size of its pictures. */
const THINGS = [
  ['wicker_basket_02', 0.55, 0.004, 512], ['wooden_lantern_01', 0.7, 0.004, 512], ['lambis_shell', 0.35, 0.006, 512],
  ['dead_tree_trunk_02', 0.06, 0.02, 1024], ['coast_rocks_05', 0.006, 0.02, 1024],
];
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const all = await io.read(path.join(folder, THINGS[0][0], `${THINGS[0][0]}.gltf`));
const root = all.getRoot();
const { mergeDocuments } = need('@gltf-transform/functions');
const small = async (doc, [name, ratio, error, size]) => {
  await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], quality: 78 }));
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  const holder = doc.createNode(name);
  for (const child of scene.listChildren()) holder.addChild(child);
  scene.addChild(holder);
  let n = 0;
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) n += p.getIndices().getCount() / 3;
  console.log(name, n, 'triangles');
};
await small(all, THINGS[0]);
const main = root.getDefaultScene() ?? root.listScenes()[0];
for (const thing of THINGS.slice(1)) {
  const doc = await io.read(path.join(folder, thing[0], `${thing[0]}.gltf`));
  await small(doc, thing);
  mergeDocuments(all, doc);
}
for (const scene of root.listScenes()) if (scene !== main) { for (const child of scene.listChildren()) main.addChild(child); scene.dispose(); }
await all.transform(dedup(), prune(), unpartition(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
await io.write(new URL('../../public/shore/objects.glb', import.meta.url).pathname, all);

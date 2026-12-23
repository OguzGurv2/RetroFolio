import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, weld, quantize, reorder, join } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'; import fs from 'fs';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; const [,, a, b] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const d = await io.read(a); let tris = 0, prims = 0;
for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) { tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3; prims++; for (const s of p.listSemantics()) if (/TANGENT|COLOR/.test(s)) p.setAttribute(s, null); }
await d.transform(dedup({ propertyTypes: ['Material', 'Texture'] }), weld(), prune({ keepAttributes: true, keepLeaves: true, keepExtras: true }), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14 }));
d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(b, d); console.log({ tris, prims, bytes: fs.statSync(b).size });

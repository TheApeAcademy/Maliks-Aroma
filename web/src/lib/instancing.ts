import { BatchedMesh, type BufferGeometry, type Material, Matrix4, type Mesh, type Object3D } from "three";

/** Layer the original product meshes move to: not drawn by the camera, still hit by the raycaster. */
export const PICK_LAYER = 1;

type Batch = { material: Material; geometries: Map<BufferGeometry, number>; placed: { mesh: Mesh; geometry: BufferGeometry; matrix: Matrix4 }[] };

/** Batches can only mix geometries whose attributes are laid out the same way. */
function layout(g: BufferGeometry): string {
  const attrs = Object.entries(g.attributes)
    .map(([k, a]) => `${k}:${a.itemSize}:${a.normalized}:${a.array.constructor.name}`)
    .sort()
    .join(",");
  return `${attrs}|${g.index ? g.index.array.constructor.name : "none"}`;
}

/**
 * Draw all the bottles with a handful of draw calls.
 *
 * Blender exports each design once and places it many times. Here every product mesh is gathered by
 * material into a BatchedMesh, which draws all of a material's geometry (every design, every copy) in
 * one call and culls each copy against the view by itself. The bottles go from about 2,500 draws to
 * one per material. Batches sit under `root`, so they turn with the stand.
 *
 * The original meshes stay in place on PICK_LAYER: invisible to the camera but still what hover and
 * click hit, with their product data. Returns an undo function.
 */
export function instanceProducts(root: Object3D): () => void {
  root.updateMatrixWorld(true);
  const toRoot = new Matrix4().copy(root.matrixWorld).invert();
  const batches = new Map<string, Batch>();
  const moved: Mesh[] = [];

  root.traverse((slot) => {
    if (slot.userData.zb_type !== "product-slot") return;
    slot.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh || Array.isArray(m.material)) return;
      const key = `${m.material.uuid}|${layout(m.geometry)}`;
      let b = batches.get(key);
      if (!b) batches.set(key, (b = { material: m.material, geometries: new Map(), placed: [] }));
      b.geometries.set(m.geometry, -1);
      b.placed.push({ mesh: m, geometry: m.geometry, matrix: new Matrix4().multiplyMatrices(toRoot, m.matrixWorld) });
      m.layers.set(PICK_LAYER);
      moved.push(m);
    });
  });

  const added: BatchedMesh[] = [];
  for (const b of batches.values()) {
    let verts = 0;
    let indices = 0;
    for (const g of b.geometries.keys()) {
      verts += g.attributes.position.count;
      indices += g.index ? g.index.count : 0;
    }
    const bm = new BatchedMesh(b.placed.length, verts, indices || undefined, b.material);
    for (const g of b.geometries.keys()) b.geometries.set(g, bm.addGeometry(g));
    for (const p of b.placed) {
      const id = bm.addInstance(b.geometries.get(p.geometry)!);
      bm.setMatrixAt(id, p.matrix);
      p.mesh.userData.zbBatch = { bm, id }; // so one bottle can be lifted off the stand
    }
    bm.name = `Bottles_${b.material.name}`;
    bm.raycast = () => {}; // picking goes through the original meshes
    root.add(bm);
    added.push(bm);
  }

  return () => {
    for (const bm of added) {
      root.remove(bm);
      bm.dispose();
    }
    for (const m of moved) {
      m.layers.set(0);
      delete m.userData.zbBatch;
    }
  };
}

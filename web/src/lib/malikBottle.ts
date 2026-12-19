import { Box3, Group, type Mesh, type Object3D } from "three";

/** Malik's bottle for the boutique: one light model (built in Blender), placed on every product slot. */
export const MALIK_URL = "/models/malik-bottle.glb";

/**
 * Put Malik's bottle on every product slot of `root`, in place of whatever design the slot was built with.
 * Each copy stands where the old bottle stood, on the same base, at the old bottle's height, and faces the
 * same way. The slot keeps its product data, so hover, click and the close-up work as before. Meshes share
 * geometry and materials, so the instancing that follows draws them all in a few calls. Runs once per slot.
 */
export function placeMalikBottles(root: Object3D, bottle: Object3D) {
  bottle.updateMatrixWorld(true);
  const parts: Mesh[] = [];
  bottle.traverse((o) => void ((o as Mesh).isMesh && parts.push(o as Mesh)));
  if (!parts.length) return;
  const own = new Box3().setFromObject(bottle);
  const height = own.max.y - own.min.y;

  const slots: Object3D[] = [];
  root.traverse((o) => void (o.userData.zb_type === "product-slot" && !o.userData.zbMalik && slots.push(o)));
  for (const slot of slots) {
    // the old bottle's extent in the slot's own space
    const box = new Box3();
    const old: Mesh[] = [];
    const take = (m: Mesh) => {
      m.geometry.computeBoundingBox();
      box.union(m.geometry.boundingBox!.clone().applyMatrix4(m.matrix));
      old.push(m);
    };
    if ((slot as Mesh).isMesh) continue; // every slot is a group of parts; a bare mesh slot is left as it is
    slot.children.forEach((c) => (c as Mesh).isMesh && take(c as Mesh));
    if (box.isEmpty()) continue;
    const k = (box.max.y - box.min.y) / height;

    const copy = new Group();
    copy.name = "MalikBottle";
    for (const p of parts) {
      const m = p.clone(false);
      m.matrix.copy(p.matrixWorld);
      m.matrix.decompose(m.position, m.quaternion, m.scale);
      copy.add(m);
    }
    copy.scale.setScalar(k);
    copy.position.set((box.min.x + box.max.x) / 2, box.min.y - own.min.y * k, (box.min.z + box.max.z) / 2);
    old.forEach((m) => slot.remove(m));
    slot.add(copy);
    slot.userData.zbMalik = true;
  }
}

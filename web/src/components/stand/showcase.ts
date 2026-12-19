import { Box3, Color, Group, type Material, type Mesh, MeshPhysicalMaterial, type Object3D, Quaternion, Vector3 } from "three";

/**
 * The tapped bottle itself, for the close-up: a copy of that slot's own model (its shape, cap and colour),
 * made solid so it reads as a product in the hand rather than see-through glass. Centred on a pivot so it
 * turns about its own axis, the same size and angle it stood at on the stand.
 */
export function slotBottle(slot: Object3D, standTurn: number): Group {
  slot.updateWorldMatrix(true, true);
  const inner = slot.clone(true);
  // The oil's own colour, to tint the solid glass with.
  let oil: Color | null = null;
  inner.traverse((o) => {
    const m = o as Mesh;
    const mt = m.isMesh ? ((Array.isArray(m.material) ? m.material[0] : m.material) as MeshPhysicalMaterial) : null;
    if (mt && !oil && /oil|liquid|juice|perfume|fill/i.test(mt.name) && mt.color) oil = mt.color.clone();
  });
  inner.traverse((o) => {
    const m = o as Mesh;
    o.layers.set(0);
    o.visible = true;
    delete o.userData.zbBatch;
    if (!m.isMesh) return;
    const src = (Array.isArray(m.material) ? m.material[0] : m.material) as MeshPhysicalMaterial & Material;
    const mat = src.clone() as MeshPhysicalMaterial;
    if (/malik/i.test(src.name) && /glass/i.test(src.name)) {
      // Malik's clear glass stays see-through in the close-up, so his oil shows inside it as it does in the photos
      mat.transmission = 0;
      mat.transparent = true;
      mat.opacity = 0.2;
      mat.depthWrite = false;
      mat.roughness = 0.02;
      mat.metalness = 0;
      if ("clearcoat" in mat) mat.clearcoat = 1;
    } else if (mat.transparent || (mat.transmission ?? 0) > 0 || mat.opacity < 1) {
      mat.transparent = false;
      mat.opacity = 1;
      if ("transmission" in mat) mat.transmission = 0;
      mat.depthWrite = true;
      mat.roughness = Math.min(mat.roughness ?? 0.1, 0.12);
      mat.metalness = 0;
      if ("clearcoat" in mat) mat.clearcoat = 1;
      // Clear glass shows the oil inside; coloured glass keeps its own colour.
      if (oil && mat.color && /clear|frosted/i.test(src.name)) mat.color.copy(oil as Color).multiplyScalar(0.85);
    }
    if ("envMapIntensity" in mat) mat.envMapIntensity = Math.max(mat.envMapIntensity ?? 1, 1.6);
    m.material = mat;
    m.renderOrder = /malik/i.test(src.name) && /glass/i.test(src.name) ? 21 : 20;
  });
  // Its size and angle on the stand, less the stand's own turn (the pivot carries that).
  const ws = new Vector3(), wq = new Quaternion();
  slot.getWorldScale(ws);
  slot.getWorldQuaternion(wq);
  inner.position.set(0, 0, 0);
  inner.scale.copy(ws);
  inner.quaternion.copy(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -standTurn).multiply(wq));
  inner.updateMatrixWorld(true);
  const box = new Box3().setFromObject(inner);
  inner.position.sub(box.getCenter(new Vector3()));
  const pivot = new Group();
  pivot.add(inner);
  pivot.userData.localHeight = Math.max(0.02, box.max.y - box.min.y);
  pivot.userData.baseScale = 1;
  return pivot;
}

export function disposeBottle(pivot: Group) {
  pivot.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) mat.dispose();
  });
  pivot.removeFromParent();
}

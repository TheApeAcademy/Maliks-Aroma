import { Box3, Color, Group, type Mesh, MeshPhysicalMaterial, type Object3D, Vector3 } from "three";

export const BOTTLE_URL = "/models/malik-bottle.glb";

/**
 * The real Malik's bottle (octagonal glass, gold collar, domed cap, "MALIK'S FRAGRANCE"), for the
 * close-up: every oil is sold in it. Cloned from the loaded model with its own materials, tuned for
 * three (glTF carries no oil volume), centred on a pivot so it turns about its own axis. It starts the
 * size of the tapped bottle on the stand.
 */
export function malikBottle(model: Object3D, slot: Object3D): Group {
  const inner = model.clone(true);
  inner.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    const src = m.material as MeshPhysicalMaterial;
    const mat = src.clone() as MeshPhysicalMaterial;
    if (/^oil/i.test(src.name)) {
      mat.color = new Color(1, 0.8, 0.45);
      mat.transmission = 1;
      mat.roughness = 0.02;
      mat.ior = 1.47;
      mat.thickness = 0.2;
      mat.attenuationColor = new Color(0.82, 0.38, 0.05);
      mat.attenuationDistance = 0.05;
    } else if (/^glass/i.test(src.name)) {
      mat.transmission = 1;
      mat.roughness = 0.015;
      mat.ior = 1.5;
      mat.thickness = 0.04;
      mat.specularIntensity = 1;
    } else {
      // Gold: collar, cap, lettering.
      mat.metalness = 1;
      mat.roughness = /\.001$/.test(src.name) ? 0.3 : 0.16;
      mat.color = new Color(1.0, 0.74, 0.36);
    }
    mat.envMapIntensity = 2.2;
    m.material = mat;
    m.renderOrder = 20;
  });
  const box = new Box3().setFromObject(inner);
  const centre = box.getCenter(new Vector3());
  inner.position.sub(centre);
  const pivot = new Group();
  pivot.add(inner);
  const modelH = box.max.y - box.min.y;
  const slotBox = new Box3().setFromObject(slot, true);
  pivot.userData.localHeight = modelH;
  pivot.userData.baseScale = Math.max(0.02, slotBox.max.y - slotBox.min.y) / modelH;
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

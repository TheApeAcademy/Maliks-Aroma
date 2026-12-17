import {
  CanvasTexture,
  Box3,
  type Material,
  type Mesh,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from "three";

/**
 * What makes glass, oil and metal read as real:
 * - Glass: index of refraction 1.5, a few millimetres of wall thickness (so it bends what is behind it),
 *   a touch of dispersion (rainbow fringes on edges) and stronger reflections of the lights.
 * - Oil: absorbs light with depth (Beer's law), so it is pale at the edges and rich in the middle,
 *   instead of a flat painted colour.
 * - Metal (caps, collars, lettering): stronger reflections, a little smoother.
 * glTF from Blender carries only basic transmission, so these are set here by material name.
 */
export function tuneMaterials(root: Object3D, refraction: boolean) {
  const done = new Set<Material>();
  root.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      if (done.has(mat) || mat.userData.zbTuned) continue; // effects can run twice: tune once
      done.add(mat);
      mat.userData.zbTuned = true;
      const name = mat.name ?? "";
      if (mat instanceof MeshPhysicalMaterial && mat.transmission > 0) {
        if (name.startsWith("Liquid_")) {
          mat.ior = 1.47;
          mat.thickness = 0.03;
          mat.attenuationColor.copy(mat.color);
          mat.attenuationDistance = 0.025;
          mat.color.lerp(mat.attenuationColor.clone().setScalar(1), 0.6); // the depth carries the colour now
          mat.roughness = 0.02;
          mat.envMapIntensity = 1.3;
        } else {
          mat.ior = 1.5;
          mat.thickness = 0.004;
          mat.specularIntensity = 1;
          mat.envMapIntensity = 1.8;
          if (refraction) mat.dispersion = 0.6;
          if (mat.roughness < 0.05) mat.roughness = 0.0;
        }
        mat.needsUpdate = true;
      } else if (mat instanceof MeshStandardMaterial && mat.metalness > 0.5) {
        mat.envMapIntensity = 1.5;
        mat.roughness = Math.max(0.06, mat.roughness * 0.75);
      }
    }
  });
}

/** Soft radial shadow, darkest under the bottle, fading out a little beyond its footprint. */
function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.45, "rgba(255,255,255,0.75)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

/**
 * Contact shadows: the lightmap is too coarse to show where each bottle meets its shelf, so the bottles
 * looked like they floated. One instanced soft shadow under every product, one draw call in all.
 */
export function addContactShadows(roots: Object3D[]): () => void {
  const slots: Object3D[] = [];
  for (const r of roots) r.traverse((o) => o.userData.zb_type === "product-slot" && slots.push(o));
  if (!slots.length) return () => {};
  const mat = new MeshBasicMaterial({
    color: 0x000000,
    alphaMap: shadowTexture(),
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  mat.userData.zbShadow = true; // stays out of the story light (black on black in the dark)
  const geo = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const mesh = new InstancedMesh(geo, mat, slots.length);
  mesh.name = "ContactShadows";
  mesh.raycast = () => {};
  const box = new Box3();
  const size = new Vector3();
  const pos = new Vector3();
  const m4 = new Matrix4();
  slots.forEach((s, i) => {
    box.setFromObject(s);
    box.getSize(size);
    pos.set((box.min.x + box.max.x) / 2, box.min.y + 0.0015, (box.min.z + box.max.z) / 2);
    const w = Math.max(size.x, size.z) * 1.7;
    m4.compose(pos, new Quaternion(), new Vector3(w, 1, w));
    mesh.setMatrixAt(i, m4);
  });
  mesh.instanceMatrix.needsUpdate = true;
  roots[0].add(mesh);
  return () => {
    roots[0].remove(mesh);
    geo.dispose();
    mat.dispose();
  };
}

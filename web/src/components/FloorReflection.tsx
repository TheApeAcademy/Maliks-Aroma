"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  HalfFloatType,
  type Mesh,
  Matrix4,
  MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  Plane,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
} from "three";
import { patchMaterial, type ReflectionUniforms } from "@/lib/bakedMaterials";

/** Meshes that make up the polished floor (travertine and the marble rivers), all at height 0. */
const FLOOR = /^(Floor|FloorRiver_)/;
const STRENGTH = 2.2;

/**
 * A planar mirror for the floor, like three's Reflector but feeding the floor's own (lightmapped)
 * material: each frame the room is rendered once more from a camera mirrored in the floor, and the
 * floor shader adds that image with Fresnel, so the counter glow and lights reflect in the stone.
 */
/** `scale`: reflection resolution as a share of the screen (the image is softened anyway). */
export function FloorReflection({ root, scale }: { root: Object3D; scale: number }) {
  const { gl, scene, camera, size } = useThree();

  const state = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
    const uniforms: ReflectionUniforms = {
      zbReflTex: { value: target.texture },
      zbReflMatrix: { value: new Matrix4() },
      zbReflTexel: { value: new Vector2(1, 1) },
      zbReflStrength: { value: STRENGTH },
    };
    return { target, uniforms, cam: new PerspectiveCamera(), meshes: [] as Mesh[], patched: new WeakSet<object>() };
  }, []);

  useEffect(() => {
    const dpr = gl.getPixelRatio();
    const w = Math.max(1, Math.round(size.width * dpr * scale));
    const h = Math.max(1, Math.round(size.height * dpr * scale));
    state.target.setSize(w, h);
    state.uniforms.zbReflTexel.value.set(1 / w, 1 / h);
  }, [gl, size, state, scale]);

  useEffect(() => () => state.target.dispose(), [state]);

  const tmp = useMemo(
    () => ({ n: new Vector3(0, 1, 0), o: new Vector3(), view: new Vector3(), look: new Vector3(), tgt: new Vector3(), m: new Matrix4(), plane: new Plane(), clip: new Vector4(), q: new Vector4() }),
    [],
  );

  useFrame(() => {
    // Patch the floor once its lightmapped material is in place.
    if (state.meshes.length === 0) {
      root.traverse((o) => {
        const m = o as Mesh;
        if (m.isMesh && FLOOR.test(m.name)) state.meshes.push(m);
      });
    }
    for (const m of state.meshes) {
      const mat = m.material as MeshStandardMaterial;
      // Tracked here, not in userData: a clone can share its userData object with the original.
      if (!(mat instanceof MeshStandardMaterial) || state.patched.has(mat) || !mat.lightMap) continue;
      const own = mat.clone();
      state.patched.add(own);
      own.envMapIntensity = 0; // the mirror image replaces the probe's reflection here
      patchMaterial(own, { reflection: state.uniforms });
      m.material = own;
    }

    // Mirror the camera in the plane y = 0 (three's Reflector, with an oblique near plane).
    const cam = camera as PerspectiveCamera;
    const rc = state.cam;
    const { n, o, view, look, tgt, m, plane, clip, q } = tmp;
    view.setFromMatrixPosition(cam.matrixWorld);
    if (view.y <= 0) return;
    view.subVectors(o, view).reflect(n).negate().add(o);
    m.extractRotation(cam.matrixWorld);
    look.set(0, 0, -1).applyMatrix4(m).add(tgt.setFromMatrixPosition(cam.matrixWorld));
    tgt.subVectors(o, look).reflect(n).negate().add(o);
    rc.position.copy(view);
    rc.up.set(0, 1, 0).applyMatrix4(m).reflect(n);
    rc.lookAt(tgt);
    rc.far = cam.far;
    rc.updateMatrixWorld();
    rc.projectionMatrix.copy(cam.projectionMatrix);

    const tm = state.uniforms.zbReflMatrix.value;
    tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    tm.multiply(rc.projectionMatrix).multiply(rc.matrixWorldInverse);

    plane.setFromNormalAndCoplanarPoint(n, o).applyMatrix4(rc.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const p = rc.projectionMatrix.elements;
    q.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    p[2] = clip.x;
    p[6] = clip.y;
    p[10] = clip.z + 1 - 0.003;
    p[14] = clip.w;
    rc.projectionMatrixInverse.copy(rc.projectionMatrix).invert();

    for (const mesh of state.meshes) mesh.visible = false;
    const prev = gl.getRenderTarget();
    gl.setRenderTarget(state.target);
    gl.state.buffers.depth.setMask(true);
    gl.clear();
    gl.render(scene, rc);
    gl.setRenderTarget(prev);
    for (const mesh of state.meshes) mesh.visible = true;
  });

  return null;
}

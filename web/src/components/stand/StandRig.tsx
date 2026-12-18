"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Box3, type Material, type Mesh, type Object3D, type PerspectiveCamera, Vector2, Vector3 } from "three";
import { PRODUCTS } from "@/components/landing/catalogue";
import { postState } from "@/components/story/state";
import { moveAt, STAND_CENTER, standDepth, walkAt } from "./path";
import { standEvents, standState, type StandOil } from "./state";

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How close (metres) the tap's ray must pass to a bottle's centre. */
const REACH = 0.07;
/** Pointer travel (px) below which a press counts as a tap, not a drag. */
const TAP = 6;
/** How far from the stand the visitor can turn it and pick bottles (the move must have arrived). */
export const INTERACTIVE_FROM = 0.97;

function isShown(o: Object3D) {
  for (let q: Object3D | null = o; q; q = q.parent) if (!q.visible) return false;
  const m = o as Mesh;
  if (!m.isMesh) return false;
  const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as Material & { transmission?: number };
  return !(mat.transparent || (mat.transmission ?? 0) > 0);
}
function slotOf(o: Object3D | null): Object3D | null {
  for (let q = o; q; q = q.parent) if (q.userData.zb_type === "product-slot") return q;
  return null;
}

/**
 * The camera for the boutique-to-stand move, then the live stand: drag to turn it, tap a bottle to open
 * its panel. Every bottle on the stand carries one of the 44 real oils.
 */
export function StandRig() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const raycaster = useThree((s) => s.raycaster);
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);

  // The stand's root (it turns as one piece) and its bottles, each given a real oil.
  const stand = useMemo(() => {
    let root: Object3D | null = null;
    const slots: Object3D[] = [];
    scene.traverse((o) => {
      if (o.userData.zb_type === "product-slot" && o.userData.zone === "prestige-stand") slots.push(o);
    });
    if (slots[0]) {
      root = slots[0];
      // Climb to the stand model itself: the object whose parent is the scene's model group.
      while (root.parent && root.parent.parent && root.parent.parent !== scene) root = root.parent;
    }
    // Top branch first, then round the trunk: the catalogue reads down the tree.
    const w = new Vector3();
    const order = slots
      .map((o) => {
        o.getWorldPosition(w);
        return { o, y: Math.round(w.y * 4) / 4, a: Math.atan2(w.x - STAND_CENTER.x, w.z - STAND_CENTER.z) };
      })
      .sort((p, q) => q.y - p.y || p.a - q.a);
    const oils = new Map<Object3D, StandOil>();
    order.forEach(({ o }, i) => oils.set(o, { ...PRODUCTS[i % PRODUCTS.length], slot: o.uuid }));
    return { root, slots, oils };
  }, [scene]);

  useEffect(() => {
    standEvents.ready([...stand.oils.values()]);
    return () => void (postState.dof.amount = 0);
  }, [stand]);

  const cur = useRef({ pos: new Vector3(), tgt: new Vector3(), init: false });
  const tmp = useMemo(() => ({ p: new Vector3(), t: new Vector3(), ndc: new Vector2() }), []);
  const reduce = useRef(false);
  useEffect(() => {
    reduce.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    camera.fov = 55;
    camera.updateProjectionMatrix();
    (window as unknown as { __zbCamera?: unknown }).__zbCamera = camera;
  }, [camera]);

  // Picking and turning, on the canvas itself.
  useEffect(() => {
    const el = gl.domElement;
    // Bottles are small at the stand view: a tap counts for the nearest bottle within a few centimetres
    // of the ray, unless the trunk or a shelf stands in front of it.
    const centre = new Vector3();
    const box = new Box3();
    const pick = (x: number, y: number): StandOil | null => {
      if (standState.s < INTERACTIVE_FROM) return null;
      tmp.ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
      raycaster.setFromCamera(tmp.ndc, camera);
      const ray = raycaster.ray;
      let best: { slot: Object3D; d: number } | null = null;
      for (const slot of stand.slots) {
        box.setFromObject(slot, true).getCenter(centre);
        const along = centre.clone().sub(ray.origin).dot(ray.direction);
        if (along <= 0 || along > 7) continue;
        if (ray.distanceSqToPoint(centre) > REACH * REACH) continue;
        if (!best || along < best.d) best = { slot, d: along };
      }
      if (!best) return null;
      if (stand.root) {
        const block = raycaster.intersectObject(stand.root, true).find((h) => isShown(h.object) && !slotOf(h.object));
        if (block && block.distance < best.d - 0.09) return null;
      }
      return stand.oils.get(best.slot) ?? null;
    };
    // For tests and debugging: what a tap at (x, y) would open.
    (window as unknown as { __zbStandPick?: unknown; __zbStand?: unknown }).__zbStand = standState;
    (window as unknown as { __zbStandPick?: unknown }).__zbStandPick = (x: number, y: number) => {
      const o = pick(x, y);
      return o ? o.name : null;
    };
    let down: { x: number; y: number; turn: number; t: number; lastX: number; lastT: number } | null = null;
    let dragging = false;
    const onDown = (e: PointerEvent) => {
      if (standState.s < INTERACTIVE_FROM) return;
      down = { x: e.clientX, y: e.clientY, turn: standState.turn, t: performance.now(), lastX: e.clientX, lastT: performance.now() };
      dragging = false;
    };
    const onMove = (e: PointerEvent) => {
      if (down && !standState.focus) {
        const dx = e.clientX - down.x;
        if (!dragging && Math.abs(dx) > TAP && Math.abs(dx) > Math.abs(e.clientY - down.y)) {
          dragging = true;
          el.setPointerCapture?.(e.pointerId);
        }
        if (dragging) {
          const now = performance.now();
          standState.turn = down.turn + dx * 0.006;
          standState.spin = ((e.clientX - down.lastX) * 0.006) / Math.max(0.016, (now - down.lastT) / 1000);
          down.lastX = e.clientX;
          down.lastT = now;
          el.style.cursor = "grabbing";
          standEvents.hover(null, 0, 0);
          return;
        }
      }
      const oil = pick(e.clientX, e.clientY);
      el.style.cursor = oil ? "pointer" : standState.s >= INTERACTIVE_FROM && !standState.focus ? "grab" : "";
      standEvents.hover(oil, e.clientX, e.clientY);
    };
    const onUp = (e: PointerEvent) => {
      if (!down) return;
      const wasDrag = dragging;
      down = null;
      dragging = false;
      el.style.cursor = "";
      if (wasDrag) return;
      standState.spin = 0;
      const oil = pick(e.clientX, e.clientY);
      if (oil) standEvents.tap(oil);
    };
    const onLeave = () => standEvents.hover(null, 0, 0);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [gl, raycaster, camera, stand, tmp]);

  useFrame((_, dt) => {
    const step = Math.min(dt, 0.1);
    const st = standState;
    st.s = reduce.current ? st.target : st.s + (st.target - st.s) * (1 - Math.exp(-step * 6));
    if (Math.abs(st.target - st.s) < 1e-4) st.s = st.target;

    // The stand turns with the drag and keeps a little momentum.
    if (st.spin !== 0) {
      st.turn += st.spin * step;
      st.spin *= Math.exp(-step * 3.2);
      if (Math.abs(st.spin) < 0.01) st.spin = 0;
    }
    if (stand.root) stand.root.rotation.y = st.turn;

    // One camera, one straight line: the scroll sets where on it we are. Tapping a bottle opens its
    // panel without moving the camera.
    moveAt(st.s, tmp.p, tmp.t, camera.aspect < 1);
    // Across the room everything is sharp; walking up to the stand, the store behind it falls out of focus.
    postState.dof.focus = standDepth(tmp.p, tmp.t);
    postState.dof.amount = smoothstep(0.35, 1, walkAt(st.s));

    const c = cur.current;
    if (!c.init) {
      c.pos.copy(tmp.p);
      c.tgt.copy(tmp.t);
      c.init = true;
    }
    const k = reduce.current ? 1 : 1 - Math.exp(-step * 7);
    c.pos.lerp(tmp.p, k);
    c.tgt.lerp(tmp.t, k);
    camera.position.copy(c.pos);
    camera.lookAt(c.tgt);
    // Portrait screens: widen the lens so the whole stand still fits side to side.
    const fov = camera.aspect < 1 ? Math.min(80, (2 * Math.atan(Math.tan((22 * Math.PI) / 180) / camera.aspect) * 180) / Math.PI) : 55;
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  });

  return null;
}

"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Box3, type Group, type Material, type Mesh, type Object3D, type PerspectiveCamera, Vector2, Vector3 } from "three";
import { PRODUCTS } from "@/components/landing/catalogue";
import { postState } from "@/components/story/state";
import { CROWN, crownView, moveAt, STAND_CENTER, standDepth, walkAt } from "./path";
import { disposeBottle, slotBottle } from "./showcase";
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
/** Bottles can be tapped as soon as the camera faces the stand, not only once it has arrived. */
export const PICK_FROM = 0.74;

function isShown(o: Object3D) {
  for (let q: Object3D | null = o; q; q = q.parent) if (!q.visible) return false;
  const m = o as Mesh;
  if (!m.isMesh) return false;
  const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as Material & { transmission?: number };
  return !(mat.transparent || (mat.transmission ?? 0) > 0);
}
/** Show or hide a stand bottle where it is drawn (the batched copy), not just its pick mesh. */
function showOnStand(slot: Object3D, on: boolean) {
  slot.traverse((o) => {
    const b = o.userData.zbBatch as { bm: { setVisibleAt: (i: number, v: boolean) => void }; id: number } | undefined;
    if (b) b.bm.setVisibleAt(b.id, on);
  });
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
    return () => {
      postState.dof.amount = 0;
      postState.allowRefine = true;
    };
  }, [stand]);

  const cur = useRef({ pos: new Vector3(), tgt: new Vector3(), init: false });
  /** The bottle in the hand: its copy, which slot it came from, how far out it is (0 on the stand, 1 up close). */
  const show = useRef<{ pivot: Group | null; slot: Object3D | null; t: number; spin: number; drag: number; from: Vector3 }>({
    pivot: null, slot: null, t: 0, spin: 0, drag: 0, from: new Vector3(),
  });
  useEffect(() => () => { if (show.current.pivot) disposeBottle(show.current.pivot); }, []);
  const tmp = useMemo(() => ({ p: new Vector3(), t: new Vector3(), ndc: new Vector2(), fwd: new Vector3(), right: new Vector3(), up: new Vector3(), goal: new Vector3() }), []);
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
      if (standState.s < PICK_FROM) return null;
      tmp.ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
      raycaster.setFromCamera(tmp.ndc, camera);
      const ray = raycaster.ray;
      let best: { slot: Object3D; d: number } | null = null;
      for (const slot of stand.slots) {
        box.setFromObject(slot, true).getCenter(centre);
        const along = centre.clone().sub(ray.origin).dot(ray.direction);
        if (along <= 0 || along > 7) continue;
        // Further away the bottles are smaller on screen: the reach grows with distance so a tap still lands.
        const reach = REACH * Math.max(1, along / 1.4);
        if (ray.distanceSqToPoint(centre) > reach * reach) continue;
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
      if (standState.s < PICK_FROM) return;
      if (standState.focus) el.setPointerCapture?.(e.pointerId);
      down = { x: e.clientX, y: e.clientY, turn: standState.turn, t: performance.now(), lastX: e.clientX, lastT: performance.now() };
      dragging = false;
    };
    const onMove = (e: PointerEvent) => {
      if (down && standState.focus) {
        const dx = e.clientX - down.x;
        if (!dragging && Math.abs(dx) > TAP) dragging = true;
        if (dragging) {
          show.current.drag += (e.clientX - down.lastX) * 0.012;
          down.lastX = e.clientX;
          el.style.cursor = "grabbing";
          return;
        }
      }
      if (down && !standState.focus) {
        const dx = e.clientX - down.x;
        if (!dragging && standState.s >= INTERACTIVE_FROM && Math.abs(dx) > TAP && Math.abs(dx) > Math.abs(e.clientY - down.y)) {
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
    // Opening frame: the crown on the wall fills the same share of the width as the page's crown did (0.97).
    const fovNow = camera.aspect < 1 ? Math.min(80, (2 * Math.atan(Math.tan((22 * Math.PI) / 180) / camera.aspect) * 180) / Math.PI) : 55;
    crownView.d = CROWN.width / (0.97 * 2 * Math.tan((fovNow * Math.PI) / 360) * camera.aspect);
    moveAt(st.s, tmp.p, tmp.t, camera.aspect < 1);
    // Across the room everything is sharp; walking up to the stand, the store behind it falls out of focus.
    let focus = standDepth(tmp.p, tmp.t);
    let amount = smoothstep(0.35, 1, walkAt(st.s));

    // The bottle in the hand: lifts off its branch, grows and turns beside its panel.
    const sh = show.current;
    const want = st.focus ? stand.slots.find((o) => o.uuid === st.focus!.slot) ?? null : null;
    if (want && want !== sh.slot) {
      if (sh.pivot) disposeBottle(sh.pivot);
      if (sh.slot) showOnStand(sh.slot, true);
      sh.pivot = slotBottle(want, st.turn);
      sh.slot = want;
      sh.t = 0;
      sh.drag = 0;
      sh.spin = st.turn;
      new Box3().setFromObject(want, true).getCenter(sh.from);
      scene.add(sh.pivot);
    }
    const goal = want ? 1 : 0;
    sh.t = reduce.current ? goal : sh.t + (goal - sh.t) * (1 - Math.exp(-step * 4.2));
    if (!want && sh.t < 0.01 && sh.pivot) {
      // Back on its branch: the real one shows again where the copy landed.
      if (sh.slot) showOnStand(sh.slot, true);
      disposeBottle(sh.pivot);
      sh.pivot = null;
      sh.slot = null;
    }
    if (sh.pivot) {
      const e = sh.t;
      // The bottle itself leaves the branch: its place stays empty until it is put back.
      if (sh.slot) showOnStand(sh.slot, false);
      // Where it goes: in front of the lens, left of centre (desktop) or above the sheet (phone).
      const D = 0.9;
      const visH = 2 * D * Math.tan(((camera.fov / 2) * Math.PI) / 180);
      const visW = visH * camera.aspect;
      const narrow = camera.aspect < 1;
      camera.getWorldDirection(tmp.fwd);
      tmp.right.crossVectors(tmp.fwd, camera.up).normalize();
      tmp.up.crossVectors(tmp.right, tmp.fwd).normalize();
      tmp.goal.copy(camera.position).addScaledVector(tmp.fwd, D)
        .addScaledVector(tmp.right, narrow ? 0 : -0.19 * visW)
        .addScaledVector(tmp.up, narrow ? 0.24 * visH : -0.01 * visH);
      // Grow: from its size on the stand to most of the screen's height.
      const targetH = (narrow ? 0.24 : 0.5) * visH;
      const k = 1 - Math.pow(1 - e, 3);
      sh.pivot.position.lerpVectors(sh.from, tmp.goal, k);
      // A lift arc on the way out, so it rises off the branch rather than sliding.
      sh.pivot.position.addScaledVector(tmp.up, Math.sin(Math.PI * e) * 0.06);
      const base = sh.pivot.userData.baseScale as number;
      const big = targetH / (sh.pivot.userData.localHeight as number);
      sh.pivot.scale.setScalar(base + (big - base) * k);
      // Turn slowly on its own axis once out, plus whatever the visitor drags.
      if (want) sh.spin += step * 0.45 * e;
      sh.pivot.rotation.set(0, sh.spin + sh.drag, 0);
      // The stand and the store melt away behind it.
      // Focus exactly on the bottle (its depth along the view), whatever its offset on screen.
      const depth = tmp.goal.clone().sub(camera.position).dot(tmp.fwd);
      focus = focus + (depth - focus) * k;
      amount = amount + (1.8 - amount) * k;
    }
    postState.dof.focus = focus;
    postState.dof.amount = amount;
    // Progressive refinement assumes a still scene: not while the stand or the bottle is turning.
    postState.allowRefine = !sh.pivot && st.spin === 0;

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



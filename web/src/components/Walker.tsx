"use client";

import { CameraControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import CameraControlsImpl from "camera-controls";
import { useEffect, useImperativeHandle, useMemo, useRef, type Ref } from "react";
import { Raycaster, Vector3 } from "three";
import type { View, World } from "@/lib/types";

export type NavApi = {
  walkTo: (point: Vector3) => boolean;
  goTo: (view: View) => Promise<void>;
};

const ACTION = CameraControlsImpl.ACTION;
const UP = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);
const BODY_RADIUS = 0.3;
const WALK_SPEED = 1.8; // m/s
const RUN_SPEED = 3.2;
const TURN_SPEED = 1.6; // rad/s
const LOOK_EPS = 0.01; // first-person: orbit a target 1 cm in front of the eye

function useHeldKeys() {
  const held = useRef(new Set<string>());
  useEffect(() => {
    const typing = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
    };
    const down = (e: KeyboardEvent) => {
      if (!typing(e)) held.current.add(e.code);
    };
    const up = (e: KeyboardEvent) => held.current.delete(e.code);
    const clear = () => held.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, []);
  return held;
}

/** First-person navigation: drag to look, click the floor or use WASD / arrows to walk, glide to named views. */
export function Walker({ world, ref }: { world: World; ref: Ref<NavApi> }) {
  const controls = useRef<CameraControlsImpl>(null);
  const camera = useThree((s) => s.camera);
  const held = useHeldKeys();
  const busy = useRef(false);
  const eye = world.spawn.eyeHeight;
  const tmp = useMemo(
    () => ({ ray: new Raycaster(), pos: new Vector3(), tgt: new Vector3(), dir: new Vector3(), right: new Vector3(), move: new Vector3(), next: new Vector3() }),
    [],
  );

  // Read-only hook for automated browser tests.
  useEffect(() => {
    (window as unknown as { __zbCamera?: unknown }).__zbCamera = camera;
  }, [camera]);

  const isValid = (p: Vector3) => {
    tmp.ray.set(new Vector3(p.x, eye, p.z), DOWN);
    tmp.ray.far = eye + 0.5;
    if (tmp.ray.intersectObjects(world.walkables, false).length === 0) return false;
    for (const b of world.colliders) {
      if (b.max.y < 0.1 || b.min.y > 1.9) continue;
      if (p.x > b.min.x - BODY_RADIUS && p.x < b.max.x + BODY_RADIUS && p.z > b.min.z - BODY_RADIUS && p.z < b.max.z + BODY_RADIUS) return false;
    }
    return true;
  };

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    c.azimuthRotateSpeed = -0.35;
    c.polarRotateSpeed = -0.35;
    c.minPolarAngle = Math.PI * 0.22;
    c.maxPolarAngle = Math.PI * 0.78;
    c.mouseButtons.left = ACTION.ROTATE;
    c.mouseButtons.right = ACTION.NONE;
    c.mouseButtons.middle = ACTION.NONE;
    c.mouseButtons.wheel = ACTION.NONE;
    c.touches.one = ACTION.TOUCH_ROTATE;
    c.touches.two = ACTION.NONE;
    c.touches.three = ACTION.NONE;
    c.smoothTime = 0.45;
    c.draggingSmoothTime = 0.12;
    const [px, , pz] = world.spawn.position;
    const d = new Vector3(...world.spawn.lookAt).sub(new Vector3(...world.spawn.position)).setY(0).normalize();
    c.setLookAt(px, eye, pz, px + d.x * LOOK_EPS, eye, pz + d.z * LOOK_EPS, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world]);

  const run = async (p: Promise<void>) => {
    busy.current = true;
    try {
      await p;
    } finally {
      busy.current = false;
    }
  };

  useImperativeHandle(ref, () => ({
    walkTo(point) {
      const c = controls.current;
      if (!c) return false;
      const dest = new Vector3(point.x, eye, point.z);
      if (!isValid(dest)) return false;
      c.getPosition(tmp.pos, true);
      c.getTarget(tmp.tgt, true);
      const look = tmp.tgt.clone().sub(tmp.pos);
      void run(c.setLookAt(dest.x, eye, dest.z, dest.x + look.x, eye + look.y, dest.z + look.z, true));
      return true;
    },
    goTo(view) {
      const c = controls.current;
      if (!c) return Promise.resolve();
      const p = new Vector3(...view.position);
      const d = new Vector3(...view.target).sub(p).normalize().multiplyScalar(LOOK_EPS);
      return run(c.setLookAt(p.x, p.y, p.z, p.x + d.x, p.y + d.y, p.z + d.z, true));
    },
  }));

  useFrame((_, dt) => {
    const c = controls.current;
    if (!c || busy.current) return;
    const k = held.current;
    const fwd = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
    const side = (k.has("KeyD") ? 1 : 0) - (k.has("KeyA") ? 1 : 0);
    const turn = (k.has("ArrowLeft") || k.has("KeyQ") ? 1 : 0) - (k.has("ArrowRight") || k.has("KeyE") ? 1 : 0);
    const step = Math.min(dt, 0.1);
    if (turn) c.rotate(turn * TURN_SPEED * step, 0, false);
    if (!fwd && !side) return;

    const dist = (k.has("ShiftLeft") || k.has("ShiftRight") ? RUN_SPEED : WALK_SPEED) * step;
    c.getPosition(tmp.pos, true);
    c.getTarget(tmp.tgt, true);
    camera.getWorldDirection(tmp.dir).setY(0).normalize();
    tmp.right.crossVectors(tmp.dir, UP).normalize();
    tmp.move.set(0, 0, 0).addScaledVector(tmp.dir, fwd).addScaledVector(tmp.right, side).normalize().multiplyScalar(dist);
    // Ease back to eye height if a view left the camera higher or lower.
    const dy = (eye - tmp.pos.y) * Math.min(1, step * 4);
    for (const m of [tmp.move, new Vector3(tmp.move.x, 0, 0), new Vector3(0, 0, tmp.move.z)]) {
      tmp.next.copy(tmp.pos).add(m);
      if (m.lengthSq() > 0 && isValid(tmp.next)) {
        c.setLookAt(tmp.next.x, tmp.pos.y + dy, tmp.next.z, tmp.tgt.x + m.x, tmp.tgt.y + dy, tmp.tgt.z + m.z, false);
        break;
      }
    }
  });

  return <CameraControls ref={controls} makeDefault />;
}

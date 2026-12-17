"use client";

import { useGLTF } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Box3, Object3D, Vector3 } from "three";
import type { Vec3, View, World } from "@/lib/types";

export const STORE_URL = "/models/store.glb";
export const STAND_URL = "/models/stand.glb";
const DRAG_THRESHOLD = 6;

type Props = {
  onWorld: (world: World) => void;
  onFloorClick: (point: Vector3) => void;
  onHover: (label: string | null) => void;
};

function parseWorld(store: Object3D, stand: Object3D): World {
  const extras = store.userData;
  const s = extras.zb_stand as { position: Vec3; rotation_deg: number } | undefined;
  if (s) {
    stand.position.set(s.position[0], s.position[1], s.position[2]);
    stand.rotation.y = (s.rotation_deg * Math.PI) / 180;
  }
  store.updateMatrixWorld(true);
  stand.updateMatrixWorld(true);

  const colliders: Box3[] = [];
  const walkables: Object3D[] = [];
  let productSlots = 0;
  for (const root of [store, stand]) {
    root.traverse((o) => {
      const u = o.userData;
      if (u.zb_collider) colliders.push(new Box3().setFromObject(o));
      if (u.zb_walkable) walkables.push(o);
      if (u.zb_type === "product-slot") productSlots++;
    });
  }

  const sp = extras.zb_spawn ?? { position: [0, 1.6, 3], look_at: [0, 1.6, -3], eye_height: 1.6 };
  return {
    colliders,
    walkables,
    productSlots,
    spawn: { position: sp.position, lookAt: sp.look_at, eyeHeight: sp.eye_height },
    views: (extras.zb_views ?? {}) as Record<string, View>,
  };
}

function label(o: Object3D | undefined): string | null {
  const u = o?.userData ?? {};
  if (u.zb_type === "product-slot") {
    if (u.product_name) return `${u.product_name} · ${u.collection} · ${u.size_ml} ml`;
    const where = u.shelf_id ? `shelf ${u.shelf_id}` : `slot ${u.slot_index ?? ""}`;
    return `Product slot · ${u.zone} · ${where}`;
  }
  if (u.zb_type?.startsWith?.("stand")) return "Prestige stand";
  if (u.zb_type === "glass-case") return "Display case";
  if (u.zb_type === "sign") return "Malik's Aroma sign (placeholder lettering)";
  return null;
}

export function StoreScene({ onWorld, onFloorClick, onHover }: Props) {
  const store = useGLTF(STORE_URL);
  const stand = useGLTF(STAND_URL);
  const world = useMemo(() => parseWorld(store.scene, stand.scene), [store.scene, stand.scene]);

  useEffect(() => onWorld(world), [world, onWorld]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > DRAG_THRESHOLD) return;
    const hit = e.intersections[0];
    if (!hit) return;
    e.stopPropagation();
    if (hit.object.userData.zb_walkable) onFloorClick(hit.point.clone());
  };

  const handleMove = (e: ThreeEvent<PointerEvent>) => {
    const o = e.intersections[0]?.object;
    const l = label(o);
    onHover(l);
    document.body.style.cursor = l ? "pointer" : o?.userData.zb_walkable ? "crosshair" : "";
  };

  const standTarget = useMemo(() => {
    const t = new Object3D();
    t.position.copy(stand.scene.position).add(new Vector3(0, 1.3, 0));
    return t;
  }, [stand.scene]);

  return (
    <>
      {/* Blockout lighting. Stage 4 replaces most of this with baked lightmaps. */}
      <hemisphereLight args={["#fff6ea", "#b9a48f", 0.9]} />
      <ambientLight intensity={0.25} />
      <pointLight position={[0, 3.6, -1.9]} intensity={6} distance={9} decay={1.6} color="#ffd9ad" />
      <pointLight position={[0, 3.6, 1.5]} intensity={4} distance={8} decay={1.6} color="#ffe2bf" />
      <spotLight position={[1.2, 3.8, 1.8]} target={standTarget} angle={0.5} penumbra={0.7} intensity={30} distance={8} decay={1.5} color="#ffdcb0" />
      <primitive object={standTarget} />
      <group onClick={handleClick} onPointerMove={handleMove} onPointerOut={() => { onHover(null); document.body.style.cursor = ""; }}>
        <primitive object={store.scene} />
        <primitive object={stand.scene} />
      </group>
    </>
  );
}

useGLTF.preload(STORE_URL);
useGLTF.preload(STAND_URL);

"use client";

import { Environment, useGLTF, useTexture } from "@react-three/drei";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  NeutralToneMapping,
  Box3,
  type Material,
  type Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  SRGBColorSpace,
  type Texture,
  Vector3,
} from "three";
import { isGlobe, patchMaterial } from "@/lib/bakedMaterials";
import type { Vec3, View, World } from "@/lib/types";
import { FloorReflection } from "./FloorReflection";

export const STORE_URL = "/models/store.glb";
export const STAND_URL = "/models/stand.glb";
export const ENV_URL = "/models/store_env.hdr";
const DRAG_THRESHOLD = 6;
/** Pendant globes: share of their glow lost at the rim (frosted glass), as in the Blender material. */
const GLOBE_FALLOFF = 0.55;

type LightmapInfo = { file: string; intensity: number };

/** Put the baked lightmap on every mesh that has lightmap UVs (uv1). Glass and glowing materials
 * keep their own look (the pendant globes get a frosted falloff); each lit material is cloned once, so meshes without uv1 never get it. */
function applyLightmap(root: Object3D, tex: Texture, intensity: number) {
  const cache = new Map<Material, Material>();
  const swap = (mat: Material): Material => {
    if (!(mat instanceof MeshStandardMaterial) || mat.lightMap) return mat;
    if (mat instanceof MeshPhysicalMaterial && mat.transmission > 0) return mat;
    const glowing = mat.emissiveIntensity > 0 && mat.emissive.r + mat.emissive.g + mat.emissive.b > 0;
    let lit = cache.get(mat) as MeshStandardMaterial | undefined;
    if (!lit && glowing) {
      if (!isGlobe(mat)) return mat;
      lit = mat.clone();
      // Blender drives the globe's strength through nodes, which glTF cannot carry: use the extras.
      lit.emissiveIntensity = (mat.userData.zb_emission as number | undefined) ?? lit.emissiveIntensity;
      patchMaterial(lit, { glowFalloff: (mat.userData.zb_emission_falloff as number | undefined) || GLOBE_FALLOFF });
      cache.set(mat, lit);
    }
    if (!lit) {
      // The probe adds only reflections (patchMaterial), so it can run at full strength.
      lit = mat.clone();
      lit.lightMap = tex;
      lit.lightMapIntensity = intensity;
      lit.envMapIntensity = 1;
      patchMaterial(lit);
      cache.set(mat, lit);
    }
    return lit;
  };
  root.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    if (!m.geometry.attributes.uv1 && !mats.some(isGlobe)) return;
    m.material = Array.isArray(m.material) ? m.material.map(swap) : swap(m.material);
  });
}

function prepareLightmap(t: Texture | Texture[]) {
  for (const tex of Array.isArray(t) ? t : [t]) {
    tex.flipY = false; // glTF UV convention
    tex.colorSpace = SRGBColorSpace; // the bake is stored sRGB-encoded for 8-bit precision
    tex.channel = 1; // lightmap UVs
  }
}

function Lightmap({ root, info }: { root: Object3D; info: LightmapInfo }) {
  // Set up in onLoad, before the first upload: a colour space changed later can be ignored.
  const tex = useTexture(`/models/${info.file}`, prepareLightmap);
  useEffect(() => applyLightmap(root, tex, info.intensity), [root, tex, info.intensity]);
  return null;
}

/** Match Blender's view transform (Khronos PBR Neutral) and the exposure the store was lit for. */
function ToneMapping({ exposure }: { exposure: number }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.toneMapping = NeutralToneMapping;
    gl.toneMappingExposure = Math.pow(2, exposure);
  }, [gl, exposure]);
  return null;
}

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

  const storeLm = store.scene.userData.zb_lightmap as LightmapInfo | undefined;
  const standLm = stand.scene.userData.zb_lightmap as LightmapInfo | undefined;
  const exposure = (store.scene.userData.zb_exposure as number | undefined) ?? 0;

  return (
    <>
      {/* Baked lighting: lightmaps from the Cycles bake, reflections from a probe rendered inside the store. */}
      <ToneMapping exposure={exposure} />
      <Environment files={ENV_URL} />
      {storeLm && <Lightmap root={store.scene} info={storeLm} />}
      {standLm && <Lightmap root={stand.scene} info={standLm} />}
      <FloorReflection root={store.scene} />
      <group onClick={handleClick} onPointerMove={handleMove} onPointerOut={() => { onHover(null); document.body.style.cursor = ""; }}>
        <primitive object={store.scene} />
        <primitive object={stand.scene} />
      </group>
    </>
  );
}

useGLTF.preload(STORE_URL);
useGLTF.preload(STAND_URL);

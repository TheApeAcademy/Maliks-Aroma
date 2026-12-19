"use client";

import { Environment, useGLTF, useTexture } from "@react-three/drei";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import { useCallback, useEffect, useMemo } from "react";
import type { GLTFLoader } from "three-stdlib";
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
import { addContactShadows, tuneMaterials } from "@/lib/glass";
import { markStand, revealAll } from "@/lib/reveal";
import { instanceProducts, PICK_LAYER } from "@/lib/instancing";
import { MALIK_URL, placeMalikBottles } from "@/lib/malikBottle";
import { ktx2For } from "@/lib/ktx2";
import type { Quality } from "@/lib/quality";
import type { Product, Vec3, View, World } from "@/lib/types";
import { FloorReflection } from "./FloorReflection";
import { PostFX } from "./PostFX";

export const STORE_URL = "/models/store.glb";
export const STAND_URL = "/models/stand.glb";
export const ENV_URL = "/models/store_env.exr";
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
  quality: Quality;
  onWorld: (world: World, exposure: number) => void;
  onFloorClick: (point: Vector3) => void;
  onHover: (label: string | null) => void;
  /** Depth of field in the post pass (the stand page). */
  dof?: boolean;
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
  const products = new Map<string, Product>();
  for (const root of [store, stand]) {
    root.traverse((o) => {
      const u = o.userData;
      if (u.zb_collider) colliders.push(new Box3().setFromObject(o));
      if (u.zb_walkable) walkables.push(o);
      if (u.zb_type === "product-slot") {
        productSlots++;
        if (u.product_id && !products.has(u.product_id))
          products.set(u.product_id, {
            id: u.product_id, name: u.product_name ?? u.product_id, collection: u.collection ?? "", sizeMl: u.size_ml ?? 0,
            notes: { top: u.notes_top ?? "", heart: u.notes_heart ?? "", base: u.notes_base ?? "" }, slot: o,
          });
      }
    });
  }

  const sp = extras.zb_spawn ?? { position: [0, 1.6, 3], look_at: [0, 1.6, -3], eye_height: 1.6 };
  return {
    colliders,
    walkables,
    productSlots,
    products: [...products.values()],
    spawn: { position: sp.position, lookAt: sp.look_at, eyeHeight: sp.eye_height },
    views: (extras.zb_views ?? {}) as Record<string, View>,
  };
}

/** Bottle glass without refraction (low tier): tinted and see-through, one material per original. */
function simplifyGlass(root: Object3D) {
  const swapped = new Map<Material, Material>();
  root.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const mat = m.material;
    if (!(mat instanceof MeshPhysicalMaterial) || mat.transmission === 0) return;
    let flat = swapped.get(mat);
    if (!flat) {
      const c = mat.clone();
      c.transmission = 0;
      c.transparent = true;
      c.opacity = 0.22;
      c.envMapIntensity = 2;
      c.depthWrite = false;
      swapped.set(mat, (flat = c));
    }
    m.material = flat;
  });
}

/** The nearest object (itself or a parent) that carries a zb_type, e.g. a product slot. */
function tagged(o: Object3D | undefined): Object3D | undefined {
  for (let p = o; p; p = p.parent ?? undefined) if (p.userData.zb_type) return p;
  return o;
}

function label(hit: Object3D | undefined): string | null {
  const o = tagged(hit);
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

export function StoreScene({ quality, onWorld, onFloorClick, onHover, dof = false }: Props) {
  const gl = useThree((s) => s.gl);
  // Model textures are KTX2 (they stay compressed on the GPU); the loader needs the renderer first.
  // three's own KTX2Loader (it matches the transcoder in public/basis); drei types the GLTFLoader from three-stdlib.
  const withKTX2 = useCallback((loader: GLTFLoader) => void loader.setKTX2Loader(ktx2For(gl) as unknown as Parameters<GLTFLoader["setKTX2Loader"]>[0]), [gl]);
  const store = useGLTF(STORE_URL, false, true, withKTX2);
  const stand = useGLTF(STAND_URL, false, true, withKTX2);
  const malik = useGLTF(MALIK_URL);
  const world = useMemo(() => {
    // Before anything clones the stand's materials: the story grows the stand from its stump.
    markStand(stand.scene);
    return parseWorld(store.scene, stand.scene);
  }, [store.scene, stand.scene]);
  const raycaster = useThree((s) => s.raycaster);

  // Draw each bottle design once per material (instancing); pick through the hidden originals.
  useEffect(() => {
    // Malik's bottle on every slot first, so the glass, tuning and instancing below all see it.
    placeMalikBottles(store.scene, malik.scene);
    placeMalikBottles(stand.scene, malik.scene);
    if (!quality.refraction) {
      simplifyGlass(store.scene);
      simplifyGlass(stand.scene);
    }
    tuneMaterials(store.scene, quality.refraction);
    tuneMaterials(stand.scene, quality.refraction);
    raycaster.layers.enable(PICK_LAYER);
    const undo = [addContactShadows([store.scene, stand.scene]), instanceProducts(store.scene), instanceProducts(stand.scene)];
    // The story's light (reveal ring, stand growth) on every material without a baked patch of its own.
    revealAll([store.scene, stand.scene]);
    return () => undo.forEach((f) => f());
  }, [store.scene, stand.scene, malik.scene, raycaster, quality.refraction]);

  const exposureValue = (store.scene.userData.zb_exposure as number | undefined) ?? 0;
  useEffect(() => onWorld(world, exposureValue), [world, onWorld, exposureValue]);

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
      <PostFX quality={quality} exposure={exposure} dof={dof} />
      <Environment files={ENV_URL} />
      {storeLm && <Lightmap root={store.scene} info={storeLm} />}
      {standLm && <Lightmap root={stand.scene} info={standLm} />}
      {quality.reflectionScale > 0 && <FloorReflection root={store.scene} scale={quality.reflectionScale} />}
      <group onClick={handleClick} onPointerMove={handleMove} onPointerOut={() => { onHover(null); document.body.style.cursor = ""; }}>
        <primitive object={store.scene} />
        <primitive object={stand.scene} />
      </group>
    </>
  );
}


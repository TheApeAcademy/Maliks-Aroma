"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  type Material,
  Color,
  CylinderGeometry,
  InstancedMesh,
  LatheGeometry,
  type Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  type Points,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from "three";
import { brand } from "@/brand";
import { storyUniforms } from "@/lib/reveal";
import type { World } from "@/lib/types";
import { sound } from "./sound";
import { StoryPortal } from "./StoryPortal";
import { heroState, postState, storyNav, storyState } from "./state";
import {
  beamStrength,
  cameraAt,
  DROP_RADIUS,
  dropScale,
  dropY,
  growY,
  IMPACT,
  lerp,
  moodAt,
  range,
  revealRadius,
  rimStrength,
  S,
  smooth,
  STOPPER_TIP,
} from "./timeline";

const BEAM_TOP = 4.0;
const RIM = new Color(1.0, 0.58, 0.24);

/** Soft round gradient, for light pools and the impact flash. */
function radialTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.35, "rgba(255,255,255,0.45)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** The giant wordmark, drawn once into a texture so the drop can refract it (it is part of the 3D scene). */
function wordmarkTexture(family: string) {
  const c = document.createElement("canvas");
  c.width = 4096;
  c.height = 768;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = "#ffffff";
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  let size = 700;
  const fit = () => {
    g.font = `500 ${size}px ${family}`;
    (g as unknown as { letterSpacing: string }).letterSpacing = `${size * 0.02}px`;
    return g.measureText(brand.wordmark).width;
  };
  while (fit() > c.width * 0.985 && size > 50) size -= 10;
  g.fillText(brand.wordmark, c.width / 2, c.height * 0.86);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const beamVert = /* glsl */ `
  varying vec3 vN; varying vec3 vV; varying float vY;
  void main() {
    vY = uv.y;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vV = mv.xyz; vN = normalMatrix * normal;
    gl_Position = projectionMatrix * mv;
  }`;
const beamFrag = /* glsl */ `
  uniform float uStrength; uniform vec3 uColor;
  varying vec3 vN; varying vec3 vV; varying float vY;
  void main() {
    float facing = abs(dot(normalize(vN), normalize(-vV)));
    float core = pow(facing, 4.0) * 0.8 + pow(facing, 12.0) * 0.6;
    float along = mix(0.18, 1.0, pow(vY, 1.6)) * smoothstep(0.0, 0.15, vY) * smoothstep(1.0, 0.97, vY);
    gl_FragColor = vec4(uColor * core * along * uStrength, 1.0);
  }`;

const dustVert = /* glsl */ `
  attribute vec4 seed;
  uniform float uTime; uniform float uScale;
  varying float vTw;
  void main() {
    vec3 p = position;
    p.y = mod(p.y + uTime * (0.015 + seed.w * 0.02), ${BEAM_TOP.toFixed(1)});
    p.x += sin(uTime * (0.2 + seed.x * 0.3) + seed.y * 6.28) * 0.04;
    p.z += cos(uTime * (0.17 + seed.z * 0.3) + seed.x * 6.28) * 0.04;
    float r = mix(0.6, 0.04, p.y / ${BEAM_TOP.toFixed(1)});
    vec2 off = p.xz - vec2(${IMPACT.x.toFixed(2)}, ${IMPACT.z.toFixed(2)});
    float inside = 1.0 - smoothstep(r * 0.6, r * 1.1, length(off));
    vTw = inside * (0.45 + 0.55 * sin(uTime * (1.0 + seed.y * 2.0) + seed.z * 20.0));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = min((0.0025 + seed.w * 0.004) * uScale / -mv.z, 18.0);
    gl_Position = projectionMatrix * mv;
  }`;
const dustFrag = /* glsl */ `
  uniform float uStrength; uniform vec3 uColor;
  varying float vTw;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(uColor * a * max(vTw, 0.0) * uStrength, 1.0);
  }`;

function isShown(o: Object3D) {
  for (let q: Object3D | null = o; q; q = q.parent) if (!q.visible) return false;
  const m = o as Mesh;
  if (!m.isMesh) return false;
  // Glass does not hide what is behind it (the display counter, the shelves' fronts).
  const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as Material & { transmission?: number };
  return !(mat.transparent || (mat.transmission ?? 0) > 0);
}
function inSlot(o: Object3D) {
  for (let q: Object3D | null = o; q; q = q.parent) if (q.userData.zb_type === "product-slot") return true;
  return false;
}

export function StoryRig({ exposure, world }: { exposure: number; world: World }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const raycaster = useThree((s) => s.raycaster);
  const scene = useThree((s) => s.scene);

  // Any bottle in the film can be picked: hover names it, a click sends the visitor to its portal.
  useEffect(() => {
    const ndc = new Vector2();
    const slots: Object3D[] = [];
    scene.traverse((o) => void (o.userData.zb_type === "product-slot" && slots.push(o)));
    const pick = (e: MouseEvent) => {
      const s = storyState.s;
      if (s < S.house || s > S.choose - 0.2) return null;
      if ((e.target as HTMLElement | null)?.closest("a, button")) return null;
      ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      // The bottles are tested through their hidden originals on the pick layer.
      const growY = storyUniforms.zbGrowY.value;
      const hit = raycaster.intersectObjects(slots, true).find((h) => {
        const mat = (h.object as Mesh).material;
        const stand = (Array.isArray(mat) ? mat[0] : mat)?.userData.zbStand;
        return !(stand && h.point.y > growY - 0.02); // the stand has not grown this branch yet
      });
      if (!hit || hit.distance > 7) return null;
      // Nothing visible may stand in front of it (the trunk, the counter, the glass).
      const block = raycaster.intersectObject(scene, true).find((h) => isShown(h.object) && !inSlot(h.object));
      if (block && block.distance < hit.distance - 0.08) return null;
      for (let o: Object3D | null = hit.object; o; o = o.parent)
        if (o.userData.zb_type === "product-slot") return o.userData as { product_id?: string; product_name?: string };
      return null;
    };
    let last = 0;
    const move = (e: PointerEvent) => {
      const now = performance.now();
      if (now - last < 90) return;
      last = now;
      storyNav.hover = pick(e)?.product_name ?? "";
    };
    const click = (e: MouseEvent) => {
      const u = pick(e);
      if (!u?.product_id) return;
      heroState.set(u.product_id);
      storyNav.hover = "";
      storyNav.scrollTo(S.choose + 0.35);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("click", click);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("click", click);
      storyNav.hover = "";
    };
  }, [raycaster, camera, scene]);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const gain = Math.pow(2, -exposure); // scene values are linear light before the store's exposure
  const reduceMotion = useRef(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => (reduceMotion.current = mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);
  // The story changes the lens; give explore mode back the Canvas default when the film unmounts.
  useEffect(
    () => () => {
      const cam = camera as PerspectiveCamera;
      cam.fov = 62;
      cam.updateProjectionMatrix();
    },
    [camera],
  );

  const parts = useMemo(() => {
    const radial = radialTexture();

    const beam = new ShaderMaterial({
      vertexShader: beamVert,
      fragmentShader: beamFrag,
      uniforms: { uStrength: { value: 0 }, uColor: { value: new Color(1.0, 0.86, 0.66).multiplyScalar(0.55 * gain) } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const beamGeo = new CylinderGeometry(0.035, 0.6, BEAM_TOP, 192, 1, true);

    const count = 520;
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const y = Math.random() * BEAM_TOP;
      const r = lerp(0.6, 0.04, y / BEAM_TOP) * Math.sqrt(Math.random()) * 1.1;
      const a = Math.random() * Math.PI * 2;
      pos.set([IMPACT.x + Math.cos(a) * r, y, IMPACT.z + Math.sin(a) * r], i * 3);
      seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    const dustGeo = new BufferGeometry();
    dustGeo.setAttribute("position", new BufferAttribute(pos, 3));
    dustGeo.setAttribute("seed", new BufferAttribute(seed, 4));
    const dust = new ShaderMaterial({
      vertexShader: dustVert,
      fragmentShader: dustFrag,
      uniforms: { uTime: { value: 0 }, uScale: { value: 300 }, uStrength: { value: 0 }, uColor: { value: new Color(1.0, 0.9, 0.75).multiplyScalar(0.9 * gain) } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });

    const pool = new MeshBasicMaterial({ map: radial, color: new Color(1.0, 0.85, 0.62).multiplyScalar(0.12 * gain), transparent: true, depthWrite: false, blending: AdditiveBlending });
    const flash = new MeshBasicMaterial({ map: radial, color: RIM.clone().multiplyScalar(0.35 * gain), transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0 });

    // A faceted crystal stopper hanging on a brass rod: the drop forms on its tip.
    const profile = [
      [0.001, 0], [0.018, 0.025], [0.04, 0.07], [0.052, 0.115], [0.046, 0.16], [0.026, 0.195], [0.009, 0.215], [0.009, 0.24],
    ].map(([x, y]) => new Vector2(x, y));
    const stopperGeo = new LatheGeometry(profile, 10);
    const crystal = new MeshPhysicalMaterial({
      color: "#ffffff", roughness: 0.02, transmission: 1, thickness: 0.06, ior: 1.55, dispersion: 1.2,
      specularIntensity: 1, envMapIntensity: 2.2, flatShading: true,
    });
    const brass = new MeshStandardMaterial({ color: "#c9a46a", metalness: 1, roughness: 0.22, envMapIntensity: 1.6 });
    const rodGeo = new CylinderGeometry(0.003, 0.003, 1, 8);

    const dropGeo = new SphereGeometry(DROP_RADIUS, 64, 40);
    const oil = new MeshPhysicalMaterial({
      color: "#fff2d6", roughness: 0, transmission: 1, thickness: DROP_RADIUS * 1.6, ior: 1.47,
      attenuationColor: new Color(0.9, 0.42, 0.06), attenuationDistance: 0.014, specularIntensity: 1, envMapIntensity: 1.8,
    });

    // The crown splash: droplets of oil thrown up and out, catching the gold light.
    const splashN = 34;
    const splashGeo = new SphereGeometry(1, 12, 8);
    const splashMat = new MeshPhysicalMaterial({
      color: "#b8641a", roughness: 0.02, metalness: 0, clearcoat: 1, emissive: RIM, emissiveIntensity: 0.03 * gain, envMapIntensity: 1.8,
    });
    const splash = new InstancedMesh(splashGeo, splashMat, splashN);
    splash.frustumCulled = false;
    const seeds = Array.from({ length: splashN }, (_, i) => ({
      a: (i / splashN) * Math.PI * 2 + (Math.random() - 0.5) * 0.25,
      vh: 0.35 + Math.random() * 0.35,
      vv: 0.9 + Math.random() * 0.8,
      r: 0.0015 + Math.random() * 0.0022,
    }));

    return { radial, beam, beamGeo, dust, dustGeo, pool, flash, stopperGeo, crystal, brass, rodGeo, dropGeo, oil, splash, seeds };
  }, [gain]);

  // The wordmark texture waits for the web font, or the canvas would draw a fallback face.
  const wordmark = useRef<Mesh>(null);
  const wordMat = useMemo(
    () => new MeshBasicMaterial({ color: new Color(0.96, 0.9, 0.82).multiplyScalar(0.5 * gain), transparent: false, alphaTest: 0.5, visible: false }),
    [gain],
  );
  useEffect(() => {
    let live = true;
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() || "Georgia, serif";
    let done = false;
    const draw = () => {
      if (!live || done) return;
      done = true;
      wordMat.alphaMap = wordmarkTexture(family);
      wordMat.visible = true;
      wordMat.needsUpdate = true;
    };
    document.fonts.load(`500 200px ${family}`).then(draw, draw);
    const fallback = window.setTimeout(draw, 3000); // never wait forever for a font
    return () => {
      live = false;
      window.clearTimeout(fallback);
    };
  }, [wordMat]);

  useEffect(
    () => () => {
      for (const m of [parts.beam, parts.dust, parts.pool, parts.flash, parts.crystal, parts.brass, parts.oil, wordMat]) m.dispose();
      for (const g of [parts.beamGeo, parts.dustGeo, parts.stopperGeo, parts.rodGeo, parts.dropGeo]) g.dispose();
      parts.radial.dispose();
      wordMat.alphaMap?.dispose();
      parts.splash.geometry.dispose();
      (parts.splash.material as Material).dispose();
      parts.splash.dispose();
      // Leave the room fully lit for explore mode.
      storyUniforms.zbRevealRadius.value = 1000;
      storyUniforms.zbRim.value = 0;
      storyUniforms.zbGrowY.value = 1000;
      postState.tint = [1, 1, 1];
      postState.exposure = 1;
      postState.allowRefine = true;
    },
    [parts, wordMat],
  );

  const refs = {
    beam: useRef<Mesh>(null),
    dust: useRef<Points>(null),
    pool: useRef<Mesh>(null),
    flash: useRef<Mesh>(null),
    stopper: useRef<Object3D>(null),
    drop: useRef<Mesh>(null),
  };
  const tmp = useMemo(() => ({ pos: new Vector3(), tgt: new Vector3(), o: new Object3D(), prev: -1, pad: -1 }), []);

  useFrame((state, dt) => {
    // Follow the scroll with extra easing (a flick of the wheel still plays as a glide).
    const k = reduceMotion.current ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 3.2);
    storyState.s += (storyState.target - storyState.s) * k;
    if (Math.abs(storyState.target - storyState.s) < 1e-4) storyState.s = storyState.target;
    const s = storyState.s;

    // Camera
    cameraAt(s, tmp.pos, tmp.tgt);
    camera.position.copy(tmp.pos);
    camera.lookAt(tmp.tgt);
    const close = smooth(range(s, 1.4, 2.2)) * (1 - smooth(range(s, S.impact, S.impact + 1.2)));
    const fov = lerp(size.width < size.height ? 70 : 55, 34, close);
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    // Story light
    storyUniforms.zbRevealCenter.value.copy(IMPACT);
    storyUniforms.zbRevealRadius.value = revealRadius(s);
    storyUniforms.zbRim.value = rimStrength(s);
    storyUniforms.zbRimColor.value.copy(RIM).multiplyScalar(1.6 * gain);
    storyUniforms.zbGrowY.value = growY(s);

    // Beam, dust and the pool of light under them
    const b = beamStrength(s);
    parts.beam.uniforms.uStrength.value = b;
    parts.dust.uniforms.uStrength.value = b;
    parts.dust.uniforms.uTime.value = state.clock.elapsedTime;
    parts.dust.uniforms.uScale.value = (size.height * dpr) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    parts.pool.opacity = b;
    if (refs.beam.current) refs.beam.current.visible = b > 0.001;
    if (refs.dust.current) refs.dust.current.visible = b > 0.001;
    if (refs.pool.current) refs.pool.current.visible = b > 0.001;
    postState.allowRefine = b < 0.01 && (s < S.portal || s > S.endStart);

    // Stopper: rises back into the ceiling once the room is awake.
    if (refs.stopper.current) {
      const up = smooth(range(s, S.impact + 1.0, S.impact + 3.0));
      refs.stopper.current.position.set(IMPACT.x, STOPPER_TIP + up * 1.0, IMPACT.z);
      refs.stopper.current.visible = up < 0.999;
    }

    // The drop: swells, lets go, falls, stretched a little by its speed.
    const drop = refs.drop.current;
    if (drop) {
      const sc = dropScale(s);
      drop.visible = sc > 0.001;
      const falling = s >= S.letGo;
      const y = falling ? dropY(s) : STOPPER_TIP - DROP_RADIUS * 1.02 * sc;
      drop.position.set(IMPACT.x, y, IMPACT.z);
      const stretch = falling ? 1 + 0.12 * range(s, S.letGo, S.impact) : 1.05 + 0.1 * sc;
      drop.scale.set(sc / Math.sqrt(stretch), sc * stretch, sc / Math.sqrt(stretch));
    }

    // Impact: flash and crown splash (slow motion: one screen of scroll is half a second).
    const fl = refs.flash.current;
    if (fl) {
      const f = s < S.impact ? 0 : Math.exp(-range(s, S.impact, S.impact + 1.0) * 5) * (1 - range(s, S.impact + 0.9, S.impact + 1.0));
      parts.flash.opacity = reduceMotion.current ? f * 0.3 : f;
      fl.visible = f > 0.002;
      fl.scale.setScalar(0.25 + 0.6 * range(s, S.impact, S.impact + 0.6));
    }
    const t = range(s, S.impact, S.impact + 1.2) * 0.6;
    parts.splash.visible = s > S.impact && t < 0.6;
    if (parts.splash.visible) {
      parts.seeds.forEach((d, i) => {
        const yy = d.vv * t - 4.9 * t * t;
        const shrink = yy < 0 ? 0 : (1 - range(t, 0.35, 0.6)) * smooth(range(t, 0.01, 0.05));
        tmp.o.position.set(IMPACT.x + Math.cos(d.a) * d.vh * t, Math.max(yy, 0) + d.r, IMPACT.z + Math.sin(d.a) * d.vh * t);
        const v = Math.hypot(d.vh, d.vv - 9.8 * t);
        tmp.o.scale.set(d.r * shrink, d.r * shrink * (1 + v * 0.6), d.r * shrink);
        tmp.o.lookAt(tmp.o.position.x + Math.cos(d.a) * d.vh, tmp.o.position.y + (d.vv - 9.8 * t), tmp.o.position.z + Math.sin(d.a) * d.vh);
        tmp.o.rotateX(Math.PI / 2);
        tmp.o.updateMatrix();
        parts.splash.setMatrixAt(i, tmp.o.matrix);
      });
      parts.splash.instanceMatrix.needsUpdate = true;
    }

    // Wordmark: glows in the dark, sinks into the floor as the room wakes.
    const wm = wordmark.current;
    if (wm) {
      const sink = smooth(range(s, S.impact + 1.1, S.impact + 3.2));
      wm.position.y = 0.52 - sink * 1.2;
      wm.visible = sink < 0.999;
    }

    // Scent moods: the picture is pushed through each mood's colour.
    const m = moodAt(s);
    const ta = brand.moods[m.a].tint;
    const tb = brand.moods[m.b].tint;
    const ea = brand.moods[m.a].exposure;
    const eb = brand.moods[m.b].exposure;
    for (let c = 0; c < 3; c++) postState.tint[c] = lerp(1, lerp(ta[c], tb[c], m.t), m.weight);
    postState.exposure = lerp(1, lerp(ea, eb, m.t), m.weight);

    // Sound: the ambient chord drops out while the drop hangs, returns with the light.
    const pad = s < S.rise ? 0.55 : s < S.impact ? lerp(0.55, 0.08, range(s, S.rise, S.letGo)) : lerp(0.25, 1, range(s, S.impact, S.wakeEnd));
    if (Math.abs(pad - tmp.pad) > 0.02) {
      sound.setPad(pad);
      sound.setAir(b);
      tmp.pad = pad;
    }
    const prev = tmp.prev;
    tmp.prev = s;
    if (prev >= 0 && s > prev) {
      const crossed = (x: number) => prev < x && s >= x;
      if (crossed(S.impact - 0.02)) sound.tok();
      for (let i = 0; i < 6; i++) if (crossed(S.impact + 0.5 + i * 0.55)) sound.chime(i);
      for (let i = 0; i < 12; i++) if (crossed(S.growStart + 0.15 + i * 0.17)) sound.ting(i);
      for (const x of S.moods) if (crossed(x - 0.1)) sound.whoosh();
      if (crossed(S.archOpen[0] + 0.1)) sound.chime(3, 0.1);
      if (crossed(S.through[0] + 0.4)) sound.whoosh();
      if (crossed(S.name)) sound.chime(5, 0.08);
      for (let i = 0; i < 9; i++) if (crossed(S.dialTurn[0] + (i + 0.5) * ((S.dialTurn[1] - S.dialTurn[0]) / 9))) sound.ting(i);
      if (crossed(S.dimStart + 0.2)) sound.chime(4, 0.08);
      if (crossed(S.dimEnd - 0.1)) sound.chime(0, 0.1);
    }
  });

  return (
    <group>
      <StoryPortal world={world} gain={gain} />
      <mesh ref={refs.beam} geometry={parts.beamGeo} material={parts.beam} position={[IMPACT.x, BEAM_TOP / 2, IMPACT.z]} renderOrder={10} />
      <points ref={refs.dust} geometry={parts.dustGeo} material={parts.dust} frustumCulled={false} renderOrder={11} />
      <mesh ref={refs.pool} material={parts.pool} position={[IMPACT.x, 0.004, IMPACT.z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={9}>
        <planeGeometry args={[1.6, 1.6]} />
      </mesh>
      <mesh ref={refs.flash} material={parts.flash} position={[IMPACT.x, 0.006, IMPACT.z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={12}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <group ref={refs.stopper}>
        <mesh geometry={parts.stopperGeo} material={parts.crystal} />
        <mesh geometry={parts.rodGeo} material={parts.brass} position={[0, 0.24 + 0.5, 0]} />
      </group>
      <mesh ref={refs.drop} geometry={parts.dropGeo} material={parts.oil} />
      <primitive object={parts.splash} />
      <mesh ref={wordmark} name="zb-wordmark" material={wordMat} position={[0, 0.52, 0.42]}>
        <planeGeometry args={[5.4, 5.4 * (768 / 4096)]} />
      </mesh>
    </group>
  );
}


"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AdditiveBlending,
  BackSide,
  Box3,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  HalfFloatType,
  IcosahedronGeometry,
  InstancedMesh,
  type Material,
  type Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  type Scene,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  WebGLRenderTarget,
  DodecahedronGeometry,
} from "three";
import type { Product, World } from "@/lib/types";
import { heroState, storyState } from "./state";
import { DIAL_CENTER_V, lerp, PORTAL, range, S, smooth, toReal } from "./timeline";


/** A free-standing copy of a product (its own materials: the story light must not touch it). */
function cloneProduct(p: Product, targetHeight: number): { obj: Group; height: number; liquid: Color } {
  const g = new Group();
  const src = p.slot;
  src.updateMatrixWorld(true);
  const inv = src.matrixWorld.clone().invert();
  let liquid = new Color(0.75, 0.42, 0.12);
  src.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    const c = m.clone(false);
    c.layers.set(0);
    c.matrixAutoUpdate = true;
    inv.clone().multiply(m.matrixWorld).decompose(c.position, c.quaternion, c.scale);
    const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((mat: Material) => {
      const k = mat.clone();
      k.onBeforeCompile = () => {};
      k.customProgramCacheKey = () => "";
      // The oil's true colour (the glass tuning lightens the surface colour and keeps the hue in attenuation).
      if (/^Liquid/i.test(mat.name)) {
        const pm = mat as MeshPhysicalMaterial;
        liquid = (pm.attenuationColor && pm.transmission > 0 ? pm.attenuationColor : pm.color).clone();
      }
      return k;
    });
    c.material = Array.isArray(m.material) ? mats : mats[0];
    g.add(c);
  });
  // Stand it on its base, centred.
  const box = new Box3().setFromObject(g);
  const centre = box.getCenter(new Vector3());
  for (const ch of g.children) ch.position.sub(new Vector3(centre.x, box.min.y, centre.z));
  // Every bottle is shown at the same height, whatever its real size.
  const h = Math.max(1e-3, box.max.y - box.min.y);
  g.scale.setScalar(targetHeight / h);
  return { obj: g, height: targetHeight, liquid };
}

function textTexture(text: string, italic: boolean, family: string) {
  const c = document.createElement("canvas");
  c.width = 4096;
  c.height = 1024;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.textAlign = "center";
  let size = 760;
  const set = () => (g.font = `${italic ? "italic " : ""}400 ${size}px ${family}`);
  set();
  while (g.measureText(text).width > c.width * 0.96 && size > 60) {
    size -= 10;
    set();
  }
  g.fillText(text, c.width / 2, c.height * 0.72);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const skyFrag = /* glsl */ `
  uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform vec3 uDark; uniform float uDial; uniform float uGain;
  varying vec3 vDir;
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
  void main() {
    vec3 d = normalize(vDir);
    float t = uTime * 0.04;
    float smoke = fbm(d * 2.4 + vec3(0.0, -t * 2.0, t));
    smoke = smoothstep(0.35, 0.85, fbm(d * 3.0 + smoke * 1.6 + vec3(t, 0.0, -t)));
    float glow = pow(max(dot(d, vec3(0.0, 0.15, -1.0)), 0.0), 3.0);
    vec3 col = mix(uA * 0.25, uB, smoke * 0.75) + uB * glow * 0.6;
    col *= 0.35 + 0.65 * smoothstep(-0.6, 0.5, d.y);
    col = mix(col, uDark * (0.5 + 0.5 * smoke), uDial);
    gl_FragColor = vec4(col * uGain, 1.0);
  }`;

const portalVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const portalFrag = /* glsl */ `
  uniform sampler2D tPortal; uniform vec2 uRes; uniform float uOpen;
  void main() {
    vec2 uv = gl_FragCoord.xy / uRes;
    vec3 c = texture2D(tPortal, uv).rgb;
    gl_FragColor = vec4(c * smoothstep(0.0, 0.5, uOpen), 1.0);
  }`;

const smokeVert = /* glsl */ `
  attribute vec4 seed; uniform float uTime; uniform float uScale; varying float vA;
  void main() {
    float life = fract(seed.x + uTime * (0.05 + seed.y * 0.04));
    vec3 p = position;
    p.y += life * 0.5;
    p.x += sin(life * 6.0 + seed.z * 6.28) * 0.04 * life + (seed.w - 0.5) * 0.06 * life;
    p.z += cos(life * 5.0 + seed.w * 6.28) * 0.03 * life;
    vA = smoothstep(0.0, 0.15, life) * (1.0 - life);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = min((0.03 + life * 0.12) * uScale / -mv.z, 220.0);
    gl_Position = projectionMatrix * mv;
  }`;
const smokeFrag = /* glsl */ `
  uniform vec3 uColor; uniform float uStrength; varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(uColor * a * a * vA * uStrength, 1.0);
  }`;

/** Labels for the overlay (dial and portal type), written each frame and read by the DOM loop. */
export const portalLabels = { hero: { name: "", collection: "", meta: "", top: "", heart: "", base: "" }, dial: { name: "", collection: "", index: 0 } };

export function StoryPortal({ world, gain }: { world: World; gain: number }) {
  const { gl, scene, size, camera } = useThree();
  const dpr = useThree((s) => s.viewport.dpr);

  const [heroId, setHeroId] = useState(heroState.id);
  useEffect(() => {
    heroState.listeners.add(setHeroId);
    return () => void heroState.listeners.delete(setHeroId);
  }, []);

  const set = useMemo(() => {
    const products = world.products;
    const hero = products.find((p) => p.id === heroId) ?? products[0];
    const heroClone = cloneProduct(hero, 0.2);
    const lc = heroClone.liquid.clone();
    const hsl = { h: 0, s: 0, l: 0 };
    lc.getHSL(hsl);
    const deep = new Color().setHSL(hsl.h, Math.min(1, hsl.s * 0.9 + 0.1), 0.06);
    const rich = new Color().setHSL(hsl.h, Math.min(1, hsl.s * 0.8 + 0.15), 0.32);
    Object.assign(portalLabels.hero, { name: hero.name, collection: hero.collection, meta: "Perfume oil", ...hero.notes });

    // Sky: smoke in the oil's colour, turning to dark walnut for the dial.
    const sky = new ShaderMaterial({
      vertexShader: skyVert, fragmentShader: skyFrag, side: BackSide, depthWrite: true, // hides the store behind the world set
      uniforms: { uTime: { value: 0 }, uA: { value: deep }, uB: { value: rich }, uDark: { value: new Color(0.07, 0.045, 0.03) }, uDial: { value: 0 }, uGain: { value: gain * 0.9 } },
    });
    const skyGeo = new SphereGeometry(9, 48, 32);

    // The name, huge, cut through by the bottle (the plane passes through the bottle's middle).
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() || "Georgia, serif";
    const nameMat = new MeshBasicMaterial({ color: new Color(0.97, 0.92, 0.84).multiplyScalar(0.85 * gain), alphaMap: textTexture(hero.name, true, family), alphaTest: 0.5, transparent: false });
    const nameGeo = new PlaneGeometry(0.82, 0.82 / 4);

    // Notes: three bands of small objects that fly in and orbit the bottle (top light, heart in the oil's colour, base dark).
    const noteMats = [
      new MeshStandardMaterial({ color: "#e8c787", metalness: 1, roughness: 0.18, emissive: new Color(1, 0.7, 0.35), emissiveIntensity: 0.12 * gain, envMapIntensity: 1.8 }),
      new MeshPhysicalMaterial({ color: rich.clone().offsetHSL(0, 0, 0.12), roughness: 0.15, clearcoat: 1, envMapIntensity: 1.4 }),
      new MeshStandardMaterial({ color: new Color(0.16, 0.09, 0.05), roughness: 0.85, envMapIntensity: 0.12, flatShading: true }),
    ];
    const noteGeos = [new OctahedronGeometry(0.009), new IcosahedronGeometry(0.016, 1), new DodecahedronGeometry(0.008)];
    const perBand = 14;
    const notes = noteMats.map((m, b) => {
      const im = new InstancedMesh(noteGeos[b], m, perBand);
      im.frustumCulled = false;
      return im;
    });
    const noteSeeds = noteMats.map(() =>
      Array.from({ length: perBand }, (_, i) => ({
        a: (i / perBand) * Math.PI * 2 + Math.random() * 0.3, r: 0.2 + Math.random() * 0.16, y: (Math.random() - 0.5) * 0.05,
        from: new Vector3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 3, -1 - Math.random() * 3), spin: Math.random() * 3,
      })),
    );

    // Smoke curling from the cap.
    const n = 70;
    const sp = new Float32Array(n * 3);
    const ss = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) ss.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    const smokeGeo = new BufferGeometry();
    smokeGeo.setAttribute("position", new BufferAttribute(sp, 3));
    smokeGeo.setAttribute("seed", new BufferAttribute(ss, 4));
    const smokeMat = new ShaderMaterial({
      vertexShader: smokeVert, fragmentShader: smokeFrag, transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uScale: { value: 800 }, uColor: { value: new Color(0.9, 0.82, 0.74).multiplyScalar(0.05 * gain) }, uStrength: { value: 0 } },
    });
    const smoke = new Points(smokeGeo, smokeMat);
    smoke.frustumCulled = false;

    // The arch in the store: a window onto the world, rendered live from a second camera.
    const rt = new WebGLRenderTarget(4, 4, { type: HalfFloatType });
    const [aw, ah] = PORTAL.archSize;
    const shape = new Shape();
    shape.moveTo(-aw / 2, -ah / 2);
    shape.lineTo(aw / 2, -ah / 2);
    shape.lineTo(aw / 2, ah / 2 - aw / 2);
    shape.absarc(0, ah / 2 - aw / 2, aw / 2, 0, Math.PI, false);
    shape.lineTo(-aw / 2, -ah / 2);
    const archGeo = new ShapeGeometry(shape, 48);
    const archMat = new ShaderMaterial({ vertexShader: portalVert, fragmentShader: portalFrag, uniforms: { tPortal: { value: rt.texture }, uRes: { value: [1, 1] }, uOpen: { value: 0 } } });
    const rimShape = new Shape();
    const pad = 0.018;
    rimShape.moveTo(-aw / 2 - pad, -ah / 2);
    rimShape.lineTo(aw / 2 + pad, -ah / 2);
    rimShape.lineTo(aw / 2 + pad, ah / 2 - aw / 2);
    rimShape.absarc(0, ah / 2 - aw / 2, aw / 2 + pad, 0, Math.PI, false);
    rimShape.lineTo(-aw / 2 - pad, -ah / 2);
    const rimGeo = new ShapeGeometry(rimShape, 48);
    const rimMat = new MeshBasicMaterial({ color: new Color(1.0, 0.72, 0.38).multiplyScalar(1.4 * gain), transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0 });
    const portalCam = new PerspectiveCamera();

    // The collection dial: pine and brass, ten bottles round the rim (the hero first).
    const pineSrc = (() => {
      let m: Material | undefined;
      scene.traverse((o) => {
        const mm = (o as Mesh).material as Material | undefined;
        if (!m && mm && !Array.isArray(mm) && /^Stand_pine$/i.test(mm.name)) m = mm;
      });
      return m as MeshStandardMaterial | undefined;
    })();
    const pine = pineSrc ? (pineSrc.clone() as MeshStandardMaterial) : new MeshStandardMaterial({ color: "#d9b98a", roughness: 0.6 });
    pine.lightMap = null;
    pine.onBeforeCompile = () => {};
    pine.customProgramCacheKey = () => "";
    pine.envMapIntensity = 1.2;
    const brass = new MeshStandardMaterial({ color: "#c9a46a", metalness: 1, roughness: 0.25, envMapIntensity: 1.6 });
    const dialGeo = new CylinderGeometry(PORTAL.dialRadius + 0.12, PORTAL.dialRadius + 0.12, 0.04, 96);
    const ringGeo = new TorusGeometry(PORTAL.dialRadius + 0.12, 0.007, 12, 128);
    const others = products.filter((p) => p.id !== hero.id);
    const step = Math.max(1, Math.floor(others.length / (PORTAL.dialCount - 1)));
    const dialProducts = [hero, ...Array.from({ length: PORTAL.dialCount - 1 }, (_, i) => others[(i * step) % others.length])];
    const dialBottles = dialProducts.map((p, i) => (i === 0 ? heroClone : cloneProduct(p, 0.2)));

    return {
      hero, heroClone, sky, skyGeo, nameMat, nameGeo, notes, noteSeeds, smoke, smokeMat, rt, archGeo, archMat, rimGeo, rimMat, portalCam,
      pine, brass, dialGeo, ringGeo, dialProducts, dialBottles,
    };
  }, [world, gain, scene, heroId]);

  useEffect(
    () => () => {
      set.rt.dispose();
      (set.nameMat.alphaMap as CanvasTexture | null)?.dispose();
      set.dialBottles.forEach((b) => b.obj.removeFromParent());
      for (const m of [set.sky, set.nameMat, set.smokeMat, set.archMat, set.rimMat, set.pine, set.brass]) m.dispose();
      for (const g of [set.skyGeo, set.nameGeo, set.archGeo, set.rimGeo, set.dialGeo, set.ringGeo, set.smoke.geometry]) g.dispose();
      set.notes.forEach((im) => {
        im.geometry.dispose();
        (im.material as Material).dispose();
        im.dispose();
      });
      // Cloned bottles share geometry with the store, so only their own material copies go.
      set.dialBottles.forEach((b) =>
        b.obj.traverse((o) => {
          const m = (o as Mesh).material;
          if (m) (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose());
        }),
      );
    },
    [set],
  );

  const tmp = useMemo(() => ({ v: new Vector3(), r: new Vector3(), o: new Object3D(), d: new Vector3() }), []);
  const nameRef = useRef<Mesh>(null);
  const dialRef = useRef<Group>(null);
  const archRef = useRef<Group>(null);
  const rootRef = useRef<Group>(null);

  useFrame((state) => {
    const s = storyState.s;
    const t = state.clock.elapsedTime;
    const active = s >= S.portal - 0.3 && s < S.endStart;
    set.sky.uniforms.uTime.value = t;
    set.sky.uniforms.uDial.value = smooth(range(s, S.dial, S.dial + 0.8));
    set.smokeMat.uniforms.uTime.value = t;
    set.smokeMat.uniforms.uScale.value = (size.height * dpr) / (2 * Math.tan(((camera as PerspectiveCamera).fov * Math.PI) / 360));
    set.smokeMat.uniforms.uStrength.value = smooth(range(s, S.world, S.world + 0.6)) * (1 - smooth(range(s, S.dial, S.dial + 0.6)));

    // Hero bottle (virtual path), then into the dial's front slot.
    const hero = set.heroClone.obj;
    hero.visible = active && s >= S.heroRise[0];
    if (hero.visible && s < S.dial + 0.7) {
      const rise = smooth(range(s, S.heroRise[0], S.heroRise[1]));
      const go = range(s, S.through[0], S.through[1]);
      const z = lerp(-1.45, PORTAL.heroVirtual.z, smooth(go));
      tmp.v.set(-0.15, lerp(0.95, 1.45, rise) - set.heroClone.height / 2, z);
      // settle onto the dial's front slot, matching the dial's own spin by the handoff
      const d = s >= S.dial ? smooth(range(s, S.dial, S.dial + 0.7)) : 0;
      if (d > 0) {
        tmp.d.copy(DIAL_CENTER_V).add(new Vector3(0, 0.022 + 0.035, PORTAL.dialRadius)); // slot height plus the front lift
        tmp.v.lerp(tmp.d, d);
      }
      toReal(tmp.v, s, tmp.r);
      hero.position.copy(tmp.r);
      hero.rotation.set(0, t * 0.1 + (t * 0.15 + s * 0.6) * (1 - d), 0);
    }

    // World set: name, notes, smoke, dial.
    const W = PORTAL.world;
    const inWorldSoon = active && s >= S.archOpen[0];
    const nameOn = smooth(range(s, S.name, S.name + 0.5)) * (1 - smooth(range(s, S.dial - 0.45, S.dial - 0.05)));
    set.nameMat.color.setScalar(0).add(new Color(0.97, 0.92, 0.84).multiplyScalar(0.85 * gain * nameOn));
    const nameMesh = nameRef.current;
    const dialGroup = dialRef.current;
    const archGroup = archRef.current;
    const portalRoot = rootRef.current;
    if (nameMesh) {
      nameMesh.visible = inWorldSoon && nameOn > 0.001;
      // Keep the whole name in frame on narrow (portrait) screens.
      const cam = camera as PerspectiveCamera;
      const dist = Math.max(0.2, cam.position.distanceTo(W));
      const visW = 2 * dist * Math.tan((cam.fov * Math.PI) / 360) * cam.aspect;
      nameMesh.scale.setScalar(Math.min(1, (visW * 0.92) / 0.82));
    }
    const assemble = smooth(range(s, S.notes[0], S.notes[1]));
    const leave = smooth(range(s, S.dial - 0.2, S.dial + 0.5));
    set.notes.forEach((im, b) => {
      im.visible = inWorldSoon && assemble > 0.001 && leave < 0.999;
      if (!im.visible) return;
      set.noteSeeds[b].forEach((d, i) => {
        const a = d.a + t * (0.15 + b * 0.05) * (b % 2 ? -1 : 1);
        const ring = tmp.v.set(Math.cos(a) * d.r, (1 - b) * 0.09 + d.y, Math.sin(a) * d.r).add(W);
        tmp.o.position.copy(d.from).add(W).lerp(ring, assemble);
        tmp.o.position.y -= leave * 1.5;
        tmp.o.rotation.set(t * d.spin, t * d.spin * 0.7, 0);
        tmp.o.scale.setScalar(assemble * (1 - leave));
        tmp.o.updateMatrix();
        im.setMatrixAt(i, tmp.o.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
    });
    set.smoke.position.set(W.x, W.y + set.heroClone.height / 2, W.z);
    set.smoke.visible = inWorldSoon;

    // Dial
    const turnT = range(s, S.dialTurn[0], S.dialTurn[1]) * (PORTAL.dialCount - 1);
    const whole = Math.floor(turnT);
    const angle = (whole + smooth(turnT - whole)) * ((Math.PI * 2) / PORTAL.dialCount);
    const front = Math.round(turnT) % PORTAL.dialCount;
    portalLabels.dial.index = front;
    portalLabels.dial.name = set.dialProducts[front].name;
    portalLabels.dial.collection = set.dialProducts[front].collection;
    const dialIn = smooth(range(s, S.dial - 0.2, S.dial + 0.6));
    if (dialGroup) {
      dialGroup.visible = inWorldSoon && dialIn > 0.001;
      toReal(DIAL_CENTER_V, Math.max(s, S.world), tmp.r);
      dialGroup.position.set(tmp.r.x, tmp.r.y - (1 - dialIn) * 0.6, tmp.r.z);
      // Turning the dial backwards brings bottle `front` to the camera side.
      dialGroup.rotation.y = -angle;
      set.dialBottles.forEach((b, i) => {
        if (i === 0 && s < S.dial + 0.7) return; // the hero is still arriving
        const a = (i * Math.PI * 2) / PORTAL.dialCount;
        const lift = i === front ? smooth(1 - Math.abs(turnT - Math.round(turnT)) * 2) * 0.035 : 0;
        if (b.obj.parent !== dialGroup) dialGroup.add(b.obj);
        b.obj.visible = true;
        b.obj.position.set(Math.sin(a) * PORTAL.dialRadius, 0.022 + lift, Math.cos(a) * PORTAL.dialRadius);
        b.obj.rotation.set(0, a + t * 0.1, 0);
      });
    }
    if (s < S.dial + 0.7 && hero.parent !== portalRoot && portalRoot) portalRoot.add(hero);

    // Arch and the live view through it.
    const open = smooth(range(s, S.archOpen[0], S.archOpen[1]));
    const camInStore = s < S.world && camera.position.z > PORTAL.archZ - 0.001 && camera.position.z < 10;
    if (archGroup) {
      archGroup.visible = active && open > 0.001 && camInStore;
      archGroup.scale.set(open, open, 1);
    }
    set.archMat.uniforms.uOpen.value = open;
    set.rimMat.opacity = open * (1 - range(s, S.through[0] + 0.3, S.through[1]));
    if (archGroup?.visible) {
      const w = Math.max(1, Math.floor(size.width * dpr));
      const h = Math.max(1, Math.floor(size.height * dpr));
      if (set.rt.width !== w || set.rt.height !== h) set.rt.setSize(w, h);
      set.archMat.uniforms.uRes.value = [w, h];
      const pc = set.portalCam;
      const cam = camera as PerspectiveCamera;
      pc.fov = cam.fov;
      pc.aspect = cam.aspect;
      pc.near = cam.near;
      pc.far = cam.far;
      pc.updateProjectionMatrix();
      pc.position.copy(cam.position).add(PORTAL.offset);
      pc.quaternion.copy(cam.quaternion);
      pc.updateMatrixWorld();
      archGroup.visible = false;
      const prev = gl.getRenderTarget();
      gl.setRenderTarget(set.rt);
      gl.clear();
      gl.render(scene as Scene, pc);
      gl.setRenderTarget(prev);
      archGroup.visible = true;
    }
  });

  return (
    <group ref={rootRef}>
      <primitive object={set.heroClone.obj} />
      <group position={PORTAL.world.toArray()}>
        <mesh geometry={set.skyGeo} material={set.sky} renderOrder={-1} />
        <mesh ref={nameRef} geometry={set.nameGeo} material={set.nameMat} />
      </group>
      {set.notes.map((im, i) => <primitive key={i} object={im} />)}
      <primitive object={set.smoke} />
      <group ref={dialRef}>
        <mesh geometry={set.dialGeo} material={set.pine} position={[0, -0.02, 0]} />
        <mesh geometry={set.ringGeo} material={set.brass} rotation={[Math.PI / 2, 0, 0]} />
      </group>
      <group ref={archRef} position={PORTAL.archCenter.toArray()}>
        <mesh geometry={set.rimGeo} material={set.rimMat} position={[0, 0, -0.002]} />
        <mesh geometry={set.archGeo} material={set.archMat} />
      </group>
    </group>
  );
}

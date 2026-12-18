"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { HalfFloatType, Matrix4, Vector2 } from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { Pass } from "three/examples/jsm/postprocessing/Pass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";
import { SMAAPass } from "three/examples/jsm/postprocessing/SMAAPass.js";
import { TAARenderPass } from "three/examples/jsm/postprocessing/TAARenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import type { Quality } from "@/lib/quality";
import { postState } from "./story/state";

/**
 * The camera: what turns a render into a photograph.
 * - Progressive refinement: while the camera is still, every frame adds one sub-pixel-shifted sample
 *   (TAA accumulation), so a paused view converges to a 32-sample, perfectly smooth image in about half a second.
 * - Bloom: bright lights and highlights glow into their surroundings, as through a real lens.
 * - Grade (after tone mapping), measured against the reference photo: 25% less saturation and a cooler
 *   white balance (our whites were orange: blue/red 0.54 against the photo's 0.72), highlights opened up
 *   (the photo's brightest 5% sit at 198/255, ours at 169) with the mids left alone, a soft vignette and fine grain.
 * - SMAA smooths edges while the camera moves (accumulation takes over when it stops).
 */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrain: { value: 0.03 },
    uVignette: { value: 0.18 },
    uSaturation: { value: 0.62 },
    uHighlights: { value: 0.3 },
    uBalance: { value: [0.97, 1.0, 1.1] },
    uAspect: { value: 1 },
    uTint: { value: [1, 1, 1] },
    uExposure: { value: 1 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uGrain, uVignette, uSaturation, uHighlights, uAspect;
    uniform vec3 uBalance;
    uniform vec3 uTint;
    uniform float uExposure;
    varying vec2 vUv;
    float hash(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
    void main() {
      // Story moods push the whole picture through a colour (1,1,1 and 1.0 leave it untouched).
      vec3 c = texture2D(tDiffuse, vUv).rgb * uTint * uExposure;
      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      // Only the bright warm areas were over-coloured: desaturate and cool the highlights, keep rich darks (burgundy, walnut).
      float hi = smoothstep(0.25, 0.75, luma);
      c = mix(vec3(luma), c, mix(1.0, uSaturation, hi)) * mix(vec3(1.0), uBalance, hi) * 1.06;
      // Open the highlights only: stretch everything above the mids toward white.
      c += (c - 0.5) * uHighlights * smoothstep(0.4, 0.7, c);
      // Black point: the photo's shadows reach deeper than ours.
      c = max(c - 0.035, 0.0) / 0.965;
      vec2 d = (vUv - 0.5) * vec2(uAspect, 1.0);
      c *= 1.0 - uVignette * smoothstep(0.35, 1.05, length(d) * 1.25);
      // Grain: stronger in the mids, as on film; changes every frame.
      float g = hash(vUv * 1024.0 + fract(uTime) * 61.7) - 0.5;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c += g * uGrain * (0.35 + 0.65 * (1.0 - abs(l * 2.0 - 1.0)));
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

/** Draw calls of the main scene render (the ?perf overlay), read straight after the scene pass,
 * before the post passes (one full-screen draw each) add to the count. */
export const frameStats = { sceneCalls: 0, sceneTriangles: 0 };
class StatsPass extends Pass {
  constructor() {
    super();
    this.needsSwap = false;
  }
  render(renderer: import("three").WebGLRenderer) {
    frameStats.sceneCalls = renderer.info.render.calls;
    frameStats.sceneTriangles = renderer.info.render.triangles;
  }
}

/** Anything that changes the picture while the camera is still (animated lights, moving objects) must call this,
 * or the refined image would freeze on the old frame. */
let restartRefine = () => {};
export function refineAgain() {
  restartRefine();
}

/** `dof`: add a depth-of-field pass driven by postState.dof (the stand page blurs the store behind the stand). */
export function PostFX({ quality, exposure, dof = false }: { quality: Quality; exposure: number; dof?: boolean }) {
  const { gl, scene, camera, size } = useThree();
  const dpr = useThree((s) => s.viewport.dpr);
  const still = useRef({ last: new Matrix4(), frames: 0, dofKey: 0 });

  const fx = useMemo(() => {
    const composer = new EffectComposer(gl);
    composer.renderTarget1.texture.type = HalfFloatType;
    composer.renderTarget2.texture.type = HalfFloatType;
    const taa = new TAARenderPass(scene, camera, 0x000000, 1);
    taa.unbiased = true;
    taa.sampleLevel = 0; // one render per frame; when still, each frame adds one more jittered sample
    taa.accumulate = false;
    composer.addPass(taa);
    composer.addPass(new StatsPass());
    // Depth of field sits on the scene's linear light, before bloom and the grade (a real lens blurs first).
    const bokeh = dof ? new BokehPass(scene, camera, { focus: 3.5, aperture: 0, maxblur: 0 }) : null;
    if (bokeh) {
      bokeh.enabled = false;
      composer.addPass(bokeh);
    }
    // Bloom works on the scene's linear light, before exposure: only true highlights glow.
    const exposureMul = Math.pow(2, exposure);
    const bloom = new UnrealBloomPass(new Vector2(256, 256), quality.tier === "low" ? 0.2 : 0.24, 0.4, 0.95 / exposureMul);
    composer.addPass(bloom);
    composer.addPass(new OutputPass()); // tone mapping (PBR Neutral) and sRGB
    const grade = new ShaderPass(GradeShader);
    composer.addPass(grade);
    // ?raw: no grade and no bloom, to compare against the untouched render.
    if (new URLSearchParams(window.location.search).has("raw")) grade.enabled = bloom.enabled = false;
    const smaa = new SMAAPass();
    composer.addPass(smaa);
    return { composer, taa, bloom, grade, smaa, bokeh };
  }, [gl, scene, camera, exposure, quality.tier, dof]);

  useEffect(() => {
    restartRefine = () => void (still.current.frames = 0);
    return () => void (restartRefine = () => {});
  }, []);

  useEffect(() => {
    fx.composer.setPixelRatio(dpr);
    fx.composer.setSize(size.width, size.height);
    fx.grade.uniforms.uAspect.value = size.width / size.height;
    // A resize clears the accumulation buffers: start refining again, or a half-finished (dark) image stays up.
    still.current.frames = 0;
  }, [fx, size, dpr]);

  useEffect(() => () => fx.composer.dispose(), [fx]);

  // Priority 1: R3F stops its own render and this one draws the frame.
  useFrame((state, delta) => {
    const s = still.current;
    const moved = !s.last.equals(camera.matrixWorld);
    s.last.copy(camera.matrixWorld);
    s.frames = moved ? 0 : s.frames + 1;
    const accumulate = s.frames > 2 && postState.allowRefine;
    // Once converged, stop SMAA from softening the finished image; it only helps while moving.
    fx.smaa.enabled = !accumulate;
    fx.taa.accumulate = accumulate;
    fx.grade.uniforms.uTime.value = state.clock.elapsedTime;
    fx.grade.uniforms.uTint.value = postState.tint;
    fx.grade.uniforms.uExposure.value = postState.exposure;
    if (fx.bokeh) {
      const a = postState.dof.amount;
      const was = fx.bokeh.enabled;
      fx.bokeh.enabled = a > 0.01;
      const u = fx.bokeh.uniforms as Record<"focus" | "aperture" | "maxblur", { value: number }>;
      u.focus.value = postState.dof.focus;
      u.aperture.value = 0.004 * a;
      u.maxblur.value = 0.012 * a;
      // A change of blur changes the picture while the camera is still: refine it again.
      const key = Math.round(a * 50);
      if (was !== fx.bokeh.enabled || key !== s.dofKey) s.frames = 0;
      s.dofKey = key;
    }
    // Count this frame's draws from here (the scene pass renders in several calls, see StatsPass).
    gl.info.autoReset = false;
    gl.info.reset();
    fx.composer.render(delta);
  }, 1);

  return null;
}

import { Color, type Material, type Object3D, type Mesh, Vector3, type WebGLProgramParametersWithUniforms } from "three";

/**
 * The story's light: one set of uniforms shared by every material in the boutique.
 *
 * Reveal: a sphere of light grows from the point where the drop lands. Inside it the room is lit as
 * baked; outside it is black; on its edge a thin gold band of light races across every surface, so the
 * floor wakes first, then the walls from the bottom up, and the ceiling coves last, like a fuse.
 * Growth (prestige stand only): everything above a height is cut away with a glowing edge, so the
 * stand rises from its stump like a time-lapse tree.
 *
 * Defaults leave the room fully lit, so explore mode and tests see the normal boutique.
 */
export const storyUniforms = {
  zbRevealCenter: { value: new Vector3(0, 0, 1.25) },
  zbRevealRadius: { value: 1000 },
  zbRevealSoft: { value: 0.9 },
  zbRim: { value: 0 },
  zbRimColor: { value: new Color(1.0, 0.6, 0.26) },
  zbDark: { value: 0 },
  zbGrowY: { value: 1000 },
};

const VERT_PARS = "varying vec3 zbWorld;\nvoid main() {";
const VERT_MAIN = `#include <project_vertex>
  {
    vec4 zbw = vec4( transformed, 1.0 );
    #ifdef USE_BATCHING
      zbw = batchingMatrix * zbw;
    #endif
    #ifdef USE_INSTANCING
      zbw = instanceMatrix * zbw;
    #endif
    zbWorld = ( modelMatrix * zbw ).xyz;
  }`;

const FRAG_PARS = `uniform vec3 zbRevealCenter;
uniform float zbRevealRadius;
uniform float zbRevealSoft;
uniform float zbRim;
uniform vec3 zbRimColor;
uniform float zbDark;
uniform float zbGrowY;
varying vec3 zbWorld;
void main() {`;

const FRAG_MAIN = `{
    vec3 zbd = zbWorld - zbRevealCenter;
    zbd.y *= 0.85;
    float zbDist = length( zbd );
    float zbLit = 1.0 - smoothstep( zbRevealRadius - zbRevealSoft, zbRevealRadius, zbDist );
    float zbBand = exp( -pow( ( zbDist - zbRevealRadius + 0.05 ) / 0.09, 2.0 ) ) * zbRim;
    #ifdef ZB_STAND
      if ( zbWorld.y > zbGrowY ) discard;
      zbBand += exp( -( zbGrowY - zbWorld.y ) / 0.05 ) * step( zbGrowY, 50.0 ) * 0.5 * zbLit;
    #endif
    gl_FragColor.rgb = gl_FragColor.rgb * mix( zbDark, 1.0, zbLit ) + zbRimColor * zbBand;
  }
  #include <tonemapping_fragment>`;

/** Add the story light to a material's shader. Called from every onBeforeCompile in the scene. */
export function applyReveal(shader: WebGLProgramParametersWithUniforms, stand: boolean) {
  if (!shader.fragmentShader.includes("#include <tonemapping_fragment>")) return;
  Object.assign(shader.uniforms, storyUniforms);
  shader.vertexShader = shader.vertexShader.replace("void main() {", VERT_PARS).replace("#include <project_vertex>", VERT_MAIN);
  shader.fragmentShader = shader.fragmentShader.replace("void main() {", FRAG_PARS).replace("#include <tonemapping_fragment>", FRAG_MAIN);
  if (stand) shader.fragmentShader = "#define ZB_STAND\n" + shader.fragmentShader;
}

export const revealKey = (mat: Material) => (mat.userData.zbStand ? "-zbst" : "-zbrv");

/** Flag the stand's materials (read when they compile, also by clones made from them). */
export function markStand(root: Object3D) {
  root.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) mat.userData.zbStand = true;
  });
}

/** Give the story light to every material that has no shader patch of its own (baked ones get it in patchMaterial). */
export function revealAll(roots: Object3D[]) {
  for (const root of roots)
    root.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        if (mat.userData.zbBaked || mat.userData.zbRevealed || mat.userData.zbShadow) continue;
        mat.userData.zbRevealed = true;
        const stand = !!mat.userData.zbStand;
        mat.onBeforeCompile = (shader) => applyReveal(shader, stand);
        mat.customProgramCacheKey = () => revealKey(mat);
        mat.needsUpdate = true;
      }
    });
}

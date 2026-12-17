import { applyReveal, revealKey } from "./reveal";
import { type Material, type MeshStandardMaterial, ShaderChunk, type Texture, type Matrix4, type Vector2 } from "three";

/**
 * Shader patches for materials lit by a baked lightmap.
 *
 * 1. Specular-only environment. three.js lights a standard material from its envMap twice: diffuse
 *    (irradiance) and specular (reflections). The lightmap already holds the diffuse light, so the
 *    probe's diffuse part would light the surface twice. With it removed, the probe can run at full
 *    strength and glossy things (lacquer, polished stone, bronze) reflect the lit room properly.
 * 2. Planar reflection (the polished floor): a mirrored render of the room, added with Fresnel.
 * 3. Glow falloff (the frosted pendant globes): brightest facing the eye, dimmer at the rim.
 */

const MAPS_SPECULAR_ONLY = ShaderChunk.lights_fragment_maps.replace(
  "iblIrradiance += getIBLIrradiance( geometryNormal );",
  "#ifndef USE_LIGHTMAP\n\t\t\tiblIrradiance += getIBLIrradiance( geometryNormal );\n\t\t\t#endif",
);

export type ReflectionUniforms = {
  zbReflTex: { value: Texture | null };
  zbReflMatrix: { value: Matrix4 };
  zbReflTexel: { value: Vector2 };
  zbReflStrength: { value: number };
};

type Patch = { reflection?: ReflectionUniforms; glowFalloff?: number };

export function patchMaterial(mat: MeshStandardMaterial, patch: Patch = {}) {
  const key = `zb-baked${patch.reflection ? "-refl" : ""}${patch.glowFalloff ? `-glow${patch.glowFalloff}` : ""}${revealKey(mat)}`;
  mat.userData.zbBaked = true;
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <lights_fragment_maps>", MAPS_SPECULAR_ONLY);

    if (patch.glowFalloff) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        totalEmissiveRadiance *= mix( ${(1 - patch.glowFalloff).toFixed(3)}, 1.0, saturate( dot( normal, normalize( vViewPosition ) ) ) );`,
      );
    }

    if (patch.reflection) {
      Object.assign(shader.uniforms, patch.reflection);
      shader.vertexShader = shader.vertexShader
        .replace("void main() {", "uniform mat4 zbReflMatrix;\nvarying vec4 zbReflUv;\nvoid main() {")
        .replace("#include <project_vertex>", "#include <project_vertex>\n\tzbReflUv = zbReflMatrix * modelMatrix * vec4( transformed, 1.0 );");
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "void main() {",
          "uniform sampler2D zbReflTex;\nuniform vec2 zbReflTexel;\nuniform float zbReflStrength;\nvarying vec4 zbReflUv;\nvoid main() {",
        )
        .replace(
          "#include <opaque_fragment>",
          `{
            // Polished stone: a slightly soft mirror image, stronger at grazing angles (Fresnel).
            vec2 ruv = zbReflUv.xy / zbReflUv.w;
            vec2 t = zbReflTexel * 2.0;
            vec3 refl = texture2D( zbReflTex, ruv ).rgb * 0.36
              + ( texture2D( zbReflTex, ruv + vec2( t.x, 0.0 ) ).rgb + texture2D( zbReflTex, ruv - vec2( t.x, 0.0 ) ).rgb
                + texture2D( zbReflTex, ruv + vec2( 0.0, t.y ) ).rgb + texture2D( zbReflTex, ruv - vec2( 0.0, t.y ) ).rgb ) * 0.16;
            float NoV = saturate( dot( normal, normalize( vViewPosition ) ) );
            float F = 0.04 + 0.96 * pow( 1.0 - NoV, 5.0 );
            outgoingLight += refl * F * zbReflStrength;
          }
          #include <opaque_fragment>`,
        );
    }
    applyReveal(shader, !!mat.userData.zbStand);
  };
  mat.customProgramCacheKey = () => key;
  mat.needsUpdate = true;
}

export function isGlobe(mat: Material) {
  return /globe/i.test(mat.name);
}

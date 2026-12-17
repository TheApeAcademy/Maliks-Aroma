/**
 * Quality tiers, picked once from the device and overridable with ?tier=high|medium|low.
 *
 * - high: dedicated or Apple GPUs. Full resolution up to 2x, floor mirror at half resolution, real glass.
 * - medium: integrated laptop graphics such as the Intel HD 520. Capped resolution, a coarser mirror.
 * - low: phones and software renderers. No live mirror (the probe still gives the floor its sheen),
 *   and bottle glass drawn as tinted see-through instead of refracting (which costs a second render).
 */
export type Tier = "high" | "medium" | "low";

export type Quality = {
  tier: Tier;
  dpr: [number, number];
  reflectionScale: number; // share of the screen the floor mirror is rendered at; 0 = off
  refraction: boolean;
};

const SETTINGS: Record<Tier, Omit<Quality, "tier">> = {
  high: { dpr: [1, 2], reflectionScale: 0.5, refraction: true },
  medium: { dpr: [1, 1.25], reflectionScale: 0.35, refraction: true },
  low: { dpr: [1, 1.25], reflectionScale: 0, refraction: false },
};

function gpuName(): string {
  try {
    const gl = document.createElement("canvas").getContext("webgl2") as WebGL2RenderingContext | null;
    if (!gl) return "";
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return name;
  } catch {
    return "";
  }
}

export function detectQuality(): Quality {
  const forced = new URLSearchParams(window.location.search).get("tier");
  let tier: Tier;
  if (forced === "high" || forced === "medium" || forced === "low") tier = forced;
  else {
    const gpu = gpuName();
    const phone = window.matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 820;
    if (phone || /Mali|Adreno|PowerVR|Apple GPU|SwiftShader|llvmpipe/i.test(gpu)) tier = "low";
    else if (/Intel/i.test(gpu)) tier = "medium";
    else tier = "high";
  }
  return { tier, ...SETTINGS[tier] };
}

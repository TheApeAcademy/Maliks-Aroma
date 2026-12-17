// Optimise the Blender exports for the web: build/*.raw.glb -> public/models/*.glb
//
//   1. gltf-transform optimize: dedupe, weld, meshopt geometry. Joining, flattening and instancing
//      stay off, because every node keeps its name and product data for picking.
//   2. Textures as KTX2 GPU textures, which stay compressed on the GPU (about a sixth of the memory
//      of WebP once decoded): UASTC for the label atlas so the small print stays sharp, ETC1S for
//      the stone, wood and metal. Needs the `ktx` tool from KTX-Software; without it the textures
//      fall back to WebP and the build says so.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const MODELS = ["store", "stand"];
const cli = (...args) => execFileSync("npx", ["gltf-transform", ...args], { stdio: ["ignore", "ignore", "inherit"] });

let ktx = true;
try {
  execFileSync("ktx", ["--version"], { stdio: "ignore" });
} catch {
  ktx = false;
  console.warn("models: `ktx` (KTX-Software) not found, textures fall back to WebP");
}

const tmp = mkdtempSync(join(tmpdir(), "zb-models-"));
try {
  for (const name of MODELS) {
    const src = `../build/${name}.raw.glb`;
    const out = `public/models/${name}.glb`;
    const keep = ["--join", "false", "--flatten", "false", "--instance", "false", "--palette", "false", "--simplify", "false", "--prune-attributes", "false"];
    if (!ktx) {
      cli("optimize", src, out, "--compress", "meshopt", ...keep, "--texture-compress", "webp");
    } else {
      const [a, b, c] = ["a", "b", "c"].map((s) => join(tmp, `${name}.${s}.glb`));
      cli("optimize", src, a, "--compress", "false", ...keep, "--texture-compress", "false");
      cli("uastc", a, b, "--pattern", "labels*", "--level", "2", "--rdo", "--rdo-lambda", "2", "--zstd", "18");
      cli("etc1s", b, c, "--quality", "220");
      cli("meshopt", c, out);
    }
    console.log("model", out);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

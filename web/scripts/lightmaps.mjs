// Ship the baked lighting: lightmap PNGs -> WebP, and the reflection probe (compressed EXR), into public/models.
// Run after the Blender build (scripts/build.sh does it).
import { copyFile, mkdir, readdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const src = new URL("../../build/lightmaps/", import.meta.url).pathname;
const dst = new URL("../public/models/", import.meta.url).pathname;
await mkdir(dst, { recursive: true });
for (const f of await readdir(src)) {
  if (f.endsWith(".png")) {
    const out = join(dst, f.replace(/\.png$/, ".webp"));
    await sharp(join(src, f)).webp({ quality: 90, effort: 5 }).toFile(out);
    console.log("lightmap", out);
  } else if (f.endsWith(".exr")) {
    await copyFile(join(src, f), join(dst, f));
    console.log("environment", join(dst, f));
  }
}

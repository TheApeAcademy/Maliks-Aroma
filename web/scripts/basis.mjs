// Copy three's Basis Universal transcoder into public/basis, so KTX2 textures can be decoded in the
// browser with the transcoder that matches the installed three.js version.
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public/basis", { recursive: true });
for (const f of ["basis_transcoder.js", "basis_transcoder.wasm"]) {
  copyFileSync(`node_modules/three/examples/jsm/libs/basis/${f}`, `public/basis/${f}`);
}

import type { WebGLRenderer } from "three";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";

let shared: KTX2Loader | null = null;

/** One KTX2 decoder for the page: it picks the GPU's own compressed format (BC7, ASTC, ETC...) on first use. */
export function ktx2For(gl: WebGLRenderer): KTX2Loader {
  if (!shared) shared = new KTX2Loader().setTranscoderPath("/basis/").detectSupport(gl);
  return shared;
}

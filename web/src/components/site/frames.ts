"use client";

/**
 * A film cut into frames, drawn to a canvas and scrubbed by scroll. Frames load coarse-to-fine
 * (every 16th, then 8th, 4th...), so any scroll position has a near frame early and the full set follows.
 */
export class FrameFilm {
  imgs: (HTMLImageElement | null)[];
  ready: boolean[];
  private started = false;
  constructor(private base: string, public count: number, private pad = 3) {
    this.imgs = new Array(count).fill(null);
    this.ready = new Array(count).fill(false);
  }
  src(i: number) {
    return `${this.base}/${String(i).padStart(this.pad, "0")}.webp`;
  }
  load(first: number[] = [0]) {
    if (this.started) return;
    this.started = true;
    const order: number[] = [...first];
    for (let step = 16; step >= 1; step = step / 2) for (let i = 0; i < this.count; i += step) if (!order.includes(i)) order.push(i);
    let cursor = 0;
    const next = () => {
      if (cursor >= order.length) return;
      const i = order[cursor++];
      const img = new Image();
      img.decoding = "async";
      img.onload = img.onerror = () => {
        this.ready[i] = img.naturalWidth > 0;
        next();
      };
      img.src = this.src(i);
      this.imgs[i] = img;
    };
    for (let k = 0; k < 6; k++) next();
  }
  /** The loaded frame nearest to i. */
  nearest(i: number) {
    i = Math.max(0, Math.min(this.count - 1, Math.round(i)));
    for (let d = 0; d < this.count; d++) {
      if (i - d >= 0 && this.ready[i - d]) return this.imgs[i - d];
      if (i + d < this.count && this.ready[i + d]) return this.imgs[i + d];
    }
    return null;
  }
}

/** Draw an image to cover a canvas, with an optional zoom about a focus point (fractions of the image). */
export function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number, zoom = 1, fx = 0.5, fy = 0.5) {
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const s = Math.max(w / iw, h / ih) * zoom;
  const dw = iw * s, dh = ih * s;
  // Keep the focus point where it sits at zoom 1.
  const s1 = Math.max(w / iw, h / ih);
  const px = (w - iw * s1) / 2 + fx * iw * s1, py = (h - ih * s1) / 2 + fy * ih * s1;
  ctx.drawImage(img, px - fx * dw, py - fy * dh, dw, dh);
}

/** Size a canvas to its box at the device pixel ratio (capped). Returns css width and height. */
export function fitCanvas(c: HTMLCanvasElement, maxDpr = 2) {
  const dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
  const w = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  }
  const ctx = c.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

"use client";

import { useEffect, useRef } from "react";
import { onFrame, reducedMotion } from "./engine";
import { GOLD, HERO_PIN, heroProgress } from "./presence";

const cl = (x: number) => Math.max(0, Math.min(1, x));

/**
 * 00 Presence. Pure black. The honey gold is scrubbed by scroll on one canvas: a drop flows to the centre,
 * gathers at the lip and pours into the neck. The bottle itself is the persistent bottle (BottleLayer), which
 * rises into place, fills and is sealed; then the first line arrives word by word.
 */
export function Hero() {
  const cv = useRef<HTMLCanvasElement>(null);
  const line = useRef<HTMLHeadingElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = cv.current!;
    const ctx = canvas.getContext("2d")!;
    const reduce = reducedMotion();
    const seq: (HTMLImageElement | null)[] = GOLD.map(() => null);
    const load = (i: number) => {
      if (seq[i]) return seq[i]!;
      const im = new Image();
      im.decoding = "async";
      im.src = GOLD[i];
      seq[i] = im;
      return im;
    };
    const ready = (im: HTMLImageElement | null) => !!im && im.complete && im.naturalWidth > 0;
    // The first 20 frames come with the page; the rest stream in, in order, once it has loaded.
    if (!reduce) for (let i = 0; i < 20; i++) load(i);
    let next = 20;
    const stream = () => {
      if (reduce || next >= GOLD.length) return;
      const im = load(next++);
      im.onload = im.onerror = stream;
    };
    if (document.readyState === "complete") stream();
    else window.addEventListener("load", stream, { once: true });

    let size = "";
    let drawn: HTMLImageElement | null = null;
    const words = Array.from(line.current!.querySelectorAll<HTMLElement>("[data-w]"));

    const draw = (im: HTMLImageElement, W: number, H: number, phone: boolean) => {
      const c = canvas, r = c.width / W;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, c.width, c.height);
      if (phone) {
        // The whole stream fits: the gold at 0.4 scale (on a 390 wide phone), its landing point on the bottle's neck.
        const g = 0.4 * (W / 390);
        const ox = 290 * (W / 390) - 716 * g, oy = 0.3422 * H - 347 * g;
        ctx.drawImage(im, ox * r, oy * r, 1440 * g * r, 900 * g * r);
      } else {
        const k = Math.max(c.width / 1440, c.height / 900);
        ctx.drawImage(im, (c.width - 1440 * k) / 2, 0, 1440 * k, 900 * k);
      }
      drawn = im;
    };

    const off = onFrame((now) => {
      const W = window.innerWidth, H = window.innerHeight, phone = W < 720;
      const hp = heroProgress(now);
      const top = window.scrollY, end = HERO_PIN * H;
      if (top > end + H * 1.2) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const key = `${W}x${H}x${dpr}`;
      if (key !== size) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        size = key;
        drawn = null;
      }

      // --- the gold
      if (hp < 1 && !reduce) {
        let idx: number;
        if (hp < 0.45) idx = Math.round((hp / 0.45) * 47);
        else if (hp < 0.62) idx = 48 + Math.round(((hp - 0.45) / 0.17) * 23);
        else idx = 72 + Math.min(35, Math.round(((hp - 0.62) / 0.3) * 35));
        let k = idx;
        while (k > 0 && !ready(seq[k])) k--;
        const im = seq[k];
        if (ready(im) && im !== drawn) draw(im!, W, H, phone);
        canvas.style.opacity = hp < 0.92 ? "1" : String(1 - cl((hp - 0.92) / 0.08));
      } else canvas.style.opacity = "0";
      bar.current!.style.opacity = String(cl(1 - hp / 0.03));

      // --- the line rises word by word as the cap seats, and leaves with the hero
      const r = (hp - 0.94) / 0.08;
      const leave = Math.max(0, 1 - (top - end) / (H * 0.35));
      line.current!.style.opacity = hp > 0.94 ? String(hp >= 1 ? leave : 1) : "0";
      words.forEach((w, i) => {
        const pw = cl((r - i * 0.12) / 0.6);
        const q = reduce ? 1 : 1 - Math.pow(1 - pw, 4);
        w.style.opacity = String(q);
        w.style.transform = `translateY(${((1 - q) * 0.6).toFixed(3)}em)`;
      });
    });
    return () => {
      off();
      window.removeEventListener("load", stream);
    };
  }, []);

  return (
    <section id="presence" className="hx" data-tone="dark" data-ground="black" data-chapter="presence" aria-label="Forty-four oils, one obsession">
      <div className="hx-stage">
        <canvas ref={cv} className="hx-gold" role="img" aria-label="A rivulet of molten gold flowing across black, then falling into the bottle" />
        <h1 ref={line} className="hx-line" aria-label="Forty-four oils, one obsession.">
          <span data-w="0">Forty-four</span> <span data-w="1">oils,</span> <em data-w="2">one</em> <em data-w="3">obsession.</em>
        </h1>
        <div ref={bar} className="hx-bar" aria-hidden="true">
          <span>Scroll</span>
          <i />
        </div>
      </div>
    </section>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { eio, eo, lerp, onFrame, pinProgress, reducedMotion, seg, inView } from "./engine";
import { TURN, RATIO, houseBottle } from "./bottle";
import { prepFilm, scrubTo } from "./film";
import { theme } from "./theme";

/**
 * 02 Notes and 03 Crown, one pinned stage:
 *  in: the house bottle grows until its oil fills the screen and the oud shows through the glass;
 *  film: the notes film scrubbed by scroll, each word riding its ingredient;
 *  out: on the last near-black frame the dust settles into the crown (light mode: the dark opens to porcelain);
 *  the crown page; then the camera pushes through the crown, into the boutique.
 */
const IN = { a: 0, b: 0.1 };
const FILM = { a: 0.1, b: 0.66 };
const OUT = { a: 0.67, b: 0.75 };
const PAGE = { a: 0.75, b: 0.79 };
const PUSH = { a: 0.85, b: 1 };
const CROWN_RATIO = 944 / 693;

export function NotesCrown() {
  const root = useRef<HTMLElement>(null);
  const r = useRef<Record<string, HTMLElement | null>>({});
  const set = (k: string) => (el: HTMLElement | null) => {
    r.current[k] = el;
  };

  useEffect(() => {
    const canvas = r.current.film as unknown as HTMLVideoElement;
    const unprep = prepFilm(canvas);
    const off = onFrame(() => {
      const el = root.current;
      if (!el) return;
      if (!inView(el, window.innerHeight * 1.5)) return;
      if (canvas.preload !== "auto") canvas.preload = "auto";
      if (!inView(el, 0)) return;
      const R = r.current;
      const W = window.innerWidth, H = window.innerHeight, phone = W < 720;
      const k = Math.min(W / 1440, H / 900);
      const p = pinProgress(el);
      const lightMode = theme() === "light";

      const pin = seg(p, IN.a, IN.b);
      const t = 10 * seg(p, FILM.a, FILM.b);
      const out = seg(p, OUT.a, OUT.b);
      const page = eo(seg(p, PAGE.a, PAGE.b));
      const push = seg(p, PUSH.a, PUSH.b);

      // --- in: the bottle grows; its oil becomes the film
      const grow = eio(seg(pin, 0.05, 0.85));
      const BW0 = phone ? 118 * Math.min(W / 390, H / 844) : 396 * k;
      const rm = reducedMotion();
      const BW = BW0 * lerp(1, rm ? 1.4 : phone ? 9 : 6.5, grow);
      const BH = BW / RATIO;
      const b = R.bottle!;
      const by = lerp(H * 0.5, H * 0.18, grow); // the point of the bottle kept on screen moves up into the oil
      b.style.cssText = `width:${BW}px;height:${BH}px;left:${W / 2 - BW / 2}px;top:${by - BH * lerp(0.5, 0.62, grow)}px;opacity:${(1 - seg(pin, 0.7, 1)).toFixed(3)};transform:translateY(${((1 - eo(seg(pin, 0, 0.2))) * 30).toFixed(1)}vh)`;
      const src = (lightMode ? TURN.light : TURN.dark)[houseBottle.f];
      const bi = R.bimg as HTMLImageElement;
      if (bi.getAttribute("src") !== src) bi.src = src;
      const dk = seg(pin, 0.25, 0.75);
      R.dark!.style.opacity = (p < OUT.a ? dk : 1).toFixed(3);
      R.inHead!.style.opacity = (seg(pin, 0.3, 0.5) * (1 - seg(pin, 0.8, 0.97))).toFixed(3);
      R.inHead!.style.translate = `0 ${((1 - eo(seg(pin, 0.35, 0.7))) * 24).toFixed(1)}px`;

      // --- the film
      const filmOp = seg(pin, 0.45, 0.9);
      scrubTo(canvas, t);
      canvas.style.opacity = (filmOp * (1 - seg(push, 0, 0.1))).toFixed(3);

      // --- out: the dust becomes the crown; light mode opens to porcelain from the crown
      const CW = phone ? Math.min(W * 0.78, 330) : Math.min(560 * k, W * 0.42);
      const CH = CW / CROWN_RATIO;
      const ccx = W / 2, ccy = phone ? H * 0.26 : H * 0.27;
      const cIn = eo(seg(out, 0, 0.6));
      const pz = eio(seg(push, 0.05, 0.85));
      const cScale = lerp(0.82, 1, cIn) * lerp(1, rm ? 1.3 : phone ? 22 : 16, pz);
      const cy = lerp(ccy, H * 0.5, eio(seg(push, 0, 0.35)));
      const crown = R.crown!;
      crown.style.cssText = `width:${CW}px;height:${CH}px;left:${ccx - CW / 2}px;top:${cy - CH / 2}px;opacity:${(cIn * (1 - seg(push, 0.8, 0.95))).toFixed(3)};filter:blur(${((1 - cIn) * 8 + pz * 3).toFixed(1)}px);transform:scale(${cScale.toFixed(4)});transform-origin:50% 58%`;
      const open = lightMode ? eio(seg(out, 0.45, 1)) : 0;
      const rad = Math.hypot(W, H) * open;
      R.porcelain!.style.clipPath = `circle(${rad.toFixed(0)}px at ${ccx}px ${ccy}px)`;
      R.porcelain!.style.opacity = (1 - seg(push, 0, 0.3)).toFixed(3);
      el.dataset.tone = open > 0.5 && push < 0.15 ? "light" : "dark";

      // --- the crown page, then the push
      const pg = page * (1 - seg(push, 0, 0.2));
      R.page!.style.opacity = pg.toFixed(3);
      R.page!.style.visibility = pg > 0.01 ? "visible" : "hidden";
      R.page!.style.translate = `0 ${((1 - page) * 30 - seg(push, 0, 0.2) * 40).toFixed(1)}px`;
      R.come!.style.opacity = (seg(push, 0.35, 0.55) * (1 - seg(push, 0.8, 0.95))).toFixed(3);
      R.come!.style.transform = `scale(${lerp(0.96, 1.04, seg(push, 0.35, 0.95)).toFixed(4)})`;
      R.black!.style.opacity = seg(push, 0.82, 1).toFixed(3);
    });
    return () => {
      off();
      unprep();
    };
  }, []);

  return (
    <section id="notes" ref={root} className="nc" data-tone="dark" aria-label="The notes, and the crown">
      <div className="nc-mark" data-chapter="notes" aria-hidden="true" />
      <div id="crown" className="nc-mark nc-mark-crown" data-chapter="crown" aria-hidden="true" />
      <div className="nc-stage">
        <div ref={set("dark")} className="nc-dark" aria-hidden="true" />
        <div ref={set("bottle")} className="nc-bottle" aria-hidden="true">
          <img ref={set("bimg") as never} alt="" />
        </div>
        <video ref={set("film") as never} className="nc-film" poster="/film/notes-poster.jpg" muted playsInline preload="metadata" role="img" aria-label="Eight ingredients drift past in the dark: oud, amber, musk, vanilla, rose, saffron, jasmine and sandalwood.">
          <source src="/film/notes.mp4" type="video/mp4" />
          <source src="/film/notes.webm" type="video/webm" />
        </video>
        <h2 ref={set("inHead")} className="nc-in">
          Inside every drop, <em>eight notes.</em>
        </h2>

        <div ref={set("porcelain")} className="nc-porcelain" aria-hidden="true" />
        <div ref={set("crown")} className="nc-crown" aria-hidden="true">
          <img src="/design/crown-3d.png" alt="" />
        </div>
        <div ref={set("page")} className="nc-page">
          <h2>
            It arrives before you,
            <br />
            <em>and stays after you leave.</em>
          </h2>
          <p className="nc-copy">Every Malik&apos;s bottle carries the crown above its name. Concentrated oil sits close to the skin and keeps its shape all day, so the room remembers you.</p>
          <dl className="nc-stats">
            <div><dt>The atelier</dt><dd>London</dd></div>
            <div><dt>Oils in the house</dt><dd>44</dd></div>
            <div><dt>Scent families</dt><dd>6</dd></div>
          </dl>
          <p className="nc-hint" aria-hidden="true">Keep scrolling · the camera goes through the crown</p>
        </div>
        <p ref={set("come") as never} className="nc-come" aria-hidden="true">Come inside.</p>
        <div ref={set("black")} className="nc-black" aria-hidden="true" />
        <svg className="v-grain" aria-hidden="true"><filter id="nc-g"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch" /></filter><rect width="100%" height="100%" filter="url(#nc-g)" /></svg>
      </div>
    </section>
  );
}

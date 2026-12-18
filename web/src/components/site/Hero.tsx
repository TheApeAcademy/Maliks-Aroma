"use client";

import { useEffect, useRef } from "react";
import { clamp, eio, eo, lerp, onFrame, pinProgress, reducedMotion, seg, inView } from "./engine";
import { FILL, TURN, RATIO, preload, houseBottle } from "./bottle";
import { FrameFilm, drawCover, fitCanvas } from "./frames";
import { theme } from "./theme";

/**
 * 00 Presence, and the top of 01 House. One pinned stage:
 *  film (scroll scrubs the 10 s gold flow) → the camera dives into the dark above the wood →
 *  gold pours into the bottle, the cap drops, light blooms, a fast double turn, it lands tilted →
 *  scrolling straightens it to centre as the page turns porcelain: the house page.
 * Timings follow the design's renderVals (V3BottleMoment).
 */
const FILM = { a: 0, b: 0.5 }; // film share of the scroll
const INTRO = { a: 0.5, b: 0.84 }; // the bottle moment (t 0 → 1)
const OUTRO = { a: 0.88, b: 1 }; // straighten into the house (s 0 → 1)

type Layout = {
  phone: boolean;
  W: number;
  H: number;
  cx: number;
  land: { w: number; top: number };
  end: { w: number; top: number };
};
function layout(W: number, H: number): Layout {
  if (W < 720) {
    const k = Math.min(W / 390, H / 844);
    return { phone: true, W, H, cx: W / 2, land: { w: 190 * k, top: 232 * k }, end: { w: 118 * k, top: 196 * k } };
  }
  const k = Math.min(W / 1440, H / 900);
  const oy = (H - 900 * k) / 2;
  return { phone: false, W, H, cx: W / 2, land: { w: 342 * k, top: oy + 92 * k }, end: { w: 396 * k, top: oy + 22 * k } };
}

export function Hero() {
  const root = useRef<HTMLElement>(null);
  const r = useRef<Record<string, HTMLElement | null>>({});
  const set = (k: string) => (el: HTMLElement | null) => {
    r.current[k] = el;
  };

  useEffect(() => {
    const film = new FrameFilm("/film/hero", 240);
    film.load([239, 0]);
    preload(FILL);
    preload(TURN.dark);
    preload(TURN.light);
    const canvas = r.current.film as unknown as HTMLCanvasElement;
    const reduce = reducedMotion();
    let lastFi = -1, lastZoom = -1, lastW = 0, lastH = 0;
    let drag: { x: number; f: number } | null = null;

    // Drag the bottle once it stands on the house page.
    const bottle = r.current.bottle!;
    const down = (e: PointerEvent) => {
      if (bottle.dataset.live !== "true") return;
      drag = { x: e.clientX, f: houseBottle.f };
      bottle.setPointerCapture(e.pointerId);
      bottle.dataset.drag = "true";
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      houseBottle.set(drag.f + Math.round((e.clientX - drag.x) / 16));
    };
    const up = () => {
      drag = null;
      bottle.dataset.drag = "false";
    };
    bottle.addEventListener("pointerdown", down);
    bottle.addEventListener("pointermove", move);
    bottle.addEventListener("pointerup", up);
    bottle.addEventListener("pointercancel", up);

    const off = onFrame(() => {
      const el = root.current;
      if (!el || !inView(el, 200)) return;
      const R = r.current;
      const p = pinProgress(el);
      const L = layout(window.innerWidth, window.innerHeight);
      const lightMode = theme() === "light";

      // Film time (0–10 s), the bottle moment t, the straighten s.
      const ft = reduce ? 10 : 10 * seg(p, FILM.a, FILM.b);
      const t = reduce ? (p > FILM.b ? 1 : 0) : seg(p, INTRO.a, INTRO.b);
      const s = reduce ? (p >= OUTRO.a ? 1 : 0) : eio(seg(p, OUTRO.a, OUTRO.b));
      const light = lightMode ? seg(s, 0.3, 0.7) : 0;

      // --- the film, with the dive
      const dive = eio(seg(t, 0, 0.12));
      const fi = reduce ? 239 : Math.min(239, Math.round((ft / 10) * 239));
      const zoom = 1 + 2.4 * dive;
      const { ctx, w, h } = fitCanvas(canvas);
      if (fi !== lastFi || zoom !== lastZoom || w !== lastW || h !== lastH) {
        const img = film.nearest(fi);
        if (img) {
          ctx.fillStyle = "#0a0907";
          ctx.fillRect(0, 0, w, h);
          drawCover(ctx, img, w, h, zoom, 0.5, L.phone ? 0.3 : 0.19);
          if (film.ready[fi]) lastFi = fi;
          lastZoom = zoom;
          lastW = w;
          lastH = h;
        }
      }
      canvas.style.filter = dive > 0 ? `brightness(${(1 - dive).toFixed(3)}) blur(${(10 * dive).toFixed(1)}px)` : "";
      canvas.style.opacity = ((1 - dive) * (1 - light)).toFixed(3);
      R.dark!.style.opacity = (1 - light).toFixed(3);
      R.grad!.style.opacity = (1 - light).toFixed(3);
      el.dataset.tone = light > 0.6 ? "light" : "dark";

      // --- the bottle
      const fillU = seg(t, 0.1, 0.46), capU = seg(t, 0.46, 0.555), spinU = reduce ? 0 : seg(t, 0.66, 0.82);
      const flash = reduce ? 0 : seg(t, 0.55, 0.565) * (1 - seg(t, 0.565, 0.7));
      const bloom = reduce ? 0 : Math.max(flash, 0.9 * seg(t, 0.555, 0.6) * (1 - 0.6 * seg(t, 0.62, 0.8)));
      const land = seg(t, 0.8, 0.88);
      const tiltI = -7 * eo(land) + 2.2 * Math.sin(Math.PI * land) * (1 - land);
      const BW = lerp(L.land.w, L.end.w, s), BH = BW / RATIO, top = lerp(L.land.top, L.end.top, s);
      const tilt = tiltI * (1 - s);
      const b = R.bottle!;
      b.style.width = BW + "px";
      b.style.height = BH + "px";
      b.style.left = L.cx - BW / 2 + "px";
      b.style.top = top + "px";
      b.style.opacity = eo(seg(t, 0.08, 0.18)).toFixed(3);
      b.style.transform = `translateY(${(-46 * (L.phone ? 0.6 : 1) * Math.sin(Math.PI * spinU)).toFixed(1)}px) rotate(${tilt.toFixed(2)}deg)`;
      const glow = 0.55 * bloom + (reduce ? 0 : 0.25 * seg(t, 0.6, 0.8) * (1 - seg(t, 0.85, 1)));
      b.style.filter = `blur(${(Math.sin(Math.PI * spinU) * 2.2).toFixed(2)}px) drop-shadow(0 0 ${(60 * glow).toFixed(0)}px rgba(255,200,120,${glow.toFixed(3)})) brightness(${(1 + 0.35 * bloom).toFixed(3)})`;
      const fillImg = R.fill as HTMLImageElement, darkImg = R.bdark as HTMLImageElement, lightImg = R.blight as HTMLImageElement;
      const live = s >= 0.999;
      b.dataset.live = live ? "true" : "false";
      if (t < 0.66) {
        const k = t < 0.46 ? Math.min(7, Math.floor(fillU * 8)) : 8 + Math.min(3, Math.round(3 * capU * capU));
        const src = FILL[reduce ? 11 : k];
        if (fillImg.getAttribute("src") !== src) fillImg.src = src;
        fillImg.style.top = -BH * 0.5 + "px";
        fillImg.style.height = BH * 1.5 + "px";
        fillImg.style.opacity = "1";
        darkImg.style.opacity = "0";
        lightImg.style.opacity = "0";
      } else {
        const di = t < 0.82 ? Math.round(eio(spinU) * 48) % 24 : live || s > 0 ? houseBottle.f : 0;
        const ds = TURN.dark[di], ls = TURN.light[di];
        if (darkImg.getAttribute("src") !== ds) darkImg.src = ds;
        if (lightImg.getAttribute("src") !== ls) lightImg.src = ls;
        fillImg.style.opacity = "0";
        darkImg.style.opacity = (1 - light).toFixed(3);
        lightImg.style.opacity = light.toFixed(3);
      }
      // House reflection and shelf line, only once it stands on the house page.
      const refl = R.refl as HTMLImageElement;
      const rs = light > 0.5 ? TURN.light[houseBottle.f] : TURN.dark[houseBottle.f];
      if (refl.getAttribute("src") !== rs) refl.src = rs;
      const shelfY = L.end.top + BH * 0.932;
      R.shelf!.style.top = shelfY + "px";
      R.shelf!.style.opacity = s.toFixed(3);
      R.reflWrap!.style.cssText = `left:${L.cx - BW / 2}px;top:${shelfY}px;width:${BW}px;height:${BH * 0.26}px;opacity:${(s * 0.9).toFixed(3)}`;
      refl.style.cssText = `top:${-BH * 0.068}px;height:${BH}px`;

      // Shadow, smoke, bloom and flare.
      const sh = R.shadow!;
      sh.style.cssText = `left:${L.cx - BW * 0.42}px;top:${top + BH * 0.955 - 23}px;width:${BW * 0.84}px;opacity:${Math.max(land, s).toFixed(3)};--sh:${light > 0.5 ? "rgba(60,45,30,.35)" : "rgba(0,0,0,.8)"}`;
      R.bloom!.style.opacity = (bloom * (1 - light)).toFixed(3);
      R.bloom!.style.top = top + BH * 0.5 + "px";
      R.flare!.style.cssText = `top:${top + BH * 0.08}px;opacity:${(flash * 1.2).toFixed(3)};transform:scaleX(${(0.2 + 1.2 * seg(t, 0.55, 0.6)).toFixed(3)})`;
      R.smoke!.style.cssText = `left:${L.cx - 90 - tilt * 3}px;top:${top - 150}px;opacity:${(reduce ? 0 : seg(t, 0.88, 1) * (1 - seg(s, 0, 0.2))).toFixed(3)}`;

      // --- the words
      const crafted = seg(ft, 0.8, 1.9), forW = seg(ft, 2.4, 3.4);
      R.crafted!.style.setProperty("--wipe", (crafted * 130 - 30).toFixed(1) + "%");
      R.for!.style.setProperty("--wipe", (forW * 130 - 30).toFixed(1) + "%");
      const pres = eo(seg(t, 0.86, 0.97));
      R.pres!.style.opacity = pres.toFixed(3);
      R.pres!.style.translate = `0 ${(24 * (1 - pres)).toFixed(1)}px`;
      R.h1!.style.opacity = (1 - seg(s, 0, 0.3)).toFixed(3);
      const sub = eo(seg(t, 0.88, 1)) * (1 - seg(s, 0, 0.25));
      R.sub!.style.opacity = sub.toFixed(3);
      R.cta!.style.opacity = sub.toFixed(3);
      R.cta!.style.visibility = sub > 0.05 ? "visible" : "hidden";
      const house = eo(seg(s, 0.55, 0.95));
      R.h2!.style.opacity = house.toFixed(3);
      R.h2!.style.translate = `0 ${(30 * (1 - house)).toFixed(1)}px`;

      // --- the timeline bar
      const sec = ft < 10 ? ft : 10 + 4 * t;
      R.time!.textContent = `00:${String(Math.floor(sec)).padStart(2, "0")} / 00:14`;
      R.track!.style.width = ((sec / 14) * 100).toFixed(1) + "%";
      R.bar!.style.opacity = (1 - seg(t, 0.86, 0.95)).toFixed(3);
    });
    return () => {
      off();
      bottle.removeEventListener("pointerdown", down);
      bottle.removeEventListener("pointermove", move);
      bottle.removeEventListener("pointerup", up);
      bottle.removeEventListener("pointercancel", up);
    };
  }, []);

  return (
    <section id="presence" ref={root} className="hx" data-tone="dark" data-chapter="presence" aria-label="Crafted for Presence">
      <div className="hx-stage">
        <div ref={set("dark")} className="hx-dark" aria-hidden="true" />
        <canvas ref={set("film") as never} className="hx-film" aria-hidden="true" />
        <div ref={set("grad")} className="hx-grad" aria-hidden="true" />
        <div ref={set("bloom")} className="hx-bloom" aria-hidden="true" />
        <div ref={set("flare")} className="hx-flare" aria-hidden="true" />

        <h1 ref={set("h1")} className="hx-h1" aria-label="Crafted for Presence.">
          <span ref={set("crafted")} className="hx-w hx-crafted">Crafted</span>{" "}
          <span ref={set("for")} className="hx-w hx-for"><em>for</em></span>{" "}
          <span ref={set("pres")} className="hx-w hx-pres">Presence.</span>
        </h1>
        <h2 ref={set("h2")} className="hx-h2" aria-label="Forty-four oils, one obsession.">
          <span className="hx-l1">Forty-four</span><span className="hx-gap" /><span className="hx-r1">oils,</span>
          <span className="hx-l2">one</span><span className="hx-gap" /><em className="hx-r2">obsession.</em>
        </h2>

        <div ref={set("shelf")} className="hx-shelf" aria-hidden="true" />
        <div ref={set("reflWrap")} className="hx-refl" aria-hidden="true">
          <img ref={set("refl") as never} alt="" />
        </div>
        <div ref={set("shadow")} className="hx-shadow" aria-hidden="true" />
        <div ref={set("bottle")} className="hx-bottle" role="img" aria-label="The Malik's Aroma bottle. Once it stands on the house page, drag it to turn it.">
          <img ref={set("fill") as never} alt="" draggable={false} className="hx-fill" />
          <img ref={set("bdark") as never} alt="" draggable={false} />
          <img ref={set("blight") as never} alt="" draggable={false} />
        </div>
        <div ref={set("smoke")} className="hx-smoke" aria-hidden="true">
          <span /><span />
        </div>

        <p ref={set("sub") as never} className="hx-sub">
          Concentrated 12ml oud oils from our London atelier.<span className="v-hide-s"> Long lasting, gift-ready, unmistakably yours.</span>
        </p>
        <div ref={set("cta")} className="hx-cta">
          <a href="#house" className="v-link">Shop the oils <span aria-hidden="true">→</span></a>
          <a href="/story?explore" className="v-link v-link-soft">Enter the 3D boutique <span aria-hidden="true">→</span></a>
        </div>

        <div ref={set("bar")} className="hx-bar" aria-hidden="true">
          <span ref={set("time")}>00:00 / 00:14</span>
          <span className="hx-track"><i ref={set("track") as never} /></span>
          <span>Scroll</span>
        </div>
        <p className="hx-tag" aria-hidden="true">London · Oud oils</p>
        <svg className="v-grain" aria-hidden="true"><filter id="hx-g"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch" /></filter><rect width="100%" height="100%" filter="url(#hx-g)" /></svg>
      </div>
    </section>
  );
}

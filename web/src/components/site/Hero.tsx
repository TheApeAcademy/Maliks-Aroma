"use client";

import { useEffect, useRef } from "react";
import { clamp, eio, eo, holdScroll, lerp, onFrame, scrollToY, yAt, pinProgress, reducedMotion, seg, inView } from "./engine";
import { FILL, TURN, RATIO, preload, houseBottle } from "./bottle";
import { film, filmTime } from "./film";
import { theme } from "./theme";

/**
 * 00 Presence, and the top of 01 House. One pinned stage:
 *  film (scroll scrubs the 10 s gold flow) → the camera dives into the dark above the wood →
 *  gold pours into the bottle, the cap drops, a fast double turn, it lands tilted →
 *  scrolling straightens it to centre as the page turns porcelain: the house page.
 * Timings follow the design's renderVals (V3BottleMoment).
 */
/** Where the gold stream sits in the film's last frame (px right of centre, and its width, at 1280 wide). */
const STREAM_X = 20;
const STREAM_W = 22;
const FILM = { a: 0, b: 0.04 }; // the film holds the page until it has played once, then scrolling starts the drip
const INTRO = { a: 0.04, b: 0.84 }; // the bottle moment (t 0 → 1)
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
    preload(FILL);
    preload(TURN.dark);
    preload(TURN.light);
    const canvas = r.current.film as unknown as HTMLVideoElement;
    const heroFilm = film(canvas);
    const reduce = reducedMotion();
    let drag: { x: number; f: number } | null = null;

    // The page holds on the film until the gold has flowed once (the first play), then the visitor can scroll.
    const html = document.documentElement;
    let played = reduce || window.scrollY > 10;
    const hold = (on: boolean) => {
      holdScroll(on);
      html.style.overflow = on ? "hidden" : "";
    };
    if (!played) hold(true);
    const started = performance.now();
    let lastT = 0;
    const release = (auto = false) => {
      if (played) return;
      played = true;
      const el = root.current;
      if (!auto || !el || reduce) {
        hold(false);
        return;
      }
      // The film has played through: the page carries itself on, the film rising away and its gold pouring into
      // the bottle as the film's last shot. Scrolling stays off until the bottle is filled and capped.
      scrollToY(yAt(el, INTRO.a + (INTRO.b - INTRO.a) * 0.56), {
        duration: 6.2,
        lock: true,
        onComplete: () => {
          hold(false);
          // The page moved by itself: bring the bar back so the menu and bag are in reach.
          const nav = document.querySelector<HTMLElement>(".v-nav");
          if (nav) nav.dataset.hidden = "false";
        },
      });
    };
    // A chapter link or the bag still works while the film holds.
    const onLink = (e: Event) => { if ((e.target as Element).closest?.("a, button")) release(); };
    document.addEventListener("click", onLink, true);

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
      if (!el) return;
      if (!inView(el, 0)) {
        heroFilm(false);
        if (!inView(el, 200)) return;
      }
      const R = r.current;
      const p = pinProgress(el);
      const L = layout(window.innerWidth, window.innerHeight);
      const lightMode = theme() === "light";

      // Film time (0–10 s), the bottle moment t, the straighten s.
      const now = filmTime(canvas);
      if (!played) {
        // Smooth scrolling may start after this section mounts: keep it held, and the page at the top.
        holdScroll(true);
        if (window.scrollY > 0) window.scrollTo(0, 0);
        const d = canvas.duration || 14;
        const wait = performance.now() - started;
        // Done when it reaches the end or wraps; never stuck if the film cannot play.
        if (now >= d - 0.06 || canvas.ended || (lastT > d * 0.6 && now < lastT)) release(true);
        else if (wait > 22000 || (wait > 5000 && now === 0)) release();
        lastT = now;
      }
      const ft = reduce || played ? 10 : now;
      const t = reduce ? (p > FILM.b ? 1 : 0) : seg(p, INTRO.a, INTRO.b);
      const s = reduce ? (p >= OUTRO.a ? 1 : 0) : eio(seg(p, OUTRO.a, OUTRO.b));
      const light = lightMode ? seg(s, 0.3, 0.7) : 0;

      // --- the film, with the dive
      // The film and the words go up with the page; the gold drips out of the wood into the bottle.
      const away = eio(seg(t, 0, 0.26));
      const dive = seg(t, 0.18, 0.34);
      const zoom = 1;
      const fy = L.phone ? "30%" : "19%";
      canvas.style.objectPosition = `50% ${fy}`;
      canvas.style.transformOrigin = `50% ${fy}`;
      const shift = away * L.H * 0.85;
      // The film ends on the gold falling into black; it is nudged so that stream runs down the middle of the screen.
      const vs = Math.max(L.W / 1280, L.H / 720);
      canvas.style.transform = `translate(${(-STREAM_X * vs).toFixed(1)}px, ${(-shift).toFixed(1)}px)`;
      canvas.style.filter = "";
      canvas.style.opacity = ((1 - dive) * (1 - light)).toFixed(3);
      // At the top the film loops; once the visitor scrolls on, it rests on its last frame, the gold on the wood,
      // which is where the drip comes from.
      const atTop = t <= 0.001 || reduce;
      heroFilm(inView(el, 0) && atTop && light < 0.98);
      if (!atTop && canvas.readyState >= 2) {
        const end = (canvas.duration || 10) - 0.15;
        if (Math.abs(canvas.currentTime - end) > 0.05 && !canvas.seeking) canvas.currentTime = end;
      }
      R.dark!.style.opacity = (1 - light).toFixed(3);
      R.grad!.style.opacity = (1 - light).toFixed(3);
      el.dataset.tone = light > 0.6 ? "light" : "dark";

      // --- the drip: a bead gathers on the gold where it meets the wood's edge, falls, and pours into the bottle
      // The gold leaves the film at its bottom edge and carries on, same width, into the bottle's mouth.
      const mouthY = L.land.top + (L.land.w / RATIO) * 0.2;
      const filmBottom = L.H - shift;
      const thin = seg(t, 0.4, 0.47);
      const sw = STREAM_W * vs * (1 - thin);
      const sTop = Math.max(-20, lerp(Math.min(filmBottom, mouthY), mouthY, thin));
      R.drop!.style.opacity = "0";
      R.pour!.style.cssText = `left:${(L.cx - sw / 2).toFixed(1)}px;top:${sTop.toFixed(1)}px;width:${sw.toFixed(1)}px;height:${Math.max(0, mouthY - sTop).toFixed(1)}px;opacity:${t > 0 && sw > 0.3 && !reduce ? 1 : 0}`;

      // --- the bottle
      const fillU = seg(t, 0.06, 0.46), capU = seg(t, 0.46, 0.555), spinU = reduce ? 0 : seg(t, 0.66, 0.82);
      const land = seg(t, 0.8, 0.88);
      const tiltI = -7 * eo(land) + 2.2 * Math.sin(Math.PI * land) * (1 - land);
      const BW = lerp(L.land.w, L.end.w, s), BH = BW / RATIO, top = lerp(L.land.top, L.end.top, s);
      const tilt = tiltI * (1 - s);
      const b = R.bottle!;
      b.style.width = BW + "px";
      b.style.height = BH + "px";
      b.style.left = L.cx - BW / 2 + "px";
      b.style.top = top + "px";
      b.style.opacity = eo(seg(t, 0.01, 0.09)).toFixed(3);
      b.style.transform = `translateY(${(-46 * (L.phone ? 0.6 : 1) * Math.sin(Math.PI * spinU)).toFixed(1)}px) rotate(${tilt.toFixed(2)}deg)`;
      const mb = Math.sin(Math.PI * spinU) * 2.2;
      b.style.filter = mb > 0.01 ? `blur(${mb.toFixed(2)}px)` : "";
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

      // Shadow and smoke.
      const sh = R.shadow!;
      sh.style.cssText = `left:${L.cx - BW * 0.42}px;top:${top + BH * 0.955 - 23}px;width:${BW * 0.84}px;opacity:${Math.max(land, s).toFixed(3)};--sh:${light > 0.5 ? "rgba(60,45,30,.35)" : "rgba(0,0,0,.8)"}`;
      R.smoke!.style.cssText = `left:${L.cx - 90 - tilt * 3}px;top:${top - 150}px;opacity:${(reduce ? 0 : seg(t, 0.88, 1) * (1 - seg(s, 0, 0.2))).toFixed(3)}`;

      // --- the words
      const crafted = seg(ft, 0.8, 1.9), forW = seg(ft, 2.4, 3.4);
      R.crafted!.style.setProperty("--wipe", (crafted * 130 - 30).toFixed(1) + "%");
      // "Crafted for" goes up with the film; "Presence." arrives later in its place.
      const up = `0 ${(-shift).toFixed(1)}px`;
      R.crafted!.style.translate = up;
      R.for!.style.translate = up;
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
      const dur = canvas.duration || 10.5;
      const sec = played ? dur : Math.min(now, dur);
      R.time!.textContent = `00:${String(Math.floor(sec)).padStart(2, "0")} / 00:${String(Math.round(dur)).padStart(2, "0")}`;
      R.track!.style.width = ((sec / dur) * 100).toFixed(1) + "%";
      R.bar!.style.opacity = (1 - seg(t, 0, 0.12)).toFixed(3);
    });
    return () => {
      off();
      document.removeEventListener("click", onLink, true);
      if (!played) hold(false);
      heroFilm.dispose();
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
        <video ref={set("film") as never} className="hx-film" poster="/film/hero-poster.jpg" autoPlay muted playsInline preload="auto" aria-hidden="true">
          <source src="/film/hero.mp4" type="video/mp4" />
          <source src="/film/hero.webm" type="video/webm" />
        </video>
        <div ref={set("grad")} className="hx-grad" aria-hidden="true" />

        <h1 ref={set("h1")} className="hx-h1" aria-label="Crafted for Presence.">
          <span ref={set("crafted")} className="hx-w hx-crafted">Crafted</span>{" "}
          <span ref={set("for")} className="hx-w hx-for"><em>for</em></span>{" "}
          <span ref={set("pres")} className="hx-w hx-pres">Presence.</span>
        </h1>
        <h2 ref={set("h2")} className="hx-h2" aria-label="Forty-four oils, one obsession.">
          <span className="hx-l1">Forty-four</span><span className="hx-gap" /><span className="hx-r1">oils,</span>
          <span className="hx-l2">one</span><span className="hx-gap" /><em className="hx-r2">obsession.</em>
        </h2>

        <i ref={set("pour")} className="hx-pour" aria-hidden="true" />
        <i ref={set("drop")} className="hx-drop" aria-hidden="true" />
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

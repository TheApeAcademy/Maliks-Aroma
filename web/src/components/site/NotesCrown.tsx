"use client";

import { useEffect, useRef, useState } from "react";
import { clamp, eio, eo, lerp, onFrame, pinProgress, reducedMotion, scrollToY, seg, inView, yAt } from "./engine";
import { TURN, RATIO, houseBottle } from "./bottle";
import { FrameFilm, drawCover, fitCanvas } from "./frames";
import { NOTES, at, bestTime } from "./notes";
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
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    // Any hand on the page stops the autoplay, so the button never sticks on Pause.
    const stop = () => {
      scrollToY(window.scrollY, { immediate: true });
      setPlaying(false);
    };
    const opts = { passive: true } as const;
    window.addEventListener("wheel", stop, opts);
    window.addEventListener("touchstart", stop, opts);
    return () => {
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
    };
  }, [playing]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const film = new FrameFilm("/film/notes", 240);
    const canvas = r.current.film as unknown as HTMLCanvasElement;
    let last = "";
    let act = -1;
    return onFrame(() => {
      const el = root.current;
      if (!el) return;
      if (!inView(el, window.innerHeight * 1.5)) return;
      film.load([0, 239]);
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
      const fi = Math.min(239, Math.round((t / 10) * 239));
      const filmOp = seg(pin, 0.45, 0.9);
      const { ctx, w, h } = fitCanvas(canvas);
      const key = `${fi}|${w}|${h}`;
      if (key !== last) {
        const img = film.nearest(fi);
        if (img) {
          ctx.fillStyle = "#050404";
          ctx.fillRect(0, 0, w, h);
          drawCover(ctx, img, w, h, 1, 0.5, 0.5);
          if (film.ready[fi]) last = key;
        }
      }
      canvas.style.opacity = (filmOp * (1 - seg(push, 0, 0.1))).toFixed(3);
      canvas.style.transform = `scale(${lerp(1.25, 1, eo(seg(pin, 0.45, 1))).toFixed(4)})`;
      R.grad!.style.opacity = filmOp.toFixed(3);

      // Labels: each word rides its ingredient (design maths in a 1440 frame, scaled).
      const S = Math.max(W / 1280, H / 720), ox = (W - 1280 * S) / 2, oy = (H - 720 * S) / 2;
      const ks = W / 1440;
      let best = -1, bestA = -1;
      const inFilm = p >= FILM.a - 0.005 && p <= FILM.b + 0.01;
      NOTES.forEach((n, i) => {
        const tag = R[`tag${i}`]!;
        const pos = inFilm ? at(n.track, t) : null;
        if (!pos) {
          tag.style.opacity = "0";
          return;
        }
        const sx = pos[0] * S + ox, sy = pos[1] * S + oy;
        const aIn = clamp((1330 * ks - sx) / (260 * ks)), aOut = clamp((sx - 40 * ks) / (300 * ks)), a = Math.min(aIn, aOut);
        // Which note leads is judged in the design's own 1440 frame, so a phone's narrow crop picks the same one.
        const dx = pos[0] * 1.25 - 80, aD = Math.min(clamp((1330 - dx) / 260), clamp((dx - 40) / 300));
        if (aD > bestA) {
          bestA = aD;
          best = i;
        }
        const top = sy - 112 * (S / 1.25);
        tag.style.opacity = a.toFixed(3);
        tag.style.setProperty("--x", sx.toFixed(1) + "px");
        tag.style.setProperty("--top", top.toFixed(1) + "px");
        tag.style.setProperty("--dy", (sy - 42 * (S / 1.25) - top).toFixed(1) + "px");
        tag.style.setProperty("--in", ((1 - aIn) * 24).toFixed(1) + "px");
        tag.style.setProperty("--ls", (-0.04 + (1 - aIn) * 0.12).toFixed(3) + "em");
      });
      if (best !== act) {
        act = best;
        if (best >= 0) setActive(best);
      }
      if (R.phoneTag) R.phoneTag.style.opacity = inFilm && best >= 0 ? clamp(bestA * 1.6).toFixed(3) : "0";
      const tc = `00:${t.toFixed(1).padStart(4, "0")} / 00:10.0`;
      R.tc!.textContent = tc;
      (R.scrub as HTMLInputElement).value = String(Math.round(t * 100));
      R.bar!.style.opacity = (seg(p, FILM.a - 0.01, FILM.a + 0.01) * (1 - seg(p, FILM.b, FILM.b + 0.02))).toFixed(3);
      R.bar!.style.visibility = p > FILM.a - 0.01 && p < FILM.b + 0.02 ? "visible" : "hidden";
      R.track!.style.width = (t * 10).toFixed(1) + "%";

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
  }, []);

  // Keep the leading note's pill in view on the phone rail (scrolls the rail only, never the page).
  useEffect(() => {
    const rail = r.current.rail;
    const btn = rail?.children[active] as HTMLElement | undefined;
    if (!rail || !btn || rail.scrollWidth <= rail.clientWidth) return;
    rail.scrollTo({ left: btn.offsetLeft - rail.clientWidth / 2 + btn.offsetWidth / 2, behavior: "smooth" });
  }, [active]);

  const go = (i: number) => {
    const el = root.current;
    if (!el) return;
    const tt = bestTime(NOTES[i].track);
    scrollToY(yAt(el, FILM.a + (tt / 10) * (FILM.b - FILM.a)), { duration: 1.2 });
  };
  const play = () => {
    const el = root.current;
    if (!el) return;
    if (playing) {
      scrollToY(window.scrollY, { immediate: true });
      setPlaying(false);
      return;
    }
    if (reducedMotion()) return;
    const end = yAt(el, FILM.b);
    let from = window.scrollY;
    if (from >= end - 4 || from < yAt(el, FILM.a)) from = yAt(el, FILM.a);
    scrollToY(from, { immediate: true });
    const secs = ((end - from) / (end - yAt(el, FILM.a))) * (10 / 0.55);
    setPlaying(true);
    requestAnimationFrame(() => scrollToY(end, { duration: secs, linear: true, onComplete: () => setPlaying(false) }));
  };
  const scrub = (v: number) => {
    const el = root.current;
    if (el) scrollToY(yAt(el, FILM.a + (v / 1000) * (FILM.b - FILM.a)), { immediate: true });
  };

  const n = NOTES[active];
  return (
    <section id="notes" ref={root} className="nc" data-tone="dark" aria-label="The notes, and the crown">
      <div className="nc-mark" data-chapter="notes" aria-hidden="true" />
      <div id="crown" className="nc-mark nc-mark-crown" data-chapter="crown" aria-hidden="true" />
      <div className="nc-stage">
        <div ref={set("dark")} className="nc-dark" aria-hidden="true" />
        <div ref={set("bottle")} className="nc-bottle" aria-hidden="true">
          <img ref={set("bimg") as never} alt="" />
        </div>
        <canvas ref={set("film") as never} className="nc-film" role="img" aria-label="Eight ingredients drift past in the dark: oud, amber, musk, vanilla, rose, saffron, jasmine and sandalwood." />
        <div ref={set("grad")} className="nc-grad" aria-hidden="true" />
        <h2 ref={set("inHead")} className="nc-in">
          Inside every drop, <em>eight notes.</em>
        </h2>

        <ol className="nc-tags" aria-label="The eight notes">
          {NOTES.map((note, i) => (
            <li key={note.name} ref={set(`tag${i}`)} className="nc-tag">
              <i className="nc-line" aria-hidden="true" />
              <i className="nc-dot" aria-hidden="true" />
              <div className="nc-label">
                <p className="nc-what">{String(i + 1).padStart(2, "0")} / 08 · {note.what}</p>
                <p className="nc-name">{note.name}</p>
                <p className="nc-count"><span>In {note.count} of our 44 oils</span> {note.oils.join(" · ")}</p>
              </div>
            </li>
          ))}
        </ol>
        <div ref={set("phoneTag")} className="nc-ptag" aria-hidden="true">
          <p className="nc-what">{String(active + 1).padStart(2, "0")} / 08 · {n.what}</p>
          <p className="nc-name">{n.name}</p>
          <p className="nc-count"><span>In {n.count} of our 44 oils</span> {n.oils.join(" · ")}</p>
        </div>

        <div ref={set("bar")} className="nc-bar">
          <span ref={set("tc")} className="nc-tc" aria-hidden="true">00:00.0 / 00:10.0</span>
          <div className="nc-railwrap">
            <div ref={set("rail")} className="nc-rail" role="group" aria-label="Jump to a note">
              {NOTES.map((note, i) => (
                <button key={note.name} type="button" aria-current={i === active ? "true" : undefined} onClick={() => go(i)}>
                  {String(i + 1).padStart(2, "0")} {note.name}
                </button>
              ))}
            </div>
            <input ref={set("scrub") as never} className="nc-scrub" type="range" min={0} max={1000} step={1} defaultValue={0} onInput={(e) => scrub(+(e.target as HTMLInputElement).value)} aria-label="Scrub the notes film" />
            <span className="nc-ptrack" aria-hidden="true"><i ref={set("track") as never} /></span>
          </div>
          <button type="button" className="nc-play" onClick={play}>{playing ? "Pause" : "Play"}</button>
        </div>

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

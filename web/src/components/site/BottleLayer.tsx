"use client";

import { useEffect, useRef } from "react";
import { onFrame, reducedMotion, scrollToY } from "./engine";
import { HERO_FACE, HERO_H, HERO_Y, TURN, houseBottle } from "./bottle";
import { HERO_PIN } from "./presence";

type Mode = "focus" | "overlay" | "dock" | "rest" | "hold";
/** face: the turntable angle it settles at; wander: zigzag over the whole run to this key; turn: journeys so far. */
type Key = { at: number; x: number; y: number; s: number; r: number; mode: Mode; face?: number; wander?: boolean; turn?: number };

const cl = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

/**
 * The one bottle, Malik's, rendered in Blender. A fixed layer above every section, mounted once. It is the
 * turntable from the first frame, and it travels between the states the sections
 * declare: focus, overlay, dock (in the nav, top left) and rest (on the footer). Springs give the wobble and
 * the settle on landing.
 */
export function BottleLayer() {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current!;
    const reduce = reducedMotion();
    const tImgs = Array.from(el.querySelectorAll<HTMLImageElement>("[data-t]"));
    // The first turntable frame comes with the page; the rest once it has loaded.
    const rest = () => tImgs.forEach((im) => im.dataset.src && !im.getAttribute("src") && (im.src = im.dataset.src));
    if (document.readyState === "complete") rest();
    else window.addEventListener("load", rest, { once: true });

    let litT: HTMLImageElement[] = [];
    const blendT = (f: number) => {
      litT.forEach((im) => { im.style.opacity = "0"; im.style.zIndex = "0"; });
      litT = [];
      if (f < 0) return;
      const n = tImgs.length, a = Math.floor(f), w = f - a;
      const A = tImgs[((a % n) + n) % n], B = tImgs[(((a + 1) % n) + n) % n];
      A.style.opacity = "1"; A.style.zIndex = "1";
      B.style.opacity = w.toFixed(3); B.style.zIndex = "2";
      litT = [A, B];
    };
    // Section anchors, measured from the page and refreshed now and then (images and the boutique change heights).
    let keys: Key[] = [];
    let measured = -1, dims = "";
    const measure = (W: number, H: number) => {
      const phone = W < 720, bw = phone ? 170 : 300, bh = bw / (506 / 1100);
      const sz = (h: number) => h / bh;
      const top = (id: string) => (document.getElementById(id)?.getBoundingClientRect().top ?? 0) + window.scrollY;
      const foot = document.querySelector<HTMLElement>("footer.ft");
      const maxY = document.documentElement.scrollHeight - H;
      const footY = Math.min(maxY, foot ? foot.getBoundingClientRect().top + window.scrollY : maxY);
      const dock: Omit<Key, "at"> = phone ? { x: 30, y: 32, s: sz(50), r: 0, mode: "dock" } : { x: 62, y: 40, s: sz(66), r: 0, mode: "dock" };
      const why = top("why");
      // The £30 page: it lands exactly where the offer's own bottle is drawn (that image stays hidden).
      const offTop = top("offer");
      const ob = document.querySelector<HTMLElement>(".of-bottle")?.getBoundingClientRect();
      const offer = ob && ob.height
        ? { x: ob.left + ob.width / 2, y: ob.top + window.scrollY + ob.height / 2 - offTop, s: sz(ob.height) }
        : { x: W * 0.63, y: H * 0.5, s: sz(H * 0.7) };
      const big: Omit<Key, "at"> = { x: W * (phone ? 0.7 : 0.74), y: H * (phone ? 0.42 : 0.53), s: sz(H * (phone ? 0.5 : 0.82)), r: 0, mode: "hold", face: 15 };
      keys = [
        // the middle of the three hero bottles, facing straight (HERO_FACE)
        { at: HERO_PIN * H, x: W / 2, y: H * HERO_Y, s: sz(H * (phone ? HERO_H.phone : HERO_H.desk)), r: 0, mode: "focus", face: HERO_FACE * 15 },
        { at: top("house") - H * 0.15, x: W * (phone ? 0.64 : 0.56), y: H * 0.46, s: sz(H * (phone ? 0.58 : 0.8)), r: -8, mode: "overlay" },
        { ...dock, at: why - H * 0.75 },
        { ...big, at: why + H * 0.05 },
        { ...big, at: why + H * 0.7 },
        // It lands on the £30 and stays: from here it belongs to that page and scrolls away with it.
        { ...offer, at: offTop, r: 0, mode: "hold", face: 15, wander: true },
      ];
      let turn = 0;
      keys.forEach((k, j) => {
        const pv = keys[j - 1];
        if (pv && (pv.x !== k.x || pv.y !== k.y || pv.s !== k.s || pv.mode !== k.mode)) turn++;
        k.turn = turn;
      });
      return { phone, bw, bh };
    };

    const sp = { x: 0, y: 0, s: 1, r: 0, vx: 0, vy: 0, vs: 0, vr: 0 };
    let last = 0, lastTop = window.scrollY, vel = 0, frame = 0, geo = { phone: false, bw: 300, bh: 652 };
    let mode: Mode | "" = "";

    const off = onFrame((now) => {
      const W = window.innerWidth, H = window.innerHeight;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const d = `${W}x${H}`;
      if (d !== dims || frame++ % 30 === 0 || measured < 0) {
        if (d !== dims) {
          el.style.width = (W < 720 ? 170 : 300) + "px";
          el.style.height = (W < 720 ? 170 : 300) / (506 / 1100) + "px";
        }
        geo = measure(W, H);
        dims = d;
        measured = 1;
      }
      const top = window.scrollY;
      vel = vel * 0.85 + ((top - lastTop) / Math.max(dt, 0.001)) * 0.15;
      lastTop = top;

      // --- the hero: the bottle is simply there, turning; the line comes up as you scroll
      const live = true;
      el.style.opacity = "1";

      // --- the target, from the section anchors
      let i = 0;
      while (i < keys.length - 1 && top >= keys[i + 1].at) i++;
      const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
      const span = Math.max(1, b.wander ? b.at - a.at : Math.min(b.at - a.at, H * 0.6));
      const raw = b === a ? 0 : cl((top - a.at) / span);
      const p = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
      const arc = Math.sin(Math.PI * p) * H * 0.08;
      // A wander zigzags across the page on its way (and dips smaller mid-flight); a plain journey arcs.
      const zig = b.wander && !reduce ? Math.sin(Math.PI * 3 * p) * W * (geo.phone ? 0.26 : 0.22) * Math.sin(Math.PI * p) : 0;
      const tx = a.x + (b.x - a.x) * p + zig, ts = (a.s + (b.s - a.s) * p) * (b.wander ? 1 - 0.35 * Math.sin(Math.PI * p) : 1);
      let ty = a.y + (b.y - a.y) * p - arc;
      let tr = a.r + (b.r - a.r) * p + (reduce ? 0 : Math.max(-9, Math.min(9, vel * 0.004))) + (b.wander && !reduce ? Math.cos(Math.PI * 3 * p) * 10 * Math.sin(Math.PI * p) : 0);
      const landed = i === keys.length - 1 && top >= a.at;
      if (landed) { ty -= top - a.at; tr = a.r; }
      const m: Mode = p > 0.5 ? b.mode : a.mode;
      const t = now / 1000;
      // Docked, it lives in the nav: when the bar slides away on the way down, the bottle goes with it.
      if (live && m === "dock" && document.querySelector<HTMLElement>(".v-nav")?.dataset.hidden === "true") ty -= 120;
      if (m === "dock" && (raw > 0.98 || raw < 0.02) && !reduce) tr += Math.sin(t * 1.3) * 1.2;
      if (reduce || !live || landed) Object.assign(sp, { x: tx, y: ty, s: ts, r: tr, vx: 0, vy: 0, vs: 0, vr: 0 });
      else {
        const spring = (k: "x" | "y" | "s" | "r", v: "vx" | "vy" | "vs" | "vr", target: number, stiff: number, damp: number) => {
          const acc = stiff * (target - sp[k]) - damp * sp[v];
          sp[v] += acc * dt;
          sp[k] += sp[v] * dt;
        };
        spring("x", "vx", tx, 170, 19);
        spring("y", "vy", ty, 170, 19);
        spring("s", "vs", ts, 210, 17);
        spring("r", "vr", tr, 120, 9);
      }

      // --- the turntable: a full turn per journey, a slow spin in focus, so it always lands facing front
      if (live) {
        const moving = a.turn !== b.turn;
        const travel = reduce ? 0 : ((a.turn ?? 0) + (moving ? p : 0)) * 360;
        // Spin slowly in focus; a held bottle settles still at its own angle (the £30 bottle's).
        const face = (a.face ?? 0) + ((b.face ?? 0) - (a.face ?? 0)) * p;
        const spinning = (mm: Mode) => mm === "overlay"; // in the hero it stands still with the other two
        const idle = reduce || !spinning(m) || (moving && (a.mode === "hold" || b.mode === "hold")) ? 0 : t * 18;
        const deg = travel + idle + face + houseBottle.f * 15;
        blendT((((deg / 15) % 24) + 24) % 24);
      }
      el.style.transform = `translate(${(sp.x - geo.bw / 2).toFixed(1)}px,${(sp.y - geo.bh / 2).toFixed(1)}px) scale(${sp.s.toFixed(4)}) rotate(${sp.r.toFixed(2)}deg)`;
      const dm = live && m === "dock" ? "dock" : live ? m : "hero";
      if (dm !== mode) {
        mode = dm as Mode;
        el.dataset.mode = dm;
      }
    });
    return () => {
      off();
      window.removeEventListener("load", rest);
    };
  }, []);

  return (
    <div className="pb-layer" aria-hidden="true">
      <div ref={box} className="pb" data-mode="hero" onClick={() => box.current?.dataset.mode === "dock" && scrollToY(0)}>
        {TURN.dark.map((src, i) => (
          <img key={src} data-t={i} src={i === 0 ? src : undefined} data-src={src} alt="" draggable={false} />
        ))}
      </div>
    </div>
  );
}

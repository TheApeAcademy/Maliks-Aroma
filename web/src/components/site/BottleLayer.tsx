"use client";

import { useEffect, useRef } from "react";
import { onFrame, reducedMotion, scrollToY } from "./engine";
import { FILL, TURN, houseBottle } from "./bottle";
import { HERO_PIN, heroProgress } from "./presence";

type Mode = "focus" | "overlay" | "dock" | "rest";
type Key = { at: number; x: number; y: number; s: number; r: number; mode: Mode };

const cl = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

/**
 * The one bottle. A fixed layer above every section, mounted once. In the hero it rises into place and is filled
 * and sealed (the fill frames); after that it is the turntable, and it travels between the states the sections
 * declare: focus, overlay, dock (in the nav, top left) and rest (on the footer). Springs give the wobble and
 * the settle on landing.
 */
export function BottleLayer() {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current!;
    const reduce = reducedMotion();
    const tImgs = Array.from(el.querySelectorAll<HTMLImageElement>("[data-t]"));
    const fImgs = Array.from(el.querySelectorAll<HTMLImageElement>("[data-f]"));
    // The first turntable frame comes with the page; the rest once it has loaded.
    const rest = () => tImgs.forEach((im) => im.dataset.src && !im.getAttribute("src") && (im.src = im.dataset.src));
    if (document.readyState === "complete") rest();
    else window.addEventListener("load", rest, { once: true });

    let litT: HTMLImageElement[] = [], litF: HTMLImageElement[] = [];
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
    const blendF = (f: number) => {
      litF.forEach((im) => { im.style.opacity = "0"; im.style.zIndex = "0"; });
      litF = [];
      if (f < 0) return;
      const n = fImgs.length, a = Math.min(n - 1, Math.floor(f)), b = Math.min(n - 1, a + 1), w = f - a;
      const A = fImgs[a], B = fImgs[b];
      A.style.opacity = "1"; A.style.zIndex = "3";
      if (B !== A) { B.style.opacity = w.toFixed(3); B.style.zIndex = "4"; litF = [A, B]; } else litF = [A];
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
      // Rest on the footer's boutique picture, clear of the footer copy.
      const inv = document.querySelector<HTMLElement>(".ft-invite");
      const restY = inv ? Math.max(H * 0.25, Math.min(H * 0.75, inv.getBoundingClientRect().top + window.scrollY + inv.offsetHeight / 2 - footY)) : H * 0.5;
      keys = [
        { at: HERO_PIN * H, x: phone ? 290 * (W / 390) : W / 2, y: phone ? H * 0.4366 : H * 0.47, s: sz(H * (phone ? 0.36 : 0.4)), r: 0, mode: "focus" },
        { at: top("house") - H * 0.15, x: W * (phone ? 0.64 : 0.56), y: H * 0.46, s: sz(H * (phone ? 0.58 : 0.8)), r: -8, mode: "overlay" },
        { ...dock, at: why - H * 0.75 },
        { at: why + H * 0.1, x: W * (phone ? 0.74 : 0.72), y: H * (phone ? 0.34 : 0.5), s: sz(H * (phone ? 0.34 : 0.56)), r: 0, mode: "focus" },
        { ...dock, at: footY - H * 0.6 },
        { at: footY, x: W * (phone ? 0.74 : 0.74), y: restY, s: sz(H * (phone ? 0.26 : 0.3)), r: 0, mode: "rest" },
      ];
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

      // --- the hero: rise, fill and seal, scrubbed by the same progress as the gold
      const hp = heroProgress(now);
      const live = hp >= 1;
      let rise = 0;
      if (!live) {
        el.style.clipPath = "inset(23.8% 0 0 0)";
        blendT(-1);
        if (hp < 0.45) { el.style.opacity = "0"; blendF(0); }
        else if (hp < 0.62) {
          const q = (hp - 0.45) / 0.17;
          rise = Math.pow(1 - q, 3) * H * 0.55;
          el.style.opacity = String(cl((q - 0.25) / 0.4));
          blendF(0);
        } else if (hp < 0.92) {
          const q = (hp - 0.62) / 0.3;
          el.style.opacity = "1";
          blendF(Math.min(8, (q / 0.85) * 8));
        } else {
          const q = (hp - 0.92) / 0.08;
          el.style.opacity = "1";
          el.style.clipPath = "none";
          blendF(8 + smooth(cl(q)) * 3);
        }
      } else {
        el.style.opacity = "1";
        el.style.clipPath = "none";
      }

      // --- the target, from the section anchors
      let i = 0;
      while (i < keys.length - 1 && top >= keys[i + 1].at) i++;
      const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
      const span = Math.max(1, Math.min(b.at - a.at, H * 0.6));
      const raw = b === a ? 0 : cl((top - a.at) / span);
      const p = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
      const arc = Math.sin(Math.PI * p) * H * 0.08;
      const tx = a.x + (b.x - a.x) * p, ts = a.s + (b.s - a.s) * p;
      let ty = a.y + (b.y - a.y) * p - arc;
      let tr = a.r + (b.r - a.r) * p + (reduce ? 0 : Math.max(-9, Math.min(9, vel * 0.004)));
      const m: Mode = p > 0.5 ? b.mode : a.mode;
      const t = now / 1000;
      // Docked, it lives in the nav: when the bar slides away on the way down, the bottle goes with it.
      if (live && m === "dock" && document.querySelector<HTMLElement>(".v-nav")?.dataset.hidden === "true") ty -= 120;
      if (m === "dock" && (raw > 0.98 || raw < 0.02) && !reduce) tr += Math.sin(t * 1.3) * 1.2;
      if (reduce || !live) Object.assign(sp, { x: tx, y: ty, s: ts, r: tr, vx: 0, vy: 0, vs: 0, vr: 0 });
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
        const travel = reduce ? 0 : (i + p) * 360;
        const idle = reduce ? 0 : m === "focus" || m === "overlay" ? t * 18 : m === "rest" ? t * 10 : 0;
        const deg = travel + idle + houseBottle.f * 15;
        blendF(-1);
        blendT((((deg / 15) % 24) + 24) % 24);
      }
      el.style.transform = `translate(${(sp.x - geo.bw / 2).toFixed(1)}px,${(sp.y - geo.bh / 2 + rise).toFixed(1)}px) scale(${sp.s.toFixed(4)}) rotate(${sp.r.toFixed(2)}deg)`;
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
        {FILL.map((src, i) => (
          <img key={src} data-f={i} src={src} alt="" draggable={false} className="pb-fill" />
        ))}
      </div>
    </div>
  );
}

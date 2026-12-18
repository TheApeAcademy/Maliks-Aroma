"use client";

import { useEffect, useRef } from "react";
import { eio, eo, lerp, onFrame, pinProgress, seg, inView } from "./engine";

/**
 * 02 The crown comes down, one pinned stage. The nav's crown mark leaves the nav (the wordmark stays), travels down
 * on a curve and grows to the centre; the crown page; then the camera pushes through the crown, into the boutique.
 * Scrolling back sends it home. The bottle waits in the dock throughout.
 */
const DESC = { a: 0.04, b: 0.34 };
const PAGE = { a: 0.34, b: 0.46 };
const PUSH = { a: 0.62, b: 1 };
/** Share of the screen width the crown fills where the page hands over to the boutique (the 3D side uses the same). */
export const CROWN_FILL = 0.97;
const CROWN_RATIO = 2096 / 1350; // the wall crown, rendered straight-on (its width is the image width)
const MARK_RATIO = 188 / 171; // the nav's crown mark

export function NotesCrown() {
  const root = useRef<HTMLElement>(null);
  const r = useRef<Record<string, HTMLElement | null>>({});
  const set = (k: string) => (el: HTMLElement | null) => {
    r.current[k] = el;
  };

  useEffect(() => {
    let away = false;
    const navMark = () => document.querySelector<HTMLElement>(".v-crown img");
    const off = onFrame(() => {
      const el = root.current;
      if (!el) return;
      if (!inView(el, 0)) {
        if (away) {
          const m = navMark();
          if (m) m.style.opacity = "";
          away = false;
        }
        return;
      }
      const R = r.current;
      const W = window.innerWidth, H = window.innerHeight, phone = W < 720;
      const p = pinProgress(el);
      const f = eio(seg(p, DESC.a, DESC.b));
      const page = eo(seg(p, PAGE.a, PAGE.b));
      const push = seg(p, PUSH.a, PUSH.b);

      // --- the crown leaves the nav and comes down on a curve
      const m = navMark();
      const mr = m?.getBoundingClientRect();
      const x0 = mr && mr.width ? mr.left + mr.width / 2 : W / 2;
      const y0 = mr && mr.width ? mr.top + mr.height / 2 : 40;
      const w0 = mr && mr.width ? mr.width : phone ? 38 : 52;
      const CW = phone ? W * 0.6 : W * 0.35;
      const ccx = W / 2, ccy = phone ? H * 0.3 : H * 0.3;
      if (m) m.style.opacity = f > 0.001 ? "0" : "";
      away = f > 0.001;
      const ratio = lerp(MARK_RATIO, CROWN_RATIO, seg(f, 0.4, 1));
      const w = lerp(w0, CW, f);
      const x = lerp(x0, ccx, f) + Math.sin(Math.PI * f) * W * (phone ? 0.12 : 0.08);
      const y = lerp(y0, ccy, eo(f));
      // the push ends with the crown at exactly the size the boutique opens on (CROWN_FILL of the width)
      const pz = eio(seg(push, 0.05, 0.85));
      const scale = lerp(1, (CROWN_FILL * W) / CW, pz);
      const cy = lerp(y, H * 0.5, eio(seg(push, 0, 0.35)));
      const crown = R.crown!;
      const h = w / ratio;
      crown.style.cssText = `width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;left:${(x - w / 2).toFixed(1)}px;top:${(cy - h / 2).toFixed(1)}px;opacity:${f > 0.001 ? 1 : 0};transform:scale(${scale.toFixed(4)});transform-origin:50% 50%`;
      const wall = seg(f, 0.45, 0.95);
      R.mark!.style.opacity = String(1 - wall);
      R.wall!.style.opacity = String(wall);

      // --- the crown page, then the push
      const pg = page * (1 - seg(push, 0, 0.2));
      R.page!.style.opacity = pg.toFixed(3);
      R.page!.style.visibility = pg > 0.01 ? "visible" : "hidden";
      R.page!.style.translate = `0 ${((1 - page) * 30 - seg(push, 0, 0.2) * 40).toFixed(1)}px`;
    });
    return () => {
      off();
      const m = navMark();
      if (m) m.style.opacity = "";
    };
  }, []);

  return (
    <section id="notes" ref={root} className="nc" data-tone="dark" data-ground="black" aria-label="The crown">
      <div className="nc-mark" data-chapter="notes" aria-hidden="true" />
      <div id="crown" className="nc-mark nc-mark-crown" aria-hidden="true" />
      <div className="nc-stage">
        <div ref={set("crown")} className="nc-crown" aria-hidden="true">
          <img ref={set("mark") as never} src="/brand/mark-alpha.png" alt="" />
          <img ref={set("wall") as never} src="/design/crown-wall.webp" alt="" />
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
        <svg className="v-grain" aria-hidden="true"><filter id="nc-g"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch" /></filter><rect width="100%" height="100%" filter="url(#nc-g)" /></svg>
      </div>
    </section>
  );
}

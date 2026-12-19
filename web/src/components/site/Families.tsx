"use client";

import { useEffect, useRef, useState } from "react";
import { PRODUCTS, type Family } from "@/components/landing/catalogue";
import { bag } from "./bag";
import { FRONT } from "./bottle";

/** The six families. Switching family changes the whole world: colour, the ingredient behind, the bottle's render. */
export const FAMILIES: { name: Family; line: string; bg: string; ink: string; muted: string; world: string | null; light: boolean }[] = [
  { name: "Signature Oud", line: "The heart of the house. Deep, resinous oud with saffron, rose and amber.", bg: "#0c0907", ink: "#f4f1ea", muted: "rgba(244,241,234,.66)", world: null, light: false },
  { name: "Sweet & Warm", line: "Vanilla, caramel and amber. Soft heat that lingers on the collar.", bg: "#170d05", ink: "#f6eee2", muted: "rgba(246,238,226,.68)", world: "/design/notes/24.webp", light: false },
  { name: "Dark & Bold", line: "Smoke, leather, tobacco and black fruit. Made for the evening.", bg: "#050404", ink: "#f1ece6", muted: "rgba(241,236,230,.64)", world: "/design/notes/53.webp", light: false },
  { name: "Floral & Elegant", line: "Rose, jasmine and lily over warm woods. Graceful, never quiet.", bg: "#12070a", ink: "#f6ece9", muted: "rgba(246,236,233,.68)", world: "/design/notes/32.webp", light: false },
  { name: "Fresh & Bright", line: "Citrus, fruit and clean woods. Easy light for the daytime.", bg: "#eef0e6", ink: "#141712", muted: "rgba(20,23,18,.66)", world: null, light: true },
  { name: "Soft & Clean", line: "White musk, iris and powder. Close to the skin and quietly clean.", bg: "#f3efea", ink: "#151312", muted: "rgba(21,19,18,.64)", world: null, light: true },
];
export const oilsOf = (f: Family) => PRODUCTS.filter((p) => p.family === f);

export function Families() {
  const [f, setF] = useState(0);
  const [o, setO] = useState(0);
  // Every family sits on the same fixed black ground; only the copy and the bottle change.
  const fam = { ...FAMILIES[f], bg: "#000000", ink: "#f4f1ea", muted: "rgba(244,241,234,.66)", light: false };
  const oils = oilsOf(fam.name);
  const sel = oils[Math.min(o, oils.length - 1)];
  const tabsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = tabsRef.current, b = t?.children[f] as HTMLElement | undefined;
    if (t && b && t.scrollWidth > t.clientWidth) t.scrollTo({ left: b.offsetLeft - 20, behavior: "smooth" });
  }, [f]);

  return (
    <section id="families" className="fm" data-chapter="families" data-tone="dark" data-ground="black" style={{ background: fam.bg, color: fam.ink, ["--fm-muted" as string]: fam.muted, ["--fm-hair" as string]: fam.light ? "rgba(20,20,18,.16)" : "rgba(244,241,234,.18)" }} aria-labelledby="fm-title">
      {FAMILIES.filter((x) => x.world).map((x) => (
        <img key={x.name} src={x.world!} alt="" aria-hidden="true" className="fm-world" style={{ opacity: x === fam ? 0.92 : 0 }} loading="lazy" />
      ))}
      <div className="fm-wash" data-light={fam.light ? "true" : "false"} aria-hidden="true" />
      <p className="fm-kicker v-mono">06 · The six families</p>
      <h2 id="fm-title" className="v-sr">The six families</h2>
      <div ref={tabsRef} className="fm-tabs" role="group" aria-label="Scent families">
        {FAMILIES.map((x, i) => (
          <button key={x.name} type="button" aria-pressed={i === f} onClick={() => { setF(i); setO(0); }}>
            {x.name}
            <sup>{oilsOf(x.name).length}</sup>
          </button>
        ))}
      </div>

      <div className="fm-left">
        <p className="v-mono fm-count">{String(oils.length).padStart(2, "0")} oils · {String(f + 1).padStart(2, "0")} / 06</p>
        <h3 className="fm-name" aria-live="polite">{fam.name}</h3>
        <p className="fm-line">{fam.line}</p>
        <ul className="fm-list" data-dense={oils.length > 9 ? "true" : "false"}>
          {oils.map((x, i) => (
            <li key={x.id}>
              <button type="button" aria-pressed={i === o} onClick={() => setO(i)}>
                <span className="fm-oil">{x.name}</span>
                <span className="fm-prof">{x.profile}</span>
                <span className="v-mono fm-price">£30</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="fm-bottle" role="img" aria-label={`${sel.name}, a ${fam.name} oil`}>
        <i className="fm-shadow" aria-hidden="true" />
        <img src={FRONT} alt="" />
      </div>

      {/* the oil's card, as it was on the stand: the bottle never changes, only this does */}
      <div className="fm-sel" aria-live="polite" key={sel.id}>
        <p className="fm-index v-mono">
          <span>No. {String(o + 1).padStart(2, "0")}</span>
          <span className="fm-dot" aria-hidden="true" />
          <span>{fam.name}</span>
        </p>
        <p className="fm-selname">{sel.name}</p>
        <p className="fm-desc">{sel.description}</p>
        <p className="fm-label v-mono">The notes</p>
        <ol className="fm-notes">
          {sel.profile.split(",").map((n, i) => (
            <li key={n}><span>{String(i + 1).padStart(2, "0")}</span>{n.trim().replace(/^./, (c) => c.toUpperCase())}</li>
          ))}
        </ol>
        <div className="fm-buy">
          <p className="fm-cost">£30</p>
          <p className="fm-terms v-mono">12ml perfume oil<br />Free UK delivery</p>
        </div>
        <button type="button" className="fm-add" onClick={() => bag.add(sel.id)}>Add to bag</button>
        <div className="fm-step">
          <button type="button" onClick={() => setO((o - 1 + oils.length) % oils.length)} aria-label="Previous oil">←</button>
          <span className="v-mono">{String(o + 1).padStart(2, "0")} / {String(oils.length).padStart(2, "0")}</span>
          <button type="button" onClick={() => setO((o + 1) % oils.length)} aria-label="Next oil">→</button>
        </div>
      </div>
      <svg className="v-grain" style={{ opacity: 0.1 }} aria-hidden="true"><filter id="fm-g"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch" /></filter><rect width="100%" height="100%" filter="url(#fm-g)" /></svg>
    </section>
  );
}

"use client";

import { useEffect, useState } from "react";
import { FEATURED } from "@/components/landing/catalogue";
import { bag } from "./bag";
import { houseBottle } from "./bottle";
import { atStand } from "./standLink";
import { useTheme } from "./theme";

export const SIGNATURES = FEATURED;

/** 01 House of oud: the bottle (drawn by the hero stage above) turns here; then the spec row and the eight signatures. */
export function House() {
  const [f, setF] = useState(houseBottle.f);
  const [sel, setSel] = useState(0);
  const mode = useTheme();
  useEffect(() => {
    const s = (v: number) => setF(v);
    houseBottle.subs.add(s);
    return () => {
      houseBottle.subs.delete(s);
    };
  }, []);
  const ang = (f * 15) % 360;
  const cur = SIGNATURES[Math.max(0, sel)];

  return (
    <section id="house" className="hs" data-tone={mode} data-chapter="house" aria-labelledby="hs-title">
      <h2 id="hs-title" className="v-sr">The house of oud</h2>
      <div className="hs-turn v-mono">
        <button type="button" onClick={() => houseBottle.set(f - 1)} aria-label="Turn the bottle left">←</button>
        <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true" className="v-hide-s">
          <circle cx="22" cy="22" r="20" fill="none" stroke="var(--hair)" />
          <circle cx="22" cy="22" r="20" fill="none" stroke="currentColor" strokeWidth="1.2" transform="rotate(-90 22 22)" strokeDasharray={`${((ang / 360) * 125.7).toFixed(1)} 200`} />
          <line x1="22" y1="22" x2="22" y2="5" stroke="currentColor" strokeWidth="1.2" style={{ transformOrigin: "22px 22px", transform: `rotate(${ang}deg)` }} />
        </svg>
        <span className="hs-ang" aria-live="polite">
          <span className="v-hide-s"><b>{String(ang).padStart(3, "0")}°</b> · Drag to turn the bottle</span>
          <span className="v-show-s">Swipe to turn the bottle</span>
        </span>
        <button type="button" onClick={() => houseBottle.set(f + 1)} aria-label="Turn the bottle right">→</button>
      </div>

      <div className="hs-intro">
        <p>Concentrated perfume oils, blended in London to be felt in a room before they are noticed on the skin.</p>
        <p className="v-mono hs-cur">
          <b>No. {String(Math.max(0, sel) + 1).padStart(2, "0")} · {cur.name}</b>
          <br />
          {cur.family} · 12ml · £30
        </p>
      </div>

      <dl className="hs-spec">
        <div><dt>Concentration</dt><dd>Pure oil</dd></div>
        <div><dt>Volume</dt><dd>12ml</dd></div>
        <div><dt>On skin</dt><dd>8–12h</dd></div>
        <div><dt>Atelier</dt><dd>London</dd></div>
      </dl>

      <div className="hs-head">
        <h3>The eight signatures</h3>
        <a href="#families" className="v-link">All 44 oils <span aria-hidden="true">→</span></a>
      </div>
      <ul className="hs-list">
        {SIGNATURES.map((o, i) => {
          const on = i === sel;
          return (
            <li key={o.id} className="hs-row" data-on={on ? "true" : "false"}>
              <button type="button" className="hs-btn" aria-expanded={on} aria-controls={`hs-d-${o.id}`} onClick={() => setSel(on ? -1 : i)}>
                <span className="v-mono hs-no">{String(i + 1).padStart(2, "0")}</span>
                <span className="hs-name">{o.name}</span>
                <span className="hs-fam">{o.family}</span>
                <span className="hs-prof">{o.profile}</span>
                <span className="v-mono hs-price">£30 / 12ml</span>
                <span className="hs-fam-s">{o.family} · £30</span>
              </button>
              <div id={`hs-d-${o.id}`} className="hs-more" hidden={!on}>
                <p className="hs-prof-s">{o.profile}</p>
                <p className="hs-desc">{o.description}</p>
                <div className="hs-act">
                  <button type="button" className="v-btn" onClick={() => bag.add(o.id)}>Add to bag · £30</button>
                  <a href="#stand" className="v-link v-link-plain" onClick={() => atStand(o.id)}>See it at the stand <span aria-hidden="true">→</span></a>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

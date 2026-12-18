"use client";

import { useEffect, useRef, useState } from "react";
import { bag, useBag } from "./bag";
import { onFrame } from "./engine";

export const CHAPTERS = [
  { id: "presence", n: "00", label: "Presence" },
  { id: "house", n: "01", label: "House" },
  { id: "notes", n: "02", label: "The crown" },
  { id: "boutique", n: "03", label: "Boutique" },
  { id: "stand", n: "04", label: "Stand" },
];

/** Slim nav: hides on the way down, returns on the way up, and takes its colour from the section under it. */
export function Nav() {
  const ref = useRef<HTMLElement>(null);
  const { count } = useBag();
  const [menu, setMenu] = useState(false);
  const [chapter, setChapter] = useState("");

  // Something went in the bag: bring the bar back so its count shows.
  const seen = useRef(count);
  useEffect(() => {
    if (count > seen.current && ref.current) ref.current.dataset.hidden = "false";
    seen.current = count;
  }, [count]);

  useEffect(() => {
    let lastY = window.scrollY;
    let ch = "";
    return onFrame(() => {
      const el = ref.current;
      if (!el) return;
      const y = window.scrollY;
      const dy = y - lastY;
      if (Math.abs(dy) > 4) {
        const h = dy > 0 && y > 80;
        if (h !== (el.dataset.hidden === "true")) {
          el.dataset.hidden = h ? "true" : "false";
        }
        lastY = y;
      }
      // Chapter from what sits in the middle of the screen.
      let c = "";
      document.querySelectorAll<HTMLElement>("[data-chapter]").forEach((s) => {
        const r = s.getBoundingClientRect();
        if (r.top <= window.innerHeight * 0.5 && r.bottom > window.innerHeight * 0.5) c = s.dataset.chapter || "";
      });
      if (c !== ch) {
        ch = c;
        setChapter(c);
      }
    });
  }, []);

  // Tone from the ground under the bar: every section declares data-ground, black or white.
  useEffect(() => {
    let io: IntersectionObserver | null = null;
    const watch = () => {
      io?.disconnect();
      const H = window.innerHeight;
      io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting && ref.current) ref.current.dataset.tone = (e.target as HTMLElement).dataset.ground === "white" ? "light" : "dark";
          }
        },
        { rootMargin: `-40px 0px -${Math.max(0, H - 41)}px 0px` },
      );
      document.querySelectorAll("[data-ground]").forEach((g) => io!.observe(g));
    };
    watch();
    window.addEventListener("resize", watch);
    return () => {
      io?.disconnect();
      window.removeEventListener("resize", watch);
    };
  }, []);

  useEffect(() => {
    if (!menu) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [menu]);

  return (
    <header ref={ref} className="v-nav" data-tone="dark" data-hidden="false" data-chapter-on={chapter && chapter !== "presence" ? "true" : "false"}>
      <a href="#presence" className="v-brand" aria-label="Malik's Aroma, back to the top">
        <span className="v-dock" aria-hidden="true" />
        <span className="v-word">MALIK&apos;S AROMA</span>
      </a>
      <a href="#presence" className="v-crown" aria-label="Malik's Aroma">
        <img src="/brand/mark-alpha.png" alt="Malik's Aroma crown" width={52} height={47} />
      </a>
      <button type="button" className="v-menu" aria-expanded={menu} aria-controls="v-menu" aria-label={menu ? "Close menu" : "Open menu"} onClick={() => setMenu((m) => !m)}>
        {count > 0 && <b className="v-dot" aria-hidden="true">{count}</b>}
        <i /><i />
      </button>
      <div id="v-menu" className="v-sheet" data-open={menu ? "true" : "false"} hidden={!menu}>
        <nav aria-label="Main" className="v-sheet-links">
          {[...CHAPTERS, { id: "families", n: "05", label: "Families" }, { id: "find", n: "06", label: "Find your scent" }, { id: "offer", n: "07", label: "The offer" }].map((c) => (
            <a key={c.id} href={`#${c.id}`} aria-current={chapter === c.id ? "true" : undefined} onClick={() => setMenu(false)}>
              <span>{c.n}</span>
              {c.label}
            </a>
          ))}
          <a href="/story?explore"><span>3D</span>Walk the 3D boutique</a>
        </nav>
        <div className="v-sheet-foot">
          <button type="button" className="v-bagbtn" onClick={() => { setMenu(false); bag.setOpen(true); }} aria-haspopup="dialog">
            Bag ({count})
          </button>
        </div>
      </div>
    </header>
  );
}

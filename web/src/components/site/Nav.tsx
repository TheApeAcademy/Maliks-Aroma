"use client";

import { useEffect, useRef, useState } from "react";
import { bag, useBag } from "./bag";
import { onFrame } from "./engine";
import { setTheme, useTheme } from "./theme";

export const CHAPTERS = [
  { id: "presence", n: "00", label: "Presence" },
  { id: "house", n: "01", label: "House" },
  { id: "notes", n: "02", label: "Notes" },
  { id: "crown", n: "03", label: "Crown" },
  { id: "boutique", n: "04", label: "Boutique" },
  { id: "stand", n: "05", label: "Stand" },
];

function ToggleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
      <circle cx="9" cy="9" r="7.5" fill="none" stroke="currentColor" strokeWidth="1" />
      <path d="M9 1.5a7.5 7.5 0 0 1 0 15z" fill="currentColor" />
    </svg>
  );
}

/** Slim nav: hides on the way down, returns on the way up, and takes its colour from the section under it. */
export function Nav() {
  const ref = useRef<HTMLElement>(null);
  const { count } = useBag();
  const mode = useTheme();
  const [menu, setMenu] = useState(false);
  const [chapter, setChapter] = useState("");

  useEffect(() => {
    let lastY = window.scrollY;
    let hidden = false;
    let tone = "";
    let ch = "";
    return onFrame(() => {
      const el = ref.current;
      if (!el) return;
      const y = window.scrollY;
      const dy = y - lastY;
      if (Math.abs(dy) > 4) {
        const h = dy > 0 && y > 80;
        if (h !== hidden) {
          hidden = h;
          el.dataset.hidden = h ? "true" : "false";
        }
        lastY = y;
      }
      // Tone and chapter from what sits under the bar.
      let t = "dark";
      let c = "";
      document.querySelectorAll<HTMLElement>("[data-tone]").forEach((s) => {
        const r = s.getBoundingClientRect();
        if (r.top <= 30 && r.bottom > 30) t = s.dataset.tone || t;
      });
      document.querySelectorAll<HTMLElement>("[data-chapter]").forEach((s) => {
        const r = s.getBoundingClientRect();
        if (r.top <= window.innerHeight * 0.5 && r.bottom > window.innerHeight * 0.5) c = s.dataset.chapter || "";
      });
      if (t !== tone) {
        tone = t;
        el.dataset.tone = t;
      }
      if (c !== ch) {
        ch = c;
        setChapter(c);
      }
    });
  }, []);

  useEffect(() => {
    if (!menu) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [menu]);

  const next = mode === "dark" ? "light" : "dark";
  return (
    <header ref={ref} className="v-nav" data-tone="dark" data-hidden="false" data-chapter-on={chapter && chapter !== "presence" ? "true" : "false"}>
      <a href="#presence" className="v-brand" aria-label="Malik's Aroma, back to the top">
        <img src="/brand/mark-alpha.png" alt="" width={30} height={27} />
        <span>MALIK&apos;S AROMA</span>
      </a>
      <nav aria-label="Chapters" className="v-chapters">
        {CHAPTERS.map((c) => (
          <a key={c.id} href={`#${c.id}`} aria-current={chapter === c.id ? "true" : undefined}>
            {c.n} {c.label}
          </a>
        ))}
      </nav>
      <nav aria-label="Main" className="v-links">
        <a href="#house" className="v-hide-s">Oils</a>
        <a href="#stand" className="v-hide-s">The stand</a>
        <a href="/story?explore" className="v-hide-s">3D boutique</a>
        <button type="button" className="v-bagbtn" onClick={() => bag.setOpen(true)} aria-haspopup="dialog">
          Bag ({count})
        </button>
        <button type="button" className="v-toggle" onClick={() => setTheme(next)} aria-label={`Switch to ${next} mode`}>
          <ToggleIcon />
        </button>
        <button type="button" className="v-menu" aria-expanded={menu} aria-controls="v-menu" aria-label={menu ? "Close menu" : "Open menu"} onClick={() => setMenu((m) => !m)}>
          <i /><i />
        </button>
      </nav>
      <div id="v-menu" className="v-sheet" data-open={menu ? "true" : "false"} hidden={!menu}>
        {CHAPTERS.map((c) => (
          <a key={c.id} href={`#${c.id}`} onClick={() => setMenu(false)}>
            <span>{c.n}</span>
            {c.label}
          </a>
        ))}
        <a href="#families" onClick={() => setMenu(false)}><span>06</span>Families</a>
        <a href="#find" onClick={() => setMenu(false)}><span>07</span>Find your scent</a>
        <a href="/story?explore"><span>3D</span>The 3D boutique</a>
      </div>
    </header>
  );
}

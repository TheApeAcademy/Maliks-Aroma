"use client";

import { useProgress } from "@react-three/drei";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { brand } from "@/brand";
import { sound } from "./sound";
import { portalLabels } from "./StoryPortal";
import { storyNav, storyState } from "./state";
import { chapterAt, S, STORY_LENGTH } from "./timeline";

gsap.registerPlugin(SplitText);

const SOUND_KEY = "zb-sound";
/** Once through the threshold, coming back from explore mode skips it. */
let enteredOnce = false;

type Beat = { at: number; out: number; className: string; title?: string; italic?: string; body?: string; kicker?: string };

/** Every line of type in the film, placed on the scroll (in screens). One idea per screen. */
const BEATS: Beat[] = [
  { at: 1.35, out: 2.25, className: "beat beat--center beat--quiet", italic: "Every scent begins" },
  { at: 2.35, out: 3.25, className: "beat beat--center beat--quiet", italic: "with a single drop." },
  ...brand.chapters.slice(0, 3).map((c, i): Beat => {
    const at = [S.house + 0.15, S.growEnd + 0.15, 15.75][i];
    return { at, out: at + 1.05, className: `beat beat--title beat--${i % 2 ? "right" : "left"}`, kicker: c.number, title: c.title, italic: c.italic, body: c.body };
  }),
  ...brand.moods.map((m, i): Beat => {
    const at = S.moods[i] + 0.05;
    return { at, out: at + 0.75, className: "beat beat--mood", kicker: brand.chapters[3].number, italic: m.name, body: m.line };
  }),
  { at: S.choose, out: S.archOpen[0] + 0.2, className: "beat beat--title beat--center", title: brand.chapters[3].title, italic: brand.chapters[3].italic },
  { at: S.dial - 0.05, out: S.dialTurn[0], className: "beat beat--title beat--quiet beat--left beat--top", kicker: brand.chapters[4].number, title: brand.chapters[4].title, italic: brand.chapters[4].italic, body: brand.chapters[4].body },
];

export function StoryOverlay({ ready, onExplore }: { ready: boolean; onExplore: () => void }) {
  const { progress } = useProgress();
  const [entered, setEntered] = useState(enteredOnce);
  const [soundOn, setSoundOn] = useState(false);
  const [remembered, setRemembered] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const lenis = useRef<Lenis | null>(null);

  useEffect(() => {
    setRemembered(localStorage.getItem(SOUND_KEY));
    document.documentElement.classList.add("story-mode");
    window.scrollTo(0, 0);
    storyState.target = storyState.s = 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const l = new Lenis({ lerp: reduce ? 1 : 0.075, smoothWheel: !reduce, wheelMultiplier: 0.8 });
    lenis.current = l;
    if (!enteredOnce) l.stop();
    // One story unit in pixels, from the real scroll range, so phones whose toolbar
    // changes the viewport height still reach the end of the film.
    const unit = () => Math.max(1, l.limit / STORY_LENGTH);
    storyNav.scrollTo = (s: number) => reduce ? l.scrollTo(s * unit(), { immediate: true }) : l.scrollTo(s * unit(), { duration: 3.2, easing: (t: number) => 1 - Math.pow(1 - t, 3) });
    setSoundOn(sound.on);
    l.on("scroll", ({ scroll }: { scroll: number }) => {
      storyState.target = Math.min(STORY_LENGTH, scroll / unit());
    });
    const tick = (time: number) => l.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    // Read-only hooks for automated browser tests.
    (window as unknown as { __zbStory?: unknown }).__zbStory = { state: storyState, lenis: l, nav: storyNav, unit };
    return () => {
      gsap.ticker.remove(tick);
      l.destroy();
      document.documentElement.classList.remove("story-mode");
    };
  }, []);

  // The film's type and interface, all driven by the same scroll position as the 3D world.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    let tl: gsap.core.Timeline | null = null;
    const splits: SplitText[] = [];
    let raf = 0;
    const build = () => {
      tl = gsap.timeline({ paused: true });
      tl.set({}, {}, STORY_LENGTH);
      el.querySelectorAll<HTMLElement>("[data-at]").forEach((b) => {
        const at = Number(b.dataset.at);
        const out = Number(b.dataset.out);
        const heads = b.querySelectorAll<HTMLElement>(".beat__title, .beat__italic");
        const rest = b.querySelectorAll<HTMLElement>(".beat__kicker, .beat__body");
        tl!.set(b, { autoAlpha: 1 }, at - 0.01).set(b, { autoAlpha: 0 }, out + 0.01);
        heads.forEach((h, i) => {
          const split = new SplitText(h, { type: "chars", charsClass: "char" });
          splits.push(split);
          tl!.fromTo(split.chars, { opacity: 0, filter: "blur(14px)", y: "0.25em" }, { opacity: 1, filter: "blur(0px)", y: 0, duration: 0.32, stagger: 0.012, ease: "power2.out" }, at + i * 0.1);
          tl!.to(split.chars, { opacity: 0, filter: "blur(10px)", duration: 0.25, stagger: 0.006, ease: "power1.in" }, out - 0.28);
        });
        tl!.fromTo(rest, { opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.3 }, at + 0.15);
        tl!.to(rest, { opacity: 0, duration: 0.2 }, out - 0.22);
      });
      // Notes marquee along the walls
      const mq = el.querySelector<HTMLElement>(".marquee");
      if (mq) {
        tl.set(mq, { autoAlpha: 1 }, 13.9).set(mq, { autoAlpha: 0 }, 15.7);
        tl.fromTo(mq, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 13.9).to(mq, { opacity: 0, duration: 0.3 }, 15.35);
        tl.fromTo(mq.firstElementChild, { xPercent: 0 }, { xPercent: -50, ease: "none", duration: 1.8 }, 13.9);
      }
      const panel = (sel: string, a: number, b: number) => {
        const p = el.querySelector<HTMLElement>(sel);
        if (!p) return;
        tl!.set(p, { autoAlpha: 0 }, 0).set(p, { autoAlpha: 1 }, a);
        tl!.fromTo(p.children, { opacity: 0, filter: "blur(10px)", y: 14 }, { opacity: 1, filter: "blur(0px)", y: 0, duration: 0.3, stagger: 0.08 }, a);
        tl!.to(p.children, { opacity: 0, duration: 0.2 }, b - 0.2).set(p, { autoAlpha: 0 }, b);
      };
      panel(".portal-card", S.name + 0.2, S.dial - 0.1);
      panel(".portal-notes", S.notes[0] + 0.2, S.dial - 0.1);
      panel(".dial-label", S.dialTurn[0] - 0.1, S.fade[0]);
      const fade = el.querySelector<HTMLElement>(".fade");
      if (fade) tl.fromTo(fade, { opacity: 0 }, { opacity: 1, duration: S.fade[1] - S.fade[0], ease: "power1.in" }, S.fade[0]).to(fade, { opacity: 0, duration: S.fade[2] - S.fade[1], ease: "power1.out" }, S.fade[1]);
      const footer = el.querySelector<HTMLElement>(".story-footer");
      if (footer) {
        tl.set(footer, { autoAlpha: 0 }, 0).set(footer, { autoAlpha: 1 }, S.footer);
        tl.fromTo(footer.querySelectorAll(".footer__word, .footer__dot, .footer__line"), { opacity: 0, filter: "blur(16px)", y: 30 }, { opacity: 1, filter: "blur(0px)", y: 0, duration: 0.35, stagger: { amount: 0.25 } }, S.footer);
      }
      const hint = el.querySelector(".scroll-hint");
      if (hint) tl.to(hint, { opacity: 0, duration: 0.3 }, 0.2);
    };
    let alive = true;
    void document.fonts.ready.then(() => {
      if (!alive) return;
      build();
      const bar = el.querySelector<HTMLElement>(".progress span");
      const chapter = el.querySelector<HTMLElement>(".chapter");
      let lastChapter = -2;
      let lastDial = "";
      const fill = (sel: string, text: string) => {
        const n = el.querySelector(sel);
        if (n && n.textContent !== text) n.textContent = text;
      };
      const loop = () => {
        const s = storyState.s;
        tl?.time(Math.min(s, STORY_LENGTH));
        if (bar) bar.style.transform = `scaleX(${Math.min(1, s / STORY_LENGTH)})`;
        const h = portalLabels.hero;
        fill(".portal-card .pc-collection", h.collection);
        fill(".portal-card .pc-name", h.name);
        fill(".portal-card .pc-meta", h.meta);
        fill(".portal-notes .pn-top", h.top);
        fill(".portal-notes .pn-heart", h.heart);
        fill(".portal-notes .pn-base", h.base);
        const d = portalLabels.dial;
        if (d.name !== lastDial) {
          lastDial = d.name;
          const nm = el.querySelector<HTMLElement>(".dial-label .dl-name");
          if (nm) gsap.fromTo(nm, { opacity: 0, y: 8, filter: "blur(6px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.45 });
          fill(".dial-label .dl-name", d.name);
          fill(".dial-label .dl-collection", d.collection);
          fill(".dial-label .dl-index", `${String(d.index + 1).padStart(2, "0")} / 10`);
        }
        const c = chapterAt(s);
        if (chapter && c !== lastChapter) {
          lastChapter = c;
          const ch = brand.chapters[c];
          gsap.to(chapter, { opacity: 0, duration: 0.2, onComplete: () => {
            chapter.innerHTML = ch ? `<b>${ch.number}</b> ${ch.label}` : "";
            gsap.to(chapter, { opacity: ch ? 1 : 0, duration: 0.4 });
          } });
        }
        raf = requestAnimationFrame(loop);
      };
      loop();
    });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      tl?.kill();
      splits.forEach((s) => s.revert());
    };
  }, []);

  // Custom cursor: a thin gold ring that trails the pointer and grows over anything clickable.
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const ring = root.current?.querySelector<HTMLElement>(".cursor");
    if (!ring) return;
    const x = gsap.quickTo(ring, "x", { duration: 0.35, ease: "power3" });
    const y = gsap.quickTo(ring, "y", { duration: 0.35, ease: "power3" });
    let onControl = false;
    let shown = "";
    const move = (e: PointerEvent) => {
      x(e.clientX);
      y(e.clientY);
      onControl = !!(e.target as HTMLElement | null)?.closest("a, button");
      ring.style.opacity = "1";
    };
    // The bottle under the pointer is found by the 3D rig, so follow it every frame
    // (it also clears the moment a bottle is chosen, without waiting for the pointer to move).
    const sync = () => {
      const label = storyNav.hover ? "Discover" : "";
      const key = `${label}|${onControl}`;
      if (key === shown) return;
      shown = key;
      ring.classList.toggle("cursor--hot", onControl || !!label);
      ring.dataset.label = label;
    };
    window.addEventListener("pointermove", move);
    gsap.ticker.add(sync);
    return () => {
      window.removeEventListener("pointermove", move);
      gsap.ticker.remove(sync);
    };
  }, []);

  const enter = (withSound: boolean) => {
    localStorage.setItem(SOUND_KEY, withSound ? "on" : "off");
    if (withSound) sound.enable();
    setSoundOn(withSound);
    setEntered(true);
    enteredOnce = true;
    lenis.current?.start();
  };

  const toggleSound = () => {
    if (sound.on) sound.disable();
    else sound.enable();
    setSoundOn(sound.on);
    localStorage.setItem(SOUND_KEY, sound.on ? "on" : "off");
  };

  const loaded = ready && progress >= 100;
  const pct = Math.round(ready ? 100 : Math.min(progress, 99));

  return (
    <div className="story" ref={root} data-entered={entered ? "true" : "false"}>
      <div className="story-spacer" style={{ height: `${(STORY_LENGTH + 1) * 100}svh` }} aria-hidden />

      <div className="story-ui">
        <header className="masthead" inert={!entered}>
          <a className="masthead__brand" href="#" onClick={(e) => { e.preventDefault(); lenis.current?.scrollTo(0, { duration: 2.5 }); }}>
            <img src={brand.mark} alt="" width={30} height={27} />
            <span>{brand.name}</span>
          </a>
          <nav className="masthead__nav">
            <button className="textbtn" onClick={toggleSound} aria-pressed={soundOn} aria-label={soundOn ? "Mute sound" : "Turn sound on"}>
              <span className={`eq ${soundOn ? "eq--on" : ""}`} aria-hidden><i /><i /><i /></span>
              {soundOn ? "Sound on" : "Sound off"}
            </button>
            <button className="textbtn explore-link" onClick={onExplore}>Explore</button>
          </nav>
        </header>
        <div className="progress" aria-hidden><span /></div>
        <p className="chapter" aria-live="polite" />
        <p className="scroll-hint" aria-hidden><span>Scroll</span></p>

        {BEATS.map((b, i) => (
          <div key={i} className={b.className} data-at={b.at} data-out={b.out}>
            {b.kicker && <p className="beat__kicker">{b.kicker}</p>}
            <h2>
              {b.title && <span className="beat__title">{b.title}</span>}
              {b.italic && <em className="beat__italic">{b.italic}</em>}
            </h2>
            {b.body && <p className="beat__body">{b.body}</p>}
          </div>
        ))}

        <div className="portal-card">
          <p className="beat__kicker pc-collection" />
          <p className="pc-name" />
          <p className="pc-meta" />
        </div>
        <dl className="portal-notes">
          <div><dt>Top</dt><dd className="pn-top" /></div>
          <div><dt>Heart</dt><dd className="pn-heart" /></div>
          <div><dt>Base</dt><dd className="pn-base" /></div>
        </dl>
        <div className="dial-label">
          <p className="dl-index" />
          <p className="dl-name" />
          <p className="dl-collection" />
        </div>
        <div className="fade" aria-hidden />

        <div className="marquee" aria-hidden>
          <div>{[0, 1].map((k) => <span key={k}>{brand.notes.join("  ·  ")}  ·  </span>)}</div>
        </div>

        <footer className="story-footer">
          <p className="footer__line">{brand.ending.line}</p>
          <p className="footer__mark"><span className="footer__word">{brand.wordmark}</span><span className="footer__dot" /></p>
          <p className="footer__line footer__actions">
            <button className="cta" onClick={onExplore}>{brand.ending.explore}</button>
            {brand.credit && <span className="credit">{brand.credit}</span>}
          </p>
        </footer>
      </div>

      <div className="cursor" aria-hidden />

      <div className={`threshold ${entered ? "threshold--gone" : ""}`} role="dialog" aria-modal="true" aria-label={`${brand.name}: enter`}>
        <div className="threshold__mark" style={{ ["--p" as string]: `${pct}%` }}>
          <img className="threshold__base" src={brand.mark} alt="" />
          <img className="threshold__fill" src={brand.mark} alt="" />
        </div>
        <p className="threshold__name">{brand.wordmark}</p>
        {loaded ? (
          <div className="threshold__enter">
            <button className="cta" onClick={() => enter(true)} autoFocus={remembered !== "off"}>Enter with sound</button>
            <button className="textbtn" onClick={() => enter(false)}>Enter in silence</button>
          </div>
        ) : (
          <p className="threshold__pct" role="status">{pct}%</p>
        )}
      </div>
    </div>
  );
}

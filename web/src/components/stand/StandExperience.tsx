"use client";

import { PerformanceMonitor, useProgress } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { detectQuality } from "@/lib/quality";
import { StoreScene } from "../StoreScene";
import { INTERACTIVE_FROM, StandRig } from "./StandRig";
import { WallCrown } from "./WallCrown";
import { standEvents, standState, type StandOil } from "./state";

const noop = () => {};

/** Compiles every shader in the boutique once it is in the scene, off the main thread where the GPU allows, so the first frames do not stall. */
function Warm() {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    gl.compileAsync(scene, camera).catch(noop);
  }, [gl, scene, camera]);
  return null;
}

/** Lines that come and go as the camera pulls back (scroll progress 0 to 1). */
const LINES: { from: number; to: number; kicker: string; text: string; italic?: string; at: "left" | "right" | "center" }[] = [
  { from: 0.1, to: 0.28, kicker: "04 · The boutique", text: "Malik's Aroma,", italic: "London.", at: "left" },
  { from: 0.34, to: 0.6, kicker: "Shelf after shelf", text: "A library", italic: "of moments.", at: "right" },
  { from: 0.66, to: 0.92, kicker: "05 · The stand", text: "Come", italic: "closer.", at: "left" },
];

function Loading() {
  const { progress, active } = useProgress();
  if (!active && progress >= 100) return null;
  return (
    <div className="st-loading" role="status">
      <span>Opening the boutique · {Math.round(progress)}%</span>
    </div>
  );
}

type Props = {
  /** Mounted inside the one-page site: progress comes from this section, and the site's nav and bag take over. */
  embed?: {
    section: RefObject<HTMLElement | null>;
    onAdd: (oil: StandOil) => void;
    count: number;
    /** An oil asked for from elsewhere on the page ("See it at the stand"). */
    pending: () => string | null;
    clearPending: () => void;
  };
};

export default function StandExperience({ embed }: Props = {}) {
  const quality = useMemo(detectQuality, []);
  const [dpr, setDpr] = useState(quality.dpr[1]);
  const [ready, setReady] = useState(false);
  const [world, setWorld] = useState(false);
  const onWorld = useCallback(() => setWorld(true), []);
  const [p, setP] = useState(0); // scroll progress, for the DOM layer
  const [oils, setOils] = useState<StandOil[]>([]);
  const [open, setOpen] = useState<StandOil | null>(null);
  const [hover, setHover] = useState<{ oil: StandOil; x: number; y: number } | null>(null);
  const [ownBag, setBag] = useState(0);
  const bag = embed ? embed.count : ownBag;
  const [toast, setToast] = useState("");
  const [visible, setVisible] = useState(true);
  const panelHead = useRef<HTMLHeadingElement>(null);

  // Scroll drives the move. The last stretch of the page is the stand itself.
  useEffect(() => {
    let lastV = -1;
    let lastVis: boolean | null = null;
    const onScroll = () => {
      let v: number;
      if (embed) {
        // The section's own progress: 0 when its top meets the viewport top, 1 at its end, holding the last 10%.
        const el = embed.section.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const run = r.height - window.innerHeight;
        const prog = run > 0 ? Math.min(1, Math.max(0, -r.top / run)) : 0;
        v = Math.min(1, prog / 0.9);
        const vis = r.bottom > -window.innerHeight * 0.25 && r.top < window.innerHeight * 1.25;
        if (vis !== lastVis) {
          lastVis = vis;
          setVisible(vis);
        }
      } else {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        v = max > 0 ? Math.min(1, Math.max(0, window.scrollY / (max * 0.9))) : 0;
      }
      standState.target = v;
      if (Math.abs(v - lastV) > 0.0005) {
        lastV = v;
        setP(v);
      }
    };
    const onResize = () => onScroll();
    onResize();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const focus = useCallback((oil: StandOil | null) => {
    standState.focus = oil ? { slot: oil.slot } : null;
    standState.spin = 0;
    setOpen(oil);
    setHover(null);
  }, []);

  useEffect(() => {
    standEvents.ready = (list) => {
      setOils(list);
      setReady(true);
    };
    standEvents.hover = (oil, x, y) => setHover(oil ? { oil, x, y } : null);
    standEvents.tap = (oil) => focus(oil);
    return () => {
      standEvents.ready = noop;
      standEvents.hover = noop;
      standEvents.tap = noop;
    };
  }, [focus]);

  useEffect(() => {
    if (open) panelHead.current?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && standState.focus) focus(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focus]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  const live = p >= INTERACTIVE_FROM;
  // "See it at the stand": open the asked-for oil once the stand is live.
  useEffect(() => {
    if (!embed || !live || !oils.length) return;
    const id = embed.pending();
    if (!id) return;
    embed.clearPending();
    const oil = oils.find((o) => o.id === id);
    if (oil) focus(oil);
  }, [embed, live, oils, focus, p]);
  const step = (d: number) => {
    if (!open || !oils.length) return;
    const i = oils.findIndex((o) => o.slot === open.slot);
    focus(oils[(i + d + oils.length) % oils.length]);
  };
  const turn = (d: number) => {
    standState.spin = d * 2.4;
  };

  return (
    <>
      <div className="st-stage" data-ready={ready ? "true" : "false"} data-live={live ? "true" : "false"} data-open={open ? "true" : "false"}>
        <Canvas frameloop={visible ? "always" : "never"} dpr={dpr} camera={{ fov: 55, near: 0.02, far: 60, position: [0.12, 3.0, -2.75] }} gl={{ antialias: true }} aria-label="The Malik's Aroma boutique and its prestige stand, in 3D">
          <color attach="background" args={["#0b0909"]} />
          <PerformanceMonitor onDecline={() => setDpr(quality.dpr[0])} onIncline={() => setDpr(quality.dpr[1])} />
          <Suspense fallback={null}>
            <StoreScene quality={quality} onWorld={onWorld} onFloorClick={noop} onHover={noop} dof={quality.tier !== "low"} />
            {/* Mounted once the store and stand are in the scene, so the rig can find the stand's bottles. */}
            {world && <Warm />}
            {world && <WallCrown />}
            {world && <StandRig />}
          </Suspense>
        </Canvas>
      </div>
      <Loading />

      {!embed && (
        <header className="st-nav" data-hidden={p > 0.02 ? "true" : "false"}>
          <a href="/" className="st-brand"><img src="/brand/mark.webp" alt="" width={30} height={27} className="st-mark" />MALIK&apos;S AROMA</a>
          <span className="st-bag" aria-live="polite">Bag ({bag})</span>
        </header>
      )}

      {/* The scroll that drives the camera: the film is as long as this page. */}
      {!embed && <div className="st-scroll" aria-hidden="true" />}

      <div className="st-lines" aria-hidden={live}>
        {LINES.map((l) => {
          const fade = Math.min(1, (p - l.from) / 0.06, (l.to - p) / 0.06);
          const o = Math.max(0, Math.min(1, fade));
          return (
            <div key={l.text} className={`st-line st-line-${l.at}`} style={{ opacity: o, transform: `translateY(${(1 - o) * 18}px)` }}>
              <p className="st-kicker">{l.kicker}</p>
              <p className="st-big">
                {l.text} <em>{l.italic}</em>
              </p>
            </div>
          );
        })}
      </div>

      <div className="st-bar" aria-hidden="true">
        <span>{live ? "05 · The stand" : "04 · The boutique"}</span>
        <span className="st-track"><i style={{ width: `${Math.round(p * 100)}%` }} /></span>
        <span>{live ? `${oils.length} bottles · 44 oils · Bag (${bag})` : "Scroll"}</span>
      </div>

      {live && !open && (
        <div className="st-controls">
          <p className="st-hint">Drag to turn the stand · Tap any bottle</p>
          <div className="st-turn">
            <button type="button" aria-label="Turn the stand left" onClick={() => turn(-1)}>←</button>
            <button type="button" aria-label="Turn the stand right" onClick={() => turn(1)}>→</button>
          </div>
          <label className="st-pick">
            <span>Or choose an oil</span>
            <select value="" onChange={(e) => { const o = oils.find((x) => x.slot === e.target.value); if (o) focus(o); }}>
              <option value="">Every oil on the stand</option>
              {[...oils].sort((a, b) => a.name.localeCompare(b.name)).filter((o, i, a) => a.findIndex((x) => x.id === o.id) === i).map((o) => (
                <option key={o.slot} value={o.slot}>{o.name} · {o.family}</option>
              ))}
            </select>
          </label>
        </div>
      )}

      {hover && !open && (
        <div className="st-tip" style={{ left: hover.x, top: hover.y }} aria-hidden="true">
          <strong>{hover.oil.name}</strong>
          <span>{hover.oil.family} · £30</span>
        </div>
      )}

      <aside className="st-panel" aria-hidden={!open} aria-label={open ? `${open.name}, ${open.family}` : undefined} data-open={open ? "true" : "false"}>
        {open && (
          <div className="st-panel-in" key={open.slot}>
            <button type="button" className="st-x" aria-label="Close" onClick={() => focus(null)}><i /><i /></button>
            <p className="st-index">
              <span>No. {String(oils.findIndex((o) => o.slot === open.slot) + 1).padStart(2, "0")}</span>
              <span className="st-dot" aria-hidden="true" />
              <span>{open.family}</span>
            </p>
            <h2 ref={panelHead} tabIndex={-1}>{open.name}</h2>
            <p className="st-desc">{open.description}</p>
            <p className="st-label">The notes</p>
            <ol className="st-notes">
              {open.profile.split(",").map((n, i) => (
                <li key={n}><span>{String(i + 1).padStart(2, "0")}</span>{n.trim().replace(/^./, (c) => c.toUpperCase())}</li>
              ))}
            </ol>
            <div className="st-buy">
              <p className="st-cost">£30</p>
              <p className="st-terms">12ml perfume oil<br />Free UK delivery</p>
            </div>
            <button type="button" className="st-add" onClick={() => { if (embed) embed.onAdd(open); else { setBag((b) => b + 1); setToast(`${open.name} added to your bag`); } }}>Add to bag</button>
            <div className="st-step">
              <button type="button" onClick={() => step(-1)} aria-label="Previous bottle">←</button>
              <button type="button" className="st-close" onClick={() => focus(null)}>Back to the stand</button>
              <button type="button" onClick={() => step(1)} aria-label="Next bottle">→</button>
            </div>
            <p className="st-drag" aria-hidden="true">Drag the bottle to turn it</p>
          </div>
        )}
      </aside>

      {!embed && <div role="status" className="st-toast-wrap">{toast && <div className="st-toast">{toast}</div>}</div>}
    </>
  );
}

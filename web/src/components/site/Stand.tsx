"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import "@/app/stand/stand.css";
import { bag, useBag } from "./bag";
import { onFrame, seg } from "./engine";
import { standLink } from "./standLink";

// WebGL only runs in the browser, so the boutique is never server-rendered.
const StandExperience = dynamic(() => import("@/components/stand/StandExperience"), {
  ssr: false,
  loading: () => (
    <div className="st-loading" role="status">
      <span>Opening the boutique</span>
    </div>
  ),
});

/**
 * 04 Boutique and 05 Stand: the live 3D move from the Malik's sign back through the store to the stand.
 * Its canvas pins while the section scrolls; the section's own progress drives the camera.
 * It starts loading once the page has loaded, so it is ready before the visitor scrolls there;
 * the 3D only draws while it is on screen.
 */
export function Stand() {
  const section = useRef<HTMLElement>(null);
  const [mounted, setMounted] = useState(false);
  const veil = useRef<HTMLDivElement>(null);
  const { count } = useBag();

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    // Fetch the boutique's files quietly once the page has loaded, but only build the 3D once the visitor is past the
    // hero, so the pour never stutters. The notes and the crown give it time to be ready before it is on screen.
    const FILES = ["/models/store.glb", "/models/stand.glb", "/models/malik-bottle.glb", "/models/store_env.exr", "/models/lightmap_store.webp", "/models/lightmap_stand.webp"];
    const prefetch = () => FILES.forEach((u) => fetch(u, { priority: "low" } as RequestInit).catch(() => {}));
    if (document.readyState === "complete") prefetch();
    else window.addEventListener("load", prefetch, { once: true });
    let started = false;
    const start = () => {
      if (started) return;
      const hero = document.getElementById("presence");
      if (hero && hero.getBoundingClientRect().bottom > window.innerHeight * 1.2) return;
      started = true;
      setMounted(true);
    };
    // The crown push hands over to the same crown on the counter wall.
    const off = onFrame(() => {
      start();
      // From the end of the crown push until the boutique has opened: black and the crown, at the exact size the
      // 3D crown on the counter wall is framed at. Only the background changes, then the camera pulls back.
      const H = window.innerHeight;
      const r = el.getBoundingClientRect();
      const run = r.height - H;
      const n = document.getElementById("notes");
      let v = 0;
      if (r.top > 0) {
        if (n && r.top < H * 1.5) {
          const nr = n.getBoundingClientRect();
          v = seg(-nr.top / (nr.height - H), 0.985, 0.995);
        }
      } else v = 1 - seg(run > 0 ? -r.top / run : 1, 0.008, 0.03);
      if (veil.current) {
        veil.current.style.opacity = v.toFixed(3);
        veil.current.style.visibility = v > 0.001 ? "visible" : "hidden";
      }
    });
    return () => {
      window.removeEventListener("load", prefetch);
      off();
    };
  }, []);

  return (
    <section ref={section} id="boutique" className="st st-embed" data-tone="dark" data-ground="black" aria-label="The boutique and the stand">
      <div className="st-mark-b" data-chapter="boutique" aria-hidden="true" />
      <div id="stand" className="st-mark-s" data-chapter="stand" aria-hidden="true" />
      <div className="st-pin">
        {mounted ? (
          <StandExperience
            embed={{
              section,
              count,
              onAdd: (oil) => bag.add(oil.id),
              pending: () => standLink.pending,
              clearPending: () => {
                standLink.pending = null;
              },
            }}
          />
        ) : (
          <div className="st-loading" role="status"><span>Opening the boutique</span></div>
        )}
        <div ref={veil} className="st-veil" aria-hidden="true"><img src="/design/crown-wall.webp" alt="" /></div>
      </div>
    </section>
  );
}

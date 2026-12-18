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
    // Start loading the store as soon as the page itself has loaded, so it is ready long before the visitor scrolls there.
    const start = () => setMounted(true);
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    // The crown push ends in gold: the boutique opens out of it, on the same crown on the counter wall.
    const off = onFrame(() => {
      const r = el.getBoundingClientRect();
      const run = r.height - window.innerHeight;
      if (veil.current) veil.current.style.opacity = (1 - seg(run > 0 ? -r.top / run : 0, 0, 0.035)).toFixed(3);
    });
    return () => {
      window.removeEventListener("load", start);
      off();
    };
  }, []);

  return (
    <section ref={section} id="boutique" className="st st-embed" data-tone="dark" aria-label="The boutique and the stand">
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
        <div ref={veil} className="st-veil" aria-hidden="true" />
      </div>
    </section>
  );
}

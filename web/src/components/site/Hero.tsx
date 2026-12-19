"use client";

import { useEffect, useRef } from "react";
import { onFrame } from "./engine";
import { HERO_PIN, heroProgress } from "./presence";
import { HERO_SIDES, TURN } from "./bottle";

const cl = (x: number) => Math.max(0, Math.min(1, x));

/**
 * 00 Presence. Pure black, three of Malik's bottles standing side by side and the first line, all there on load.
 * The middle bottle is the persistent bottle (BottleLayer), the one that travels down the page and comes back.
 */
export function Hero() {
  const line = useRef<HTMLHeadingElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {

    const off = onFrame((now) => {
      const H = window.innerHeight;
      const hp = heroProgress(now);
      const top = window.scrollY, end = HERO_PIN * H;
      if (top > end + H * 1.2) return;
      bar.current!.style.opacity = String(cl(1 - hp / 0.03));

      // --- the line is there from the start, and leaves with the hero
      line.current!.style.opacity = String(Math.max(0, 1 - Math.max(0, top - end) / (H * 0.35)));
    });
    return off;
  }, []);

  return (
    <section id="presence" className="hx" data-tone="dark" data-ground="black" data-chapter="presence" aria-label="Forty-four oils, one obsession">
      <div className="hx-stage">
        {/* a shallow V: the middle bottle (BottleLayer) largest, the next two smaller, the outer two smaller and dimmer */}
        <img className="hx-side hx-side-ll" src={TURN.dark[HERO_SIDES.left]} alt="" aria-hidden="true" draggable={false} />
        <img className="hx-side hx-side-l" src={TURN.dark[HERO_SIDES.left]} alt="" aria-hidden="true" draggable={false} />
        <img className="hx-side hx-side-r" src={TURN.dark[HERO_SIDES.right]} alt="" aria-hidden="true" draggable={false} />
        <img className="hx-side hx-side-rr" src={TURN.dark[HERO_SIDES.right]} alt="" aria-hidden="true" draggable={false} />
        <h1 ref={line} className="hx-line" aria-label="Forty-four oils, one obsession.">
          <span data-w="0">Forty-four</span> <span data-w="1">oils,</span> <em data-w="2">one</em> <em data-w="3">obsession.</em>
        </h1>
        <div ref={bar} className="hx-bar" aria-hidden="true">
          <span>Scroll</span>
          <i />
        </div>
      </div>
    </section>
  );
}

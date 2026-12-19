"use client";

import { useEffect, useRef } from "react";
import { onFrame, reducedMotion } from "./engine";
import { HERO_PIN, heroProgress } from "./presence";

const cl = (x: number) => Math.max(0, Math.min(1, x));

/**
 * 00 Presence. Pure black. Malik's bottle stands open (the persistent bottle, BottleLayer); the scroll pours
 * the oil into it, then the cap comes down and seats. Then the first line arrives word by word.
 */
export function Hero() {
  const line = useRef<HTMLHeadingElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduce = reducedMotion();
    const words = Array.from(line.current!.querySelectorAll<HTMLElement>("[data-w]"));

    const off = onFrame((now) => {
      const H = window.innerHeight;
      const hp = heroProgress(now);
      const top = window.scrollY, end = HERO_PIN * H;
      if (top > end + H * 1.2) return;
      bar.current!.style.opacity = String(cl(1 - hp / 0.03));

      // --- the line rises word by word as the cap seats, and leaves with the hero
      const r = (hp - 0.94) / 0.08;
      const leave = Math.max(0, 1 - (top - end) / (H * 0.35));
      line.current!.style.opacity = hp > 0.94 ? String(hp >= 1 ? leave : 1) : "0";
      words.forEach((w, i) => {
        const pw = cl((r - i * 0.12) / 0.6);
        const q = reduce ? 1 : 1 - Math.pow(1 - pw, 4);
        w.style.opacity = String(q);
        w.style.transform = `translateY(${((1 - q) * 0.6).toFixed(3)}em)`;
      });
    });
    return off;
  }, []);

  return (
    <section id="presence" className="hx" data-tone="dark" data-ground="black" data-chapter="presence" aria-label="Forty-four oils, one obsession">
      <div className="hx-stage">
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

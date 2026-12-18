"use client";

import { reducedMotion } from "./engine";

/** The hero is pinned for this many viewport heights of scroll. */
export const HERO_PIN = 2.2;

/** The 108 honey gold frames, scrubbed by scroll in the hero. */
export const GOLD = Array.from({ length: 108 }, (_, i) => `/design/gold/${String(i).padStart(3, "0")}.webp`);

const st = { hp: 0, now: -1, last: 0, reduce: null as boolean | null };

/**
 * Hero progress, 0 to 1: scroll over the pinned run, smoothed toward the target each frame so wheel steps feel
 * like viscous flow. Computed once per frame and shared by the hero (the gold) and the bottle layer.
 */
export function heroProgress(now: number) {
  if (st.now === now) return st.hp;
  if (st.reduce === null) st.reduce = reducedMotion();
  const dt = Math.min(0.05, st.last ? (now - st.last) / 1000 : 0.016);
  st.last = now;
  st.now = now;
  let target = st.reduce ? 1 : Math.min(1, Math.max(0, window.scrollY / (HERO_PIN * window.innerHeight)));
  if (target > 0.998) target = 1;
  st.hp += (target - st.hp) * (1 - Math.exp(-dt * 6));
  if (Math.abs(target - st.hp) < 0.0005) st.hp = target;
  return st.hp;
}

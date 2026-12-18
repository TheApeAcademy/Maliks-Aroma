"use client";

import Lenis from "lenis";

/** One render loop for the whole page: every scroll-driven section registers a frame callback. */
type Frame = (now: number) => void;
const frames = new Set<Frame>();
let lenis: Lenis | null = null;
let raf = 0;

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const seg = (x: number, a: number, b: number) => clamp((x - a) / (b - a));
export const eo = (x: number) => 1 - Math.pow(1 - x, 3);
export const ei = (x: number) => x * x * x;
export const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function loop(now: number) {
  lenis?.raf(now);
  frames.forEach((f) => f(now));
  raf = requestAnimationFrame(loop);
}

export function startEngine() {
  if (raf) return;
  if (!reducedMotion()) lenis = new Lenis({ lerp: 0.11, anchors: { offset: 0 } });
  raf = requestAnimationFrame(loop);
}
export function stopEngine() {
  cancelAnimationFrame(raf);
  raf = 0;
  lenis?.destroy();
  lenis = null;
}
/** Pause or resume smooth scrolling, e.g. while a modal is open. */
export function holdScroll(on: boolean) {
  if (on) lenis?.stop();
  else lenis?.start();
}
export function onFrame(f: Frame) {
  frames.add(f);
  return () => {
    frames.delete(f);
  };
}
export function scrollToEl(el: Element | null, offset = 0) {
  if (!el) return;
  const y = el.getBoundingClientRect().top + window.scrollY + offset;
  if (lenis) lenis.scrollTo(y, { duration: 1.4 });
  else window.scrollTo({ top: y });
}
export function scrollToY(y: number, opts: { immediate?: boolean; duration?: number; linear?: boolean; lock?: boolean; onComplete?: () => void } = {}) {
  if (lenis) lenis.scrollTo(y, { duration: opts.duration ?? 1.2, immediate: opts.immediate, force: true, lock: opts.lock, easing: opts.linear ? (x: number) => x : undefined, onComplete: opts.onComplete });
  else {
    window.scrollTo({ top: y });
    opts.onComplete?.();
  }
}
/** Where a pinned section's progress p sits on the page. */
export function yAt(el: HTMLElement, p: number) {
  const r = el.getBoundingClientRect();
  return r.top + window.scrollY + p * Math.max(0, r.height - window.innerHeight);
}

/** Progress of a pinned section: 0 when its top meets the viewport top, 1 when its bottom meets the viewport bottom. */
export function pinProgress(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  const run = r.height - window.innerHeight;
  return run > 0 ? clamp(-r.top / run) : r.top <= 0 ? 1 : 0;
}

/** Whether an element is on screen (with a margin), for pausing work out of view. */
export function inView(el: HTMLElement, margin = 0) {
  const r = el.getBoundingClientRect();
  return r.bottom > -margin && r.top < window.innerHeight + margin;
}

/** The nav reads its colour from whatever sits under it. Sections publish their tone here. */
export const navTone = { value: "dark" as "dark" | "light", set(v: "dark" | "light") { this.value = v; } };

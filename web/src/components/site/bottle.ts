"use client";

/** Our renders of the real bottle: 24 turntable frames (15° steps from -25°) per mode, and the 12 fill frames. */
const pad = (i: number) => String(i).padStart(2, "0");
export const FILL = Array.from({ length: 12 }, (_, i) => `/design/bottle/fill/${pad(i)}.webp`);
export const TURN = {
  dark: Array.from({ length: 24 }, (_, i) => `/design/bottle/dark/${pad(i)}.webp`),
  light: Array.from({ length: 24 }, (_, i) => `/design/bottle/light/${pad(i)}.webp`),
};
/** Width over height of every bottle frame (506 × 1100). */
export const RATIO = 506 / 1100;

const cache = new Map<string, HTMLImageElement>();
export function preload(srcs: string[]) {
  if (typeof window === "undefined") return;
  srcs.forEach((s) => {
    if (cache.has(s)) return;
    const im = new Image();
    im.decoding = "async";
    im.src = s;
    cache.set(s, im);
  });
}

/** The house bottle's turn, shared by the hero stage (which draws it) and the house controls (which turn it). */
export const houseBottle = {
  f: 0,
  subs: new Set<(f: number) => void>(),
  set(f: number) {
    this.f = ((Math.round(f) % 24) + 24) % 24;
    this.subs.forEach((s) => s(this.f));
  },
};

"use client";

/** Our Blender renders of Malik's bottle: 24 turntable frames (15° steps from -25°), the same on black and white. */
const pad = (i: number) => String(i).padStart(2, "0");
/** The bottle always faces front: one picture, so it never flickers while it moves. */
export const FRONT = "/design/bottle/turn/02.webp";
const turn = Array.from({ length: 24 }, () => FRONT);
export const TURN = { dark: turn, light: turn };
/** The hero: three bottles side by side; the middle one (the travelling bottle) faces straight, the two outer
 * ones turn a frame in towards it. Height as a share of the screen, and the centre line. */
export const HERO_FACE = 2;
export const HERO_SIDES = { left: 2, right: 2 };
export const HERO_H = { desk: 0.48, phone: 0.34 };
export const HERO_Y = { desk: 0.42, phone: 0.47 };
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

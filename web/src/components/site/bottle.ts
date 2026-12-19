"use client";

/**
 * Our renders of Malik's bottle, every frame 506 wide. TURN: 24 turntable frames (15° steps from -25°), oil at
 * rest, framed 506 × 1100, the same alpha on black and on white. The layered sets are framed 506 × 1650 (the
 * bottle in the bottom 1100, headroom above for the pour) and are stacked: oil under glass, cap on top.
 */
const pad = (i: number) => String(i).padStart(2, "0");
const turn = Array.from({ length: 24 }, (_, i) => `/design/malik/turn/${pad(i)}.webp`);
export const TURN = { dark: turn, light: turn };
/** The glass, cap and print with no oil, per turntable angle. */
export const BODY = Array.from({ length: 24 }, (_, i) => `/design/malik/body/${pad(i)}.webp`);
/** The oil at rest with its surface tilted -15° to +15° against the glass, in 2.5° steps (06 is level). */
export const SLOSH = Array.from({ length: 13 }, (_, i) => `/design/malik/slosh/${pad(i)}.webp`);
export const SLOSH_STEP = 2.5;
/** The hero: the uncapped bottle, the pour (stream and rising oil), and the cap coming down to seat. */
export const OPEN = "/design/malik/hero/open.webp";
export const POUR = Array.from({ length: 40 }, (_, i) => `/design/malik/hero/pour_${pad(i)}.webp`);
export const CAP = Array.from({ length: 8 }, (_, i) => `/design/malik/hero/cap_${pad(i)}.webp`);
/** Width over height of a bottle frame (506 × 1100); the layered frames add half that again above. */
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

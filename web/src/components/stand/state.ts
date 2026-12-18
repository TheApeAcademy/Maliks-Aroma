import type { Product } from "@/components/landing/catalogue";

/** Shared between the page (DOM) and the 3D rig (render loop) without React re-renders. */
export const standState = {
  /** Scroll progress through the move, 0 (on the sign) to 1 (square-on to the stand). */
  target: 0,
  /** What the camera shows: follows target with extra easing. */
  s: 0,
  /** Stand turn in radians, its velocity (drag inertia). */
  turn: 0,
  spin: 0,
  /** The bottle whose panel is open (the stand does not turn under it), or null.  */
  focus: null as null | { slot: string },
};

export type StandOil = Product & { slot: string };

/** Rig → page: hover label and taps, without re-rendering the canvas. */
export const standEvents = {
  hover: (_oil: StandOil | null, _x: number, _y: number) => {},
  tap: (_oil: StandOil) => {},
  ready: (_oils: StandOil[]) => {},
};

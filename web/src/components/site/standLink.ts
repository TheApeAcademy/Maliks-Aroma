"use client";

/** "See it at the stand": remembers which oil to open once the visitor arrives at the live stand. */
export const standLink = { pending: null as string | null, subs: new Set<(id: string) => void>() };
export function atStand(id: string) {
  standLink.pending = id;
  standLink.subs.forEach((s) => s(id));
}

"use client";

import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";
const subs = new Set<() => void>();
const read = (): Theme => (typeof document !== "undefined" && document.documentElement.dataset.theme === "dark" ? "dark" : "light");

export function setTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem("ma-theme", t);
  } catch {}
  subs.forEach((f) => f());
}
export const theme = read;
export function useTheme() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    read,
    () => "light" as Theme,
  );
}

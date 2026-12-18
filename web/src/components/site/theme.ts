"use client";

/** The site has no light or dark mode: every section has its own fixed ground, black or white. */
export type Theme = "light" | "dark";
export const theme = (): Theme => "dark";
export const useTheme = (): Theme => "dark";

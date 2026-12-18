import localFont from "next/font/local";

// Self-hosted (SIL Open Font License): the site renders the same offline and never waits on a font CDN.
export const serif = localFont({
  src: [
    { path: "./stand/fonts/instrument-serif-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./stand/fonts/instrument-serif-latin-400-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--st-serif",
  display: "swap",
});
export const sans = localFont({
  src: [
    { path: "./stand/fonts/inter-tight-latin-300-normal.woff2", weight: "300", style: "normal" },
    { path: "./stand/fonts/inter-tight-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./stand/fonts/inter-tight-latin-500-normal.woff2", weight: "500", style: "normal" },
  ],
  variable: "--st-sans",
  display: "swap",
});
export const mono = localFont({ src: "./stand/fonts/geist-mono-latin-400-normal.woff2", weight: "400", variable: "--st-mono", display: "swap" });

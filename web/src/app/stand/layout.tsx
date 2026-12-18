import type { Metadata } from "next";
import localFont from "next/font/local";
import "./stand.css";

// Self-hosted (SIL Open Font License): the page renders the same offline and never waits on a font CDN.
const serif = localFont({
  src: [
    { path: "./fonts/instrument-serif-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/instrument-serif-latin-400-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--st-serif",
  display: "swap",
});
const sans = localFont({
  src: [
    { path: "./fonts/inter-tight-latin-300-normal.woff2", weight: "300", style: "normal" },
    { path: "./fonts/inter-tight-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/inter-tight-latin-500-normal.woff2", weight: "500", style: "normal" },
  ],
  variable: "--st-sans",
  display: "swap",
});
const mono = localFont({ src: "./fonts/geist-mono-latin-400-normal.woff2", weight: "400", variable: "--st-mono", display: "swap" });

export const metadata: Metadata = {
  title: "Malik's Aroma · The boutique and the stand",
  description: "From the Malik's sign to the prestige stand: turn it, tap any bottle.",
  robots: { index: false, follow: false },
};

export default function StandLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${serif.variable} ${sans.variable} ${mono.variable}`}>{children}</div>;
}

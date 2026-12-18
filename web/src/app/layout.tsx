import type { Metadata, Viewport } from "next";
import { Archivo, Bodoni_Moda, Cormorant_Garamond, Inter } from "next/font/google";
import "./globals.css";

// Landing page: a heavy high-contrast serif for headlines, a wide grotesk for labels and body.
const bodoni = Bodoni_Moda({ subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz"], variable: "--font-bodoni", display: "swap" });
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });
// The older 3D story at /story keeps its own faces; not preloaded on the landing page.
const display = Cormorant_Garamond({ subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], variable: "--font-display", display: "swap", preload: false });
const sans = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap", preload: false });

export const metadata: Metadata = {
  title: "Malik's Aroma · Crafted for Presence",
  description: "Concentrated 12ml oud oils from a London atelier. Long lasting, gift-ready, unmistakably yours.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0a0807" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${bodoni.variable} ${archivo.variable} ${display.variable} ${sans.variable}`}>
      <body>{children}</body>
    </html>
  );
}

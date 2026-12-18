import type { Metadata } from "next";
import "./stand.css";

export const metadata: Metadata = {
  title: "Malik's Aroma · The boutique and the stand",
  description: "From the Malik's sign to the prestige stand: turn it, tap any bottle.",
  robots: { index: false, follow: false },
};

export default function StandLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

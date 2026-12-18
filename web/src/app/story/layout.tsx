import type { Metadata } from "next";
import "./story.css";

export const metadata: Metadata = {
  title: "Malik's Aroma · 3D boutique",
  description: "Step inside the Malik's Aroma boutique.",
  robots: { index: false, follow: false },
};

export default function StoryLayout({ children }: { children: React.ReactNode }) {
  return children;
}

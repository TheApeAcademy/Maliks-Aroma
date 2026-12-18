import type { Metadata } from "next";
import { Confirmed } from "@/components/site/Checkout";

export const metadata: Metadata = { title: "Malik's Aroma · Order confirmed", robots: { index: false, follow: false } };

export default function ConfirmedPage() {
  return <Confirmed />;
}

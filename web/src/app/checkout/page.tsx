import type { Metadata } from "next";
import { Checkout } from "@/components/site/Checkout";

export const metadata: Metadata = { title: "Malik's Aroma · Checkout", robots: { index: false, follow: false } };

export default function CheckoutPage() {
  return <Checkout />;
}

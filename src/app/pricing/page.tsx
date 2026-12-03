import type { Metadata } from "next";
import { PricingPageClient } from "@/components/marketing/pages";

export const metadata: Metadata = {
  title: "Boutique, Collection & Enterprise Pricing",
  description:
    "Contact VORWIK for tailored monthly or annual pricing for boutique hotels, growing collections, and enterprise groups.",
  openGraph: {
    title: "Hotel PMS Pricing — VORWIK",
    description: "A considered plan for your property, collection, or enterprise group.",
    type: "website",
  },
};

export default function PricingPage() {
  return <PricingPageClient />;
}

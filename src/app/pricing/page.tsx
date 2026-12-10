import type { Metadata } from "next";
import { LivePricingClient } from "@/components/LivePricingClient";

export const metadata: Metadata = {
  title: "Starter & Pro Packages",
  description:
    "Compare VORWIK PMS Starter and all-inclusive Pro packages — every new hotel starts with a 14-day Pro trial with full access.",
  alternates: { canonical: "/pricing" },
  openGraph: {
    title: "Pricing & Packages — VORWIK PMS",
    description: "Start with a 14-day Pro trial. All commercial features included in Pro.",
    url: "https://www.vorwik.com/pricing",
    type: "website",
  },
};

export default function PricingPage() {
  return <LivePricingClient />;
}

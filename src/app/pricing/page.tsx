import type { Metadata } from "next";
import { LivePricingClient } from "@/components/LivePricingClient";

export const metadata: Metadata = {
  title: "Starter, Pro & Enterprise Packages",
  description:
    "Compare VORWIK PMS packages (Starter, Pro & Enterprise) — every new hotel starts with a 14-day free Pro trial with zero credit card required.",
  alternates: { canonical: "/pricing" },
  openGraph: {
    title: "Pricing & Packages — VORWIK PMS",
    description: "Start with a 14-day free Pro trial. Zero credit card required.",
    url: "https://www.vorwik.com/pricing",
    type: "website",
  },
};

export default function PricingPage() {
  return <LivePricingClient />;
}

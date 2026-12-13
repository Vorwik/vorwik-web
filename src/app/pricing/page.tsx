import type { Metadata } from "next";
import { LivePricingClient } from "@/components/LivePricingClient";

export const metadata: Metadata = {
  title: "Starter & Pro Packages",
  description:
    "Compare VORWIK PMS Starter, Pro, and Collection packages — transparent plans tailored to boutique and independent hotels.",
  alternates: { canonical: "/pricing" },
  openGraph: {
    title: "Pricing & Packages — VORWIK PMS",
    description: "Compare Starter, Pro, and Collection hotel PMS plans with direct sales onboarding.",
    url: "https://www.vorwik.com/pricing",
    type: "website",
  },
};

export default function PricingPage() {
  return <LivePricingClient />;
}

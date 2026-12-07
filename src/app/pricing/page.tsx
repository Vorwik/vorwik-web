import type { Metadata } from "next";
import { LivePricingClient } from "@/components/LivePricingClient";

export const metadata: Metadata = {
  title: "Starter, Pro & Enterprise Packages",
  description:
    "Compare VORWIK hotel PMS packages and talk directly with our team before activating billing.",
};

export default function PricingPage() {
  return <LivePricingClient />;
}

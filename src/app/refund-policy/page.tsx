import type { Metadata } from "next";
import { RefundPolicyPageClient } from "@/components/marketing/TrustPagesClient";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy (Draft) — VORWIK PMS",
  description:
    "Preliminary Refund and Cancellation Policy covering billing frequency, cancellation notice, refund eligibility, failed payments, and termination.",
  alternates: { canonical: "/refund-policy" },
  openGraph: {
    title: "Refund & Cancellation Policy (Preliminary Draft) — VORWIK PMS",
    description: "Clear billing, refund, and cancellation policy disclosures for VORWIK PMS.",
    url: "https://www.vorwik.com/refund-policy",
    type: "website",
  },
};

export default function RefundPolicyPage() {
  return <RefundPolicyPageClient />;
}

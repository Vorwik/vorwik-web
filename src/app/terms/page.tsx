import type { Metadata } from "next";
import { TermsPageClient } from "@/components/marketing/TrustPagesClient";

export const metadata: Metadata = {
  title: "Terms of Service (Draft) — VORWIK PMS",
  description:
    "Preliminary Terms of Service covering VORWIK PMS subscriptions, room limits, customer responsibilities, support scope, and liability.",
  alternates: { canonical: "/terms" },
  openGraph: {
    title: "Terms of Service (Preliminary Draft) — VORWIK PMS",
    description: "Clear early-stage service terms for VORWIK Hotel Management System.",
    url: "https://www.vorwik.com/terms",
    type: "website",
  },
};

export default function TermsPage() {
  return <TermsPageClient />;
}

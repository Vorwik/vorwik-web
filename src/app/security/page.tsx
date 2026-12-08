import type { Metadata } from "next";
import { SecurityPageClient } from "@/components/marketing/pages";

export const metadata: Metadata = {
  title: "Hotel Data Security & Access Controls",
  description:
    "Discover role-based access, multi-tenant data isolation, append-only audit trails, and zero raw card storage in VORWIK.",
  alternates: { canonical: "/security" },
  openGraph: {
    title: "Hotel Data Security — VORWIK",
    description: "Trust, accountability, and considered safeguards for hotel operations.",
    url: "https://www.vorwik.com/security",
    type: "website",
  },
};

export default function SecurityPage() {
  return <SecurityPageClient />;
}

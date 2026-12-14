import type { Metadata } from "next";
import { PrivacyPageClient } from "@/components/marketing/TrustPagesClient";

export const metadata: Metadata = {
  title: "Privacy Policy (Draft) — VORWIK PMS",
  description:
    "Preliminary Privacy Policy explaining what data VORWIK collects, how guest and hotel data is stored, third-party infrastructure, and deletion requests.",
  alternates: { canonical: "/privacy" },
  openGraph: {
    title: "Privacy Policy (Preliminary Draft) — VORWIK PMS",
    description: "Transparent data handling & privacy disclosures for VORWIK PMS.",
    url: "https://www.vorwik.com/privacy",
    type: "website",
  },
};

export default function PrivacyPage() {
  return <PrivacyPageClient />;
}

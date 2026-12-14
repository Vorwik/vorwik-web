import type { Metadata } from "next";
import { DataPolicyPageClient } from "@/components/marketing/TrustPagesClient";

export const metadata: Metadata = {
  title: "Data Processing & Customer Data Policy (Draft) — VORWIK PMS",
  description:
    "Preliminary policy detailing customer data ownership, multi-tenant isolation, OCR transient handling, retention, and deletion.",
  alternates: { canonical: "/data-policy" },
  openGraph: {
    title: "Data Processing & Customer Data Policy (Draft) — VORWIK PMS",
    description: "How VORWIK handles hospitality operational & guest data responsibly.",
    url: "https://www.vorwik.com/data-policy",
    type: "website",
  },
};

export default function DataPolicyPage() {
  return <DataPolicyPageClient />;
}

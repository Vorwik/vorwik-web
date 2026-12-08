import type { Metadata } from "next";
import { FeaturesPageClient } from "@/components/marketing/pages";

export const metadata: Metadata = {
  title: "Hotel Operations Features",
  description:
    "Connected reservations, front desk, housekeeping, guest folios, and analytics for modern independent hotels in VORWIK PMS.",
  alternates: { canonical: "/features" },
  openGraph: {
    title: "Hotel Operations Features — VORWIK",
    description: "Every hotel operation in one considered workspace.",
    url: "https://www.vorwik.com/features",
    type: "website",
  },
};

export default function FeaturesPage() {
  return <FeaturesPageClient />;
}

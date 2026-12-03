import type { Metadata } from "next";
import { FeaturesPageClient } from "@/components/marketing/pages";

export const metadata: Metadata = {
  title: "Hotel Operations Features",
  description:
    "Connected reservations, front desk, housekeeping, guest folios, and analytics for modern independent hotels.",
  openGraph: {
    title: "Hotel Operations Features — VORWIK",
    description: "Every hotel operation in one considered workspace.",
    type: "website",
  },
};

export default function FeaturesPage() {
  return <FeaturesPageClient />;
}

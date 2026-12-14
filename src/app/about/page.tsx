import type { Metadata } from "next";
import { AboutPageClient } from "@/components/marketing/TrustPagesClient";

export const metadata: Metadata = {
  title: "About VORWIK & Founder — Independent Hospitality Software",
  description:
    "Learn the story behind VORWIK PMS, founded and built by Sachini Gunasekara in Sri Lanka to give independent hotels transparent, practical property management software.",
  alternates: { canonical: "/about" },
  openGraph: {
    title: "About VORWIK & Founder — VORWIK PMS",
    description:
      "Built by Sachini Gunasekara (University of Moratuwa CSE) to serve independent hospitality businesses with honesty and direct support.",
    url: "https://www.vorwik.com/about",
    type: "website",
  },
};

export default function AboutPage() {
  return <AboutPageClient />;
}

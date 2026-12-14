import type { Metadata } from "next";
import { HomePageClient } from "@/components/marketing/pages";
import { faqs } from "@/lib/replica-landing-data";
import { buildPublicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/",
  absoluteTitle: "VORWIK — Cloud Hotel PMS, 0% Direct Booking & Boutique Hotel Software",
  description:
    "VORWIK (VORWIK PMS), founded by Sachini Gunasekara in Sri Lanka, is the all-in-one cloud Hotel PMS for independent hotels: reservations, direct booking website, two-way OTA iCal sync, In-Room QR Concierge, staff payroll, and live hotel P&L.",
  keywords: [
    "VORWIK",
    "VORWIK PMS",
    "VORWIK Hotel Management System",
    "Sachini Gunasekara",
    "independent hotel PMS",
    "boutique hotel software Sri Lanka",
    "direct hotel booking engine",
    "two-way iCal OTA sync",
  ],
});

const FAQ_JSONLD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map(([question, answer]) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: {
      "@type": "Answer",
      text: answer,
    },
  })),
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_JSONLD) }}
      />
      <HomePageClient />
    </>
  );
}

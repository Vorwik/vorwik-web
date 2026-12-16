import type { Metadata } from "next";
import { HomePageClient } from "@/components/marketing/pages";
import { faqs } from "@/lib/replica-landing-data";
import { buildPublicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/",
  absoluteTitle: "VORWIK PMS — Hotel Management System & 0% Direct Booking Engine",
  description:
    "VORWIK PMS, founded by Sachini Gunasekara, unifies cloud hotel reservations, 0% commission direct bookings, OTA iCal sync, QR concierge, payroll & live P&L.",
  keywords: [
    "VORWIK",
    "VORWIK PMS",
    "VORWIK Hotel Management System",
    "Sachini Gunasekara",
    "Sachini Gunasekara VORWIK",
    "independent hotel PMS",
    "boutique hotel software Sri Lanka",
    "commission-free direct booking engine",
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

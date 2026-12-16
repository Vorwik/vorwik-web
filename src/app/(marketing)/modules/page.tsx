import type { Metadata } from "next";
import { ModulesPageClient } from "@/components/marketing/pages";
import { buildBreadcrumbJsonLd, buildPublicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/modules",
  title: "Hotel PMS Modules — Reservations, Front Desk, Housekeeping & Folios",
  description:
    "Explore the connected operational modules inside VORWIK Hotel Management System: bookings, tape chart, housekeeping turnover, billing folios, and analytics.",
  keywords: ["VORWIK modules", "hotel tape chart", "hotel housekeeping software", "guest folio billing"],
});

const BREADCRUMB_JSONLD = buildBreadcrumbJsonLd([
  { name: "Home", path: "/" },
  { name: "Modules", path: "/modules" },
]);

export default function ModulesPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(BREADCRUMB_JSONLD) }}
      />
      <ModulesPageClient />
    </>
  );
}

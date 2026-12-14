import type { Metadata } from "next";
import { FeaturesPageClient } from "@/components/marketing/pages";
import { buildBreadcrumbJsonLd, buildPublicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/features",
  title: "Hotel Operations Features & Product Transparency",
  description:
    "Explore VORWIK PMS modules and live capability status (Available Now vs Limited Availability vs Planned): reservations, front desk, housekeeping, folios, iCal sync, and direct booking.",
  keywords: ["VORWIK features", "hotel PMS capabilities", "iCal hotel sync", "boutique hotel front desk"],
});

const BREADCRUMB_JSONLD = buildBreadcrumbJsonLd([
  { name: "Home", path: "/" },
  { name: "Features & Transparency", path: "/features" },
]);

export default function FeaturesPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(BREADCRUMB_JSONLD) }}
      />
      <FeaturesPageClient />
    </>
  );
}

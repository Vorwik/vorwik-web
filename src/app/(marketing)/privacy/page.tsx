import type { Metadata } from "next";
import { PrivacyPageClient } from "@/components/marketing/TrustPagesClient";
import { buildBreadcrumbJsonLd, buildPublicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/privacy",
  title: "Privacy Policy",
  description:
    "VORWIK PMS Privacy Policy covering account, hotel, and guest data collection, security practices, infrastructure categories, and data deletion requests.",
});

const BREADCRUMB_JSONLD = buildBreadcrumbJsonLd([
  { name: "Home", path: "/" },
  { name: "Privacy Policy", path: "/privacy" },
]);

export default function PrivacyPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(BREADCRUMB_JSONLD) }}
      />
      <PrivacyPageClient />
    </>
  );
}

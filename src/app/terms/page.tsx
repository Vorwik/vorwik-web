import type { Metadata } from "next";
import { TermsPageClient } from "@/components/marketing/TrustPagesClient";
import { buildBreadcrumbJsonLd, buildPublicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/terms",
  title: "Terms of Service (Preliminary Draft)",
  description:
    "Preliminary Terms of Service covering VORWIK PMS packages, room limits, customer responsibilities, support scope, and limitations of liability.",
});

const BREADCRUMB_JSONLD = buildBreadcrumbJsonLd([
  { name: "Home", path: "/" },
  { name: "Terms of Service", path: "/terms" },
]);

export default function TermsPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(BREADCRUMB_JSONLD) }}
      />
      <TermsPageClient />
    </>
  );
}

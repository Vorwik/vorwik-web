import type { Metadata } from "next";
import { RefundPolicyPageClient } from "@/components/marketing/TrustPagesClient";
import { buildBreadcrumbJsonLd, buildPublicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/refund-policy",
  title: "Refund & Cancellation Policy (Preliminary Draft)",
  description:
    "Preliminary Refund and Cancellation Policy covering billing frequency, cancellation notice, refund eligibility, failed payments, and termination.",
});

const BREADCRUMB_JSONLD = buildBreadcrumbJsonLd([
  { name: "Home", path: "/" },
  { name: "Refund & Cancellation Policy", path: "/refund-policy" },
]);

export default function RefundPolicyPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(BREADCRUMB_JSONLD) }}
      />
      <RefundPolicyPageClient />
    </>
  );
}

import type { Metadata } from "next";
import { DataPolicyPageClient } from "@/components/marketing/TrustPagesClient";
import { buildBreadcrumbJsonLd, buildPublicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/data-policy",
  title: "Data Processing & Customer Data Policy (Preliminary Draft)",
  description:
    "Preliminary policy detailing customer data ownership, multi-tenant PostgreSQL RLS isolation, transient OCR handling, retention, and deletion.",
});

const BREADCRUMB_JSONLD = buildBreadcrumbJsonLd([
  { name: "Home", path: "/" },
  { name: "Data Policy", path: "/data-policy" },
]);

export default function DataPolicyPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(BREADCRUMB_JSONLD) }}
      />
      <DataPolicyPageClient />
    </>
  );
}

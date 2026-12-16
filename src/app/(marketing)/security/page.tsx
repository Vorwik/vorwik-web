
import type { Metadata } from "next";
import { SecurityPageClient } from "@/components/marketing/pages";
import { buildBreadcrumbJsonLd, buildPublicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/security",
  title: "Trust & Security — Multi-Tenant Isolation, RBAC & Data Protection",
  description:
    "How VORWIK handles hospitality data protection: multi-tenant isolation, 7-role RBAC, transient ID OCR (never saved), and honest backup & infrastructure practices.",
  keywords: ["VORWIK security", "hotel PMS data protection", "multi-tenant hotel software", "ID OCR privacy"],
});

const BREADCRUMB_JSONLD = buildBreadcrumbJsonLd([
  { name: "Home", path: "/" },
  { name: "Trust & Security", path: "/security" },
]);

export default function SecurityPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(BREADCRUMB_JSONLD) }}
      />
      <SecurityPageClient />
    </>
  );
}

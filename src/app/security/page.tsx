import type { Metadata } from "next";
import { SecurityPageClient } from "@/components/marketing/pages";
import { buildBreadcrumbJsonLd, buildPublicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/security",
  title: "Trust & Security — Multi-Tenant Isolation, RBAC & Data Protection",
  description:
    "Verified security architecture of VORWIK PMS: PostgreSQL RLS isolation, Argon2id auth, 7-role RBAC, transient ID OCR (never stored), infrastructure stack, and honest backup status.",
  keywords: ["VORWIK security", "hotel PMS data protection", "PostgreSQL RLS hotel software", "ID OCR privacy"],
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

import type { Metadata } from "next";
import { ArchitecturePageClient } from "@/components/marketing/pages";
import { buildBreadcrumbJsonLd, buildPublicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/architecture",
  title: "Multi-Property Architecture & Tenant Isolation",
  description:
    "How VORWIK connects multiple independent hotels under one organization with PostgreSQL row-level isolation and unified portfolio reporting.",
  keywords: ["multi-property hotel PMS", "VORWIK architecture", "PostgreSQL RLS hospitality SaaS"],
});

const BREADCRUMB_JSONLD = buildBreadcrumbJsonLd([
  { name: "Home", path: "/" },
  { name: "Architecture", path: "/architecture" },
]);

export default function ArchitecturePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(BREADCRUMB_JSONLD) }}
      />
      <ArchitecturePageClient />
    </>
  );
}

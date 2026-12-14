import type { Metadata } from "next";
import { PrivacyPageClient } from "@/components/marketing/TrustPagesClient";
import { buildBreadcrumbJsonLd, buildPublicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/privacy",
  title: "Privacy Policy (Preliminary Draft)",
  description:
    "Preliminary Privacy Policy explaining what data VORWIK PMS collects, how guest and hotel information is handled, third-party infrastructure, and deletion requests.",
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

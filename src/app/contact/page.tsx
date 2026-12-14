import type { Metadata } from "next";
import { Suspense } from "react";
import { ContactPageClient } from "@/components/marketing/OnboardingContactClient";
import { buildBreadcrumbJsonLd, buildPublicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/contact",
  title: "Contact Sales, Demo, Technical Support & Security",
  description:
    "Contact VORWIK founder Sachini Gunasekara directly for live PMS demonstrations, sales pricing, hotel technical support, or security enquiries.",
  keywords: ["contact VORWIK", "VORWIK PMS demo", "Sachini Gunasekara contact", "hotel PMS support"],
});

const BREADCRUMB_JSONLD = buildBreadcrumbJsonLd([
  { name: "Home", path: "/" },
  { name: "Contact", path: "/contact" },
]);

export default function ContactPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(BREADCRUMB_JSONLD) }}
      />
      <Suspense fallback={null}>
        <ContactPageClient />
      </Suspense>
    </>
  );
}

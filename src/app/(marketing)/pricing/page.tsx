import type { Metadata } from "next";
import { LivePricingClient } from "@/components/LivePricingClient";
import { buildBreadcrumbJsonLd, buildPublicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/pricing",
  title: "Starter, Pro & Collection Pricing",
  description:
    "Compare VORWIK PMS Starter, Pro, and Collection packages — transparent monthly licensing tailored to independent hotels with 0% VORWIK booking commission.",
  keywords: ["VORWIK pricing", "hotel PMS pricing", "Starter Pro hotel software", "commission-free booking engine price"],
});

const BREADCRUMB_JSONLD = buildBreadcrumbJsonLd([
  { name: "Home", path: "/" },
  { name: "Pricing", path: "/pricing" },
]);

export default function PricingPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(BREADCRUMB_JSONLD) }}
      />
      <LivePricingClient />
    </>
  );
}

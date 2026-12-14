import type { Metadata } from "next";
import { QuotationTemplateClient } from "@/components/marketing/QuotationTemplateClient";
import { buildBreadcrumbJsonLd, buildPublicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/quotation-template",
  title: "Customer Quotation & Draft Service Agreement Template",
  description:
    "Printable customer quotation and draft agreement template for VORWIK PMS detailing included vs excluded capabilities, room caps, pricing, and cancellation terms.",
  keywords: ["VORWIK quotation", "hotel software agreement template"],
});

const BREADCRUMB_JSONLD = buildBreadcrumbJsonLd([
  { name: "Home", path: "/" },
  { name: "Quotation Template", path: "/quotation-template" },
]);

export default function QuotationTemplatePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(BREADCRUMB_JSONLD) }}
      />
      <QuotationTemplateClient />
    </>
  );
}

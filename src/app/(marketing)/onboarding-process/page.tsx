import type { Metadata } from "next";
import { OnboardingProcessPageClient } from "@/components/marketing/OnboardingContactClient";
import { buildBreadcrumbJsonLd, buildPublicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/onboarding-process",
  title: "Customer Onboarding Process & Go-Live Checklist",
  description:
    "How VORWIK PMS onboarding works step by step: from initial enquiry and live demo to quotation, single-use setup link activation, staff training, and go-live support.",
  keywords: ["VORWIK onboarding", "hotel PMS setup guide", "hotel go-live checklist"],
});

const BREADCRUMB_JSONLD = buildBreadcrumbJsonLd([
  { name: "Home", path: "/" },
  { name: "Onboarding Process", path: "/onboarding-process" },
]);

export default function OnboardingProcessPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(BREADCRUMB_JSONLD) }}
      />
      <OnboardingProcessPageClient />
    </>
  );
}

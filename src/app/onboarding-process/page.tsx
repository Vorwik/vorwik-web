import type { Metadata } from "next";
import { OnboardingProcessPageClient } from "@/components/marketing/OnboardingContactClient";

export const metadata: Metadata = {
  title: "Customer Onboarding Process & Go-Live Checklist — VORWIK PMS",
  description:
    "Understand every step from your first enquiry and live walkthrough to property setup, staff training, and go-live support with VORWIK PMS.",
  alternates: { canonical: "/onboarding-process" },
  openGraph: {
    title: "Customer Onboarding Process — VORWIK PMS",
    description: "8 transparent stages and a practical go-live checklist for hotels joining VORWIK.",
    url: "https://www.vorwik.com/onboarding-process",
    type: "website",
  },
};

export default function OnboardingProcessPage() {
  return <OnboardingProcessPageClient />;
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { ContactPageClient } from "@/components/marketing/OnboardingContactClient";

export const metadata: Metadata = {
  title: "Contact Sales, Demo, Technical Support & Security — VORWIK PMS",
  description:
    "Reach VORWIK founder & developer directly for product demonstrations, sales pricing, hotel technical support, or security enquiries.",
  alternates: { canonical: "/contact" },
  openGraph: {
    title: "Contact VORWIK PMS",
    description: "Direct sales, live demo scheduling, technical support, and security reporting.",
    url: "https://www.vorwik.com/contact",
    type: "website",
  },
};

export default function ContactPage() {
  return (
    <Suspense fallback={null}>
      <ContactPageClient />
    </Suspense>
  );
}

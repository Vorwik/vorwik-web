import type { Metadata } from "next";
import { QuotationTemplateClient } from "@/components/marketing/QuotationTemplateClient";

export const metadata: Metadata = {
  title: "Customer Quotation & Service Agreement Template — VORWIK PMS",
  description:
    "Transparent downloadable & printable VORWIK PMS customer quotation and preliminary service agreement template for independent hotels.",
  alternates: { canonical: "/quotation-template" },
  openGraph: {
    title: "Quotation & Draft Service Agreement — VORWIK PMS",
    description: "Clear package scope, room limits, exclusions, pricing, and cancellation terms.",
    url: "https://www.vorwik.com/quotation-template",
    type: "website",
  },
};

export default function QuotationTemplatePage() {
  return <QuotationTemplateClient />;
}

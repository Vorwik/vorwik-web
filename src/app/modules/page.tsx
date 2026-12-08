import type { Metadata } from "next";
import { ModulesPageClient } from "@/components/marketing/pages";

export const metadata: Metadata = {
  title: "Six Connected PMS Modules",
  description:
    "Explore reservations, front desk operations, housekeeping, billing, guest CRM, and hotel reports in VORWIK.",
  alternates: { canonical: "/modules" },
  openGraph: {
    title: "Six Connected PMS Modules — VORWIK",
    description: "Six connected modules. One reliable hotel workspace.",
    url: "https://www.vorwik.com/modules",
    type: "website",
  },
};

export default function ModulesPage() {
  return <ModulesPageClient />;
}

import type { Metadata } from "next";
import { ModulesPageClient } from "@/components/marketing/pages";

export const metadata: Metadata = {
  title: "Six Connected PMS Modules",
  description:
    "Explore reservations, front desk operations, housekeeping, billing, guest CRM, and hotel reports in VORWIK.",
  openGraph: {
    title: "Six Connected PMS Modules — VORWIK",
    description: "Six connected modules. One reliable hotel workspace.",
    type: "website",
  },
};

export default function ModulesPage() {
  return <ModulesPageClient />;
}

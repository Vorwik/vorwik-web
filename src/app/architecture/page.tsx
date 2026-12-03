import type { Metadata } from "next";
import { ArchitecturePageClient } from "@/components/marketing/pages";

export const metadata: Metadata = {
  title: "Multi-Property Architecture",
  description:
    "A consistent multi-property hotel workspace with isolated tenant data, shared guest recognition, and portfolio analytics.",
  openGraph: {
    title: "Multi-Property Architecture — VORWIK",
    description: "Property-level precision. Collection-wide clarity.",
    type: "website",
    images: ["/images/vorwik-hotel.jpg"],
  },
};

export default function ArchitecturePage() {
  return <ArchitecturePageClient />;
}

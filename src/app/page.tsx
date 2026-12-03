import type { Metadata } from "next";
import { HomePageClient } from "@/components/marketing/pages";

export const metadata: Metadata = {
  title: {
    absolute: "VORWIK — Calm, reliable operations for modern hotels",
  },
  description:
    "Unify reservations, front desk, housekeeping, guest folios, and multi-property analytics in one considered hotel management workspace.",
  openGraph: {
    title: "VORWIK — Calm, reliable operations for modern hotels",
    description:
      "One considered property management workspace for boutique hotels and independent collections.",
    type: "website",
    images: ["/images/vorwik-hotel.jpg"],
  },
};

export default function HomePage() {
  return <HomePageClient />;
}

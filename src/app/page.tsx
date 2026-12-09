import type { Metadata } from "next";
import { HomePageClient } from "@/components/marketing/pages";

export const metadata: Metadata = {
  title: {
    absolute: "VORWIK — Cloud Hotel PMS, 0% Direct Booking & Boutique Hotel Software",
  },
  description:
    "VORWIK is the all-in-one cloud Hotel PMS for boutique and independent hotels: reservations, 0% commission direct booking websites, two-way OTA iCal sync, In-Room QR Concierge, staff payroll, and live hotel P&L.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "VORWIK — Cloud Hotel PMS, 0% Direct Booking & Boutique Hotel Software",
    description:
      "All-in-one cloud Hotel PMS for boutique & independent hotels: reservations, 0% direct booking websites, OTA sync, QR concierge, payroll & live P&L.",
    url: "https://www.vorwik.com/",
    type: "website",
    images: ["/images/vorwik-hotel.jpg"],
  },
};

export default function HomePage() {
  return <HomePageClient />;
}

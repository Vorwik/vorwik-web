import type { Metadata } from "next";
import { HomePageClient } from "@/components/marketing/pages";

export const metadata: Metadata = {
  title: {
    absolute: "VORWIK — Hotel PMS, Direct Booking Engine & Boutique Hotel Software",
  },
  description:
    "VORWIK (VORWIK PMS) unifies reservations, 0% commission direct bookings, boutique hotel websites, OTA iCal sync, QR concierge, staff payroll, and live hotel P&L.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "VORWIK — Hotel PMS, Direct Booking Engine & Boutique Hotel Software",
    description:
      "One modern property management workspace for boutique hotels and independent collections. Start your 14-day free Pro trial.",
    url: "https://www.vorwik.com/",
    type: "website",
    images: ["/images/vorwik-hotel.jpg"],
  },
};

export default function HomePage() {
  return <HomePageClient />;
}

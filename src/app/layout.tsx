import type { Metadata } from "next";
import "./globals.css";
import { BackendProvider } from "@/components/BackendProvider";
import { AppShell } from "@/components/AppShell";
import { WebAnalyticsTracker } from "@/components/WebAnalyticsTracker";
import { WhatsAppSendModal } from "@/components/WhatsAppSendModal";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

const RAW_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.vorwik.com").replace(/\/+$/, "");
const SITE_URL = RAW_SITE_URL === "https://vorwik.com" ? "https://www.vorwik.com" : RAW_SITE_URL;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "VORWIK — Hotel PMS, Direct Booking Engine & Boutique Hotel Software",
    template: "%s — VORWIK",
  },
  description:
    "VORWIK (VORWIK PMS) is the modern cloud hotel operating system: reservations, 0% commission direct booking website builder, two-way OTA iCal sync, In-Room QR Concierge, staff payroll, and live hotel P&L. Start with a 14-day free Pro trial.",
  applicationName: "VORWIK PMS",
  keywords: [
    "VORWIK",
    "VORWIK PMS",
    "Vorwik hotel software",
    "boutique hotel PMS",
    "commission-free direct booking engine",
    "hotel property management system",
    "OTA iCal channel manager",
    "hotel payroll and P&L software",
  ],
  authors: [{ name: "VORWIK", url: SITE_URL }],
  creator: "VORWIK",
  publisher: "VORWIK",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    siteName: "VORWIK",
    url: SITE_URL,
    title: "VORWIK — Hotel PMS, Direct Booking Engine & Boutique Hotel Software",
    description:
      "Unify reservations, 0% direct bookings, boutique hotel websites, OTA iCal sync, QR concierge, and live hotel P&L in VORWIK PMS.",
    images: [
      {
        url: "/images/vorwik-hotel.jpg",
        width: 1200,
        height: 630,
        alt: "VORWIK PMS — Modern Hotel Management & Direct Booking Workspace",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "VORWIK — Hotel PMS & 0% Direct Booking Engine",
    description:
      "Modern property management, boutique website builder, OTA sync, and live P&L for independent hotels. 14-day free Pro trial.",
    images: ["/images/vorwik-hotel.jpg"],
  },
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png", sizes: "256x256" },
      { url: "/favicon.ico", sizes: "any" },
      { url: "/vorwik-logo.png", type: "image/png", sizes: "512x512" },
    ],
    shortcut: "/favicon.png",
    apple: "/apple-icon.png",
  },
};

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "VORWIK",
      alternateName: ["VORWIK PMS", "Vorwik"],
      url: SITE_URL,
      logo: `${SITE_URL}/vorwik-logo.png`,
      sameAs: ["https://github.com/Vorwik"],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "VORWIK",
      alternateName: "VORWIK PMS",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "SoftwareApplication",
      name: "VORWIK PMS",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web, iOS, Android",
      url: SITE_URL,
      description:
        "Cloud-native hotel property management system with 0% commission direct booking engine, boutique hotel website builder, two-way OTA iCal sync, In-Room QR Concierge, staff payroll, and live hotel P&L.",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
          rel="stylesheet"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
        />
      </head>
      <body className="bg-light-surface text-light-on-surface antialiased font-body">
        <BackendProvider>
          <WebAnalyticsTracker />
          <WhatsAppSendModal />
          <AppShell>{children}</AppShell>
        </BackendProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import React from "react";
import { BackendProvider } from "@/components/BackendProvider";
import { AppShell } from "@/components/AppShell";
import { WebAnalyticsTracker } from "@/components/WebAnalyticsTracker";
import { WhatsAppSendModal } from "@/components/WhatsAppSendModal";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

const RAW_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.vorwik.com").replace(/\/+$/, "");
const SITE_URL = RAW_SITE_URL === "https://vorwik.com" ? "https://www.vorwik.com" : RAW_SITE_URL;

export const SHARED_ROOT_METADATA: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "VORWIK — Hotel PMS, Direct Booking Engine & Boutique Hotel Software",
    template: "%s — VORWIK",
  },
  description:
    "VORWIK (VORWIK PMS) is the modern cloud hotel operating system: reservations, 0% commission direct booking website builder, two-way OTA iCal sync, In-Room QR Concierge, staff payroll, and live hotel P&L.",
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
  authors: [
    { name: "Sachini Gunasekara", url: `${SITE_URL}/about` },
    { name: "VORWIK", url: SITE_URL },
  ],
  creator: "Sachini Gunasekara",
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
      "Modern property management, boutique website builder, OTA sync, and live P&L for independent hotels.",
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
      "@type": "Person",
      "@id": `${SITE_URL}/about#founder`,
      name: "Sachini Gunasekara",
      givenName: "Sachini",
      familyName: "Gunasekara",
      alternateName: ["Sachini Gunasekara VORWIK", "Sachini Gunasekara UoM"],
      jobTitle: "Founder & Lead Software Engineer",
      description:
        "Founder and lead software engineer of VORWIK Hotel Management System (VORWIK PMS), and Computer Science and Engineering undergraduate at the University of Moratuwa, Sri Lanka.",
      url: `${SITE_URL}/about`,
      mainEntityOfPage: `${SITE_URL}/about`,
      nationality: { "@type": "Country", name: "Sri Lanka" },
      homeLocation: { "@type": "Place", name: "Sri Lanka" },
      alumniOf: {
        "@type": "CollegeOrUniversity",
        name: "University of Moratuwa",
        sameAs: "https://uom.lk",
      },
      affiliation: {
        "@type": "CollegeOrUniversity",
        name: "University of Moratuwa",
      },
      founderOf: { "@id": `${SITE_URL}/#organization` },
      worksFor: { "@id": `${SITE_URL}/#organization` },
      sameAs: [
        `${SITE_URL}/about`,
        "https://github.com/scriptspectra",
        "https://github.com/Vorwik",
        "https://www.producthunt.com/products/vorwik-pms",
      ],
      knowsAbout: [
        "Hotel Property Management Systems",
        "Direct Hotel Booking Engines",
        "Hospitality Operations Software",
        "Multi-Tenant SaaS Architecture",
        "Full-Stack Software Engineering",
      ],
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "VORWIK",
      alternateName: ["VORWIK PMS", "VORWIK Hotel Management System", "Vorwik"],
      slogan: "Hospitality, Reimagined.",
      disambiguatingDescription:
        "VORWIK (vorwik.com) is a cloud Hotel Property Management System (PMS), 0% commission direct booking engine, and AI hospitality platform built for independent hotels—unrelated to Vorwerk household appliances.",
      url: SITE_URL,
      logo: `${SITE_URL}/vorwik-logo.png`,
      foundingLocation: { "@type": "Place", name: "Sri Lanka" },
      founder: { "@id": `${SITE_URL}/about#founder` },
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "sales and customer support",
        email: "vorwiktechnical@gmail.com",
        url: `${SITE_URL}/contact`,
      },
      sameAs: [
        "https://github.com/Vorwik",
        "https://www.producthunt.com/products/vorwik-pms",
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "VORWIK",
      alternateName: ["VORWIK PMS", "VORWIK Hotel Management System"],
      publisher: { "@id": `${SITE_URL}/#organization` },
      creator: { "@id": `${SITE_URL}/about#founder` },
    },
    {
      "@type": "SoftwareApplication",
      name: "VORWIK PMS",
      alternateName: "VORWIK Hotel Management System",
      applicationCategory: "BusinessApplication",
      applicationSubCategory: "Hotel Property Management System (PMS)",
      operatingSystem: "Web, iOS, Android",
      url: SITE_URL,
      description:
        "Cloud hotel property management system (PMS) founded by Sachini Gunasekara featuring a 0% VORWIK-commission direct booking engine, visual tape chart, two-way OTA iCal sync, In-Room QR Concierge, staff payroll, and live hotel P&L.",
      featureList: [
        "Visual Room Tape Chart & Reservations Calendar",
        "0% Commission Direct Hotel Booking Website",
        "Two-Way OTA Calendar Sync (iCal)",
        "AI Passport & National ID OCR Check-In",
        "In-Room Digital QR Concierge & Buffet Voting",
        "Multi-Window Guest & Corporate Split Folios",
        "Night Audit, Staff Payroll & Live Hotel P&L",
      ],
      publisher: { "@id": `${SITE_URL}/#organization` },
      author: { "@id": `${SITE_URL}/about#founder` },
      creator: { "@id": `${SITE_URL}/about#founder` },
    },
  ],
};

export function RootDocument({
  children,
  includeMarketingTrackers,
}: {
  children: React.ReactNode;
  includeMarketingTrackers: boolean;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
          rel="stylesheet"
        />
        {includeMarketingTrackers && (
          <>
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
            />
            {/* Meta Pixel Code — strictly restricted to public marketing routes only (autoConfig disabled to prevent form scraping) */}
            <script
              dangerouslySetInnerHTML={{
                __html: `!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('set', 'autoConfig', false, '1126782333770120');
fbq('init', '1126782333770120');
fbq('track', 'PageView');`,
              }}
            />
          </>
        )}
      </head>
      <body className="bg-light-surface text-light-on-surface antialiased font-body">
        <BackendProvider>
          {includeMarketingTrackers && <WebAnalyticsTracker />}
          <WhatsAppSendModal />
          <AppShell>{children}</AppShell>
        </BackendProvider>
        {includeMarketingTrackers && (
          <>
            <Analytics />
            <SpeedInsights />
            <noscript>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                height="1"
                width="1"
                style={{ display: "none" }}
                alt=""
                src="https://www.facebook.com/tr?id=1126782333770120&ev=PageView&noscript=1"
              />
            </noscript>
          </>
        )}
      </body>
    </html>
  );
}

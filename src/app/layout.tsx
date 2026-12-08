import type { Metadata } from "next";
import "./globals.css";
import { BackendProvider } from "@/components/BackendProvider";
import { AppShell } from "@/components/AppShell";
import { WebAnalyticsTracker } from "@/components/WebAnalyticsTracker";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://vorwik.com"),
  title: {
    default: "VORWIK — Calm, reliable operations for modern hotels",
    template: "%s — VORWIK",
  },
  description:
    "Unify reservations, front desk, housekeeping, guest folios, and multi-property analytics in one considered hotel management workspace.",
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
      </head>
      <body className="bg-light-surface text-light-on-surface antialiased font-body">
        <BackendProvider>
          <WebAnalyticsTracker />
          <AppShell>{children}</AppShell>
        </BackendProvider>
      </body>
    </html>
  );
}

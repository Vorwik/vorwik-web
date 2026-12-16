import type { Metadata } from "next";
import "../globals.css";
import { RootDocument, SHARED_ROOT_METADATA } from "@/components/RootDocument";

export const metadata: Metadata = SHARED_ROOT_METADATA;

export default function PortalRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <RootDocument includeMarketingTrackers={false}>{children}</RootDocument>;
}

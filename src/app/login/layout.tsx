import type { Metadata } from "next";
import { buildPublicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/login",
  title: "Sign In to Hotel Workspace",
  description:
    "Sign in to your VORWIK PMS hotel workspace with your work email, single-use onboarding setup link, or Frontline Staff Kiosk PIN.",
  noindex: true,
});

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}

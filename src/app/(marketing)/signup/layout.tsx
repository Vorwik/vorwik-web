import type { Metadata } from "next";
import { buildPublicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/signup",
  title: "Request Hotel Access & Registration",
  description:
    "Register your independent hotel or boutique property for VORWIK PMS. Submit property details for a tailored quotation and guided workspace activation.",
});

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return children;
}

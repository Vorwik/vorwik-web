import type { Metadata } from "next";
import { AboutPageClient } from "@/components/marketing/TrustPagesClient";
import { buildBreadcrumbJsonLd, buildPublicPageMetadata, SITE_URL } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/about",
  title: "About VORWIK & Founder Sachini Gunasekara — Hotel PMS Developer",
  description:
    "Meet Sachini Gunasekara (Computer Science & Engineering undergraduate, University of Moratuwa, Sri Lanka), founder and developer of VORWIK PMS — transparent hotel management software for independent hotels.",
  keywords: [
    "Sachini Gunasekara",
    "Sachini Gunasekara VORWIK",
    "Sachini Gunasekara University of Moratuwa",
    "Sachini Gunasekara Sri Lanka developer",
    "VORWIK PMS founder",
    "About VORWIK",
  ],
});

const ABOUT_JSONLD = {
  "@context": "https://schema.org",
  "@graph": [
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "About VORWIK & Founder", path: "/about" },
    ]),
    {
      "@type": "ProfilePage",
      "@id": `${SITE_URL}/about#profilepage`,
      url: `${SITE_URL}/about`,
      name: "About VORWIK & Founder Sachini Gunasekara",
      dateModified: "2026-12-14",
      mainEntity: {
        "@type": "Person",
        "@id": `${SITE_URL}/about#founder`,
        name: "Sachini Gunasekara",
        jobTitle: "Founder & Software Developer",
        description:
          "Independent hospitality software developer in Sri Lanka and Computer Science & Engineering undergraduate at the University of Moratuwa. Creator of VORWIK Hotel Management System (VORWIK PMS).",
        url: `${SITE_URL}/about`,
        affiliation: {
          "@type": "CollegeOrUniversity",
          name: "University of Moratuwa",
        },
        worksFor: { "@id": `${SITE_URL}/#organization` },
      },
    },
  ],
};

export default function AboutPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ABOUT_JSONLD) }}
      />
      <AboutPageClient />
    </>
  );
}

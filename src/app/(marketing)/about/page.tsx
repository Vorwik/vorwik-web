import type { Metadata } from "next";
import { AboutPageClient } from "@/components/marketing/TrustPagesClient";
import { buildBreadcrumbJsonLd, buildPublicPageMetadata, SITE_URL } from "@/lib/seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: "/about",
  absoluteTitle: "Sachini Gunasekara — Founder of VORWIK Hotel PMS",
  description:
    "Sachini Gunasekara is the founder and lead software engineer of VORWIK PMS (vorwik.com), an independent cloud hotel management system built in Sri Lanka (University of Moratuwa).",
  keywords: [
    "Sachini Gunasekara",
    "Sachini Gunasekara VORWIK",
    "Sachini Gunasekara University of Moratuwa",
    "Sachini Gunasekara software engineer",
    "VORWIK PMS founder",
    "About VORWIK",
  ],
});

const ABOUT_JSONLD = {
  "@context": "https://schema.org",
  "@graph": [
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Sachini Gunasekara — About VORWIK", path: "/about" },
    ]),
    {
      "@type": "ProfilePage",
      "@id": `${SITE_URL}/about#profilepage`,
      url: `${SITE_URL}/about`,
      name: "Sachini Gunasekara — Founder of VORWIK Hotel PMS",
      dateModified: "2026-12-15",
      mainEntity: {
        "@type": "Person",
        "@id": `${SITE_URL}/about#founder`,
        name: "Sachini Gunasekara",
        givenName: "Sachini",
        familyName: "Gunasekara",
        jobTitle: "Founder & Lead Software Engineer",
        description:
          "Hospitality software engineer in Sri Lanka and Computer Science & Engineering undergraduate at the University of Moratuwa. Founder and architect of VORWIK Hotel Management System (VORWIK PMS).",
        url: `${SITE_URL}/about`,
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

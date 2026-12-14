import type { Metadata } from "next";

const RAW_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.vorwik.com").replace(/\/+$/, "");
export const SITE_URL = RAW_SITE_URL === "https://vorwik.com" ? "https://www.vorwik.com" : RAW_SITE_URL;

export function buildPublicPageMetadata(opts: {
  path: string;
  title?: string;
  absoluteTitle?: string;
  description: string;
  keywords?: string[];
  noindex?: boolean;
}): Metadata {
  const canonical = opts.path.startsWith("/") ? opts.path : `/${opts.path}`;
  const fullUrl = canonical === "/" ? `${SITE_URL}/` : `${SITE_URL}${canonical}`;
  const ogTitle = opts.absoluteTitle || `${opts.title || "VORWIK"} — VORWIK`;

  return {
    title: opts.absoluteTitle ? { absolute: opts.absoluteTitle } : (opts.title || "VORWIK"),
    description: opts.description,
    keywords: opts.keywords,
    alternates: { canonical },
    robots: opts.noindex
      ? { index: false, follow: false }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
          },
        },
    openGraph: {
      type: "website",
      siteName: "VORWIK",
      url: fullUrl,
      title: ogTitle,
      description: opts.description,
      images: [
        {
          url: "/images/vorwik-hotel.jpg",
          width: 1200,
          height: 630,
          alt: `${ogTitle}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: opts.description,
      images: ["/images/vorwik-hotel.jpg"],
    },
  };
}

export const NOINDEX_METADATA: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export function buildBreadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.path === "/" ? `${SITE_URL}/` : `${SITE_URL}${item.path}`,
    })),
  };
}

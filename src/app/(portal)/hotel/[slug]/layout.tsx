import type { Metadata } from "next";
import { API_BASE_URL } from "@/lib/api";
import { SITE_URL } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const res = await fetch(`${API_BASE_URL}/public/hotels/${encodeURIComponent(slug)}`, {
      next: { revalidate: 300 },
    });
    if (res.ok) {
      const data = await res.json();
      const name = String(data?.name || slug);
      const city = String(data?.city || "");
      const desc =
        String(data?.tagline || "").trim() ||
        `Book direct at ${name}${city ? ` in ${city}` : ""} with instant room availability and 0% booking commission via VORWIK PMS.`;
      return {
        title: `${name} — Direct Reservations`,
        description: desc,
        alternates: { canonical: `/hotel/${slug}` },
        openGraph: {
          title: `${name} — Direct Hotel Booking`,
          description: desc,
          url: `${SITE_URL}/hotel/${slug}`,
          type: "website",
        },
      };
    }
  } catch {
    // fallback cleanly
  }
  return {
    title: "Direct Hotel Booking — VORWIK",
    description: "Book directly with this independent property powered by VORWIK PMS.",
    alternates: { canonical: `/hotel/${slug}` },
  };
}

export default function PublicHotelLayout({ children }: { children: React.ReactNode }) {
  return children;
}

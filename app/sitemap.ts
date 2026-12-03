import { getArticles, getFreeResources, getServices, getSiteVisualConfig } from "@/lib/content";

const BASE = process.env.SITE_BASE_URL?.replace(/\/$/, "") || "https://www.raizviva.mx";

function day(ms: number): string {
  return new Date(ms).toISOString().split("T")[0];
}

export const dynamic = "force-dynamic";

export default function sitemap() {
  const lastmod = day(Date.now());
  const visual = getSiteVisualConfig();

  const staticPages = [
    { url: "", priority: 1 },
    ...(visual.sections.services ? [{ url: "/servicios", priority: 0.9 }] : []),
    ...(visual.sections.about ? [{ url: "/nosotros", priority: 0.7 }] : []),
    { url: "/contacto", priority: 0.7 },
    ...(visual.sections.booking ? [{ url: "/agendar", priority: 0.8 }] : []),
    ...(visual.sections.gratis ? [{ url: "/gratis", priority: 0.7 }] : []),
    ...(visual.sections.aprende ? [{ url: "/aprende", priority: 0.7 }] : []),
    { url: "/privacidad", priority: 0.3 },
  ];

  const services = visual.sections.services ? getServices() : [];
  const freeResources = visual.sections.gratis ? getFreeResources() : [];
  const articles = visual.sections.aprende ? getArticles() : [];

  return [
    ...staticPages.map((p) => ({
      url: `${BASE}${p.url}`,
      lastmod,
      changeFrequency: "weekly" as const,
      priority: p.priority,
    })),
    ...services.map((s) => ({
      url: `${BASE}/servicios/${s.slug}`,
      lastmod: day(s.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...freeResources.map((r) => ({
      url: `${BASE}/gratis/${r.slug}`,
      lastmod: day(r.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
    ...articles.map((a) => ({
      url: `${BASE}/aprende/${a.slug}`,
      lastmod: day(a.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
  ];
}

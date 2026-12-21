import type { MetadataRoute } from "next";
import { listPublicContent } from "@/lib/content";
import { listPublicCourses } from "@/lib/lms";
import { listVisibleServices } from "@/lib/services";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (process.env.APP_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(
    /\/$/,
    "",
  );
  const now = new Date();
  const services = listVisibleServices();
  const courses = listPublicCourses();
  const actividades = listPublicContent("actividad");
  const bienestar = listPublicContent("preventivo");

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, priority: 1 },
    { url: `${baseUrl}/servicios`, lastModified: now, priority: 0.9 },
    { url: `${baseUrl}/cursos`, lastModified: now, priority: 0.9 },
    { url: `${baseUrl}/actividades`, lastModified: now, priority: 0.8 },
    { url: `${baseUrl}/bienestar`, lastModified: now, priority: 0.8 },
    { url: `${baseUrl}/agendar`, lastModified: now, priority: 0.9 },
    { url: `${baseUrl}/nosotros`, lastModified: now, priority: 0.7 },
    { url: `${baseUrl}/contacto`, lastModified: now, priority: 0.8 },
    { url: `${baseUrl}/privacidad`, lastModified: now, priority: 0.3 },
  ];

  const serviceRoutes: MetadataRoute.Sitemap = services.map((svc) => ({
    url: `${baseUrl}/servicios/${svc.slug}`,
    lastModified: now,
    priority: 0.8,
  }));

  const courseRoutes: MetadataRoute.Sitemap = courses.map((course) => ({
    url: `${baseUrl}/cursos/${course.slug}`,
    lastModified: new Date(course.updatedAt || course.publishedAt || now.getTime()),
    priority: 0.8,
  }));

  const actividadRoutes: MetadataRoute.Sitemap = actividades.map((item) => ({
    url: `${baseUrl}/actividades/${item.slug}`,
    lastModified: new Date(item.updatedAt || item.publishedAt || now.getTime()),
    priority: 0.7,
  }));

  const bienestarRoutes: MetadataRoute.Sitemap = bienestar.map((item) => ({
    url: `${baseUrl}/bienestar/${item.slug}`,
    lastModified: new Date(item.updatedAt || item.publishedAt || now.getTime()),
    priority: 0.7,
  }));

  return [...staticRoutes, ...serviceRoutes, ...courseRoutes, ...actividadRoutes, ...bienestarRoutes];
}

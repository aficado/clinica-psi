import { getDb } from "@/lib/db";
import { DEFAULT_TIME_ZONE, safeTimeZone } from "@/lib/tz";
import { sanitizeMapEmbedUrl, slugify } from "@/lib/utils";

export const RESERVED_DIRECT_ACCESS_SLUGS = new Set([
  "admin",
  "agendar",
  "servicios",
  "actividades",
  "bienestar",
  "contacto",
  "nosotros",
  "privacidad",
  "mi-cita",
  "api",
  "aula",
  "cursos",
  "robots.txt",
  "sitemap.xml",
  "images",
  "favicon.ico",
  "favicon.svg",
  "_next",
]);

export function validateDirectAccessSlug(
  raw: string,
): { ok: true; slug: string } | { ok: false; error: string } {
  const cleaned = raw.trim().replace(/^\/+|\/+$/g, "");
  if (RESERVED_DIRECT_ACCESS_SLUGS.has(cleaned.toLowerCase())) {
    return {
      ok: false,
      error: `La ruta "/${cleaned}" está reservada por el sistema. Elige otro nombre.`,
    };
  }
  const slug = slugify(cleaned);
  if (slug.length < 3 || slug.length > 48) {
    return {
      ok: false,
      error: "La ruta del acceso directo debe tener entre 3 y 48 caracteres (letras, números o guiones).",
    };
  }
  if (RESERVED_DIRECT_ACCESS_SLUGS.has(slug)) {
    return {
      ok: false,
      error: `La ruta "/${slug}" está reservada por el sistema. Elige otro nombre.`,
    };
  }
  return { ok: true, slug };
}

export interface SiteProfile {
  brandName: string;
  professionalName: string;
  professionalRole: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  aboutBio: string;
  aboutImageUrl: string;
  credentials: string[];
  whatsappNumber: string;
  whatsappDisplay: string;
  contactEmail: string;
  address: string;
  city: string;
  hoursText: string;
  mapQuery: string;
  mapEmbedUrl: string;
  instagramUrl: string;
  facebookUrl: string;
  bookingEnabled: boolean;
  bookingWindowDays: number;
  cancelCutoffHours: number;
  timeZone: string;
  notifyEmail: string;
  directAccessSlug: string;
  directAccessTitle: string;
  directAccessSubtitle: string;
}

const DEFAULT_PROFILE: SiteProfile = {
  brandName: "Raíz Viva",
  professionalName: "Dra. Valeria Mendoza",
  professionalRole: "Psicóloga clínica · Terapia individual y de pareja",
  tagline: "Atención psicológica y bienestar integral presencial y en línea.",
  heroTitle: "Un espacio tranquilo y profesional para cuidar tu salud emocional",
  heroSubtitle:
    "Acompañamiento terapéutico basado en evidencia, adaptado a tu ritmo. Sesiones presenciales y en línea sin trámites complicados.",
  heroImageUrl: "/images/hero.svg",
  aboutBio:
    "Trabajo con un enfoque integrativo y cercano, orientado a darte herramientas concretas para manejar la ansiedad, el estrés laboral y los procesos de cambio personal.",
  aboutImageUrl: "/images/avatar.svg",
  credentials: [
    "Licenciatura en Psicología Clínica",
    "Maestría en Terapia Cognitivo-Conductual",
    "Atención confidencial presencial y por videollamada",
  ],
  whatsappNumber: "",
  whatsappDisplay: "",
  contactEmail: "",
  address: "Consultorio por confirmar",
  city: "Colima, México",
  hoursText: "Lunes a viernes 9:00 a 19:00 · Sábados 9:00 a 13:00",
  mapQuery: "Colima, México",
  mapEmbedUrl: "",
  instagramUrl: "",
  facebookUrl: "",
  bookingEnabled: true,
  bookingWindowDays: 60,
  cancelCutoffHours: 24,
  timeZone: DEFAULT_TIME_ZONE,
  notifyEmail: "",
  directAccessSlug: "acceso",
  directAccessTitle: "Acceso directo",
  directAccessSubtitle:
    "Encuentra en un solo lugar las citas, terapias, actividades gratuitas y contenido preventivo.",
};

function ensureProfileRow(): void {
  const db = getDb();
  const exists = db.prepare("SELECT 1 FROM site_profile WHERE id = 'main' LIMIT 1").get();
  if (exists) return;

  db.prepare(
    `INSERT INTO site_profile (
      id, brand_name, professional_name, professional_role, tagline,
      hero_title, hero_subtitle, hero_image_url, about_bio, about_image_url,
      credentials_json, whatsapp_number, whatsapp_display, contact_email,
      address, city, hours_text, map_query, map_embed_url,
      instagram_url, facebook_url, booking_enabled, booking_window_days,
      cancel_cutoff_hours, time_zone, notify_email,
      direct_access_slug, direct_access_title, direct_access_subtitle, updated_at
    ) VALUES (
      'main', ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?, ?
    )`,
  ).run(
    DEFAULT_PROFILE.brandName,
    DEFAULT_PROFILE.professionalName,
    DEFAULT_PROFILE.professionalRole,
    DEFAULT_PROFILE.tagline,
    DEFAULT_PROFILE.heroTitle,
    DEFAULT_PROFILE.heroSubtitle,
    DEFAULT_PROFILE.heroImageUrl,
    DEFAULT_PROFILE.aboutBio,
    DEFAULT_PROFILE.aboutImageUrl,
    JSON.stringify(DEFAULT_PROFILE.credentials),
    DEFAULT_PROFILE.whatsappNumber,
    DEFAULT_PROFILE.whatsappDisplay,
    DEFAULT_PROFILE.contactEmail,
    DEFAULT_PROFILE.address,
    DEFAULT_PROFILE.city,
    DEFAULT_PROFILE.hoursText,
    DEFAULT_PROFILE.mapQuery,
    DEFAULT_PROFILE.mapEmbedUrl,
    DEFAULT_PROFILE.instagramUrl,
    DEFAULT_PROFILE.facebookUrl,
    DEFAULT_PROFILE.bookingEnabled ? 1 : 0,
    DEFAULT_PROFILE.bookingWindowDays,
    DEFAULT_PROFILE.cancelCutoffHours,
    DEFAULT_PROFILE.timeZone,
    process.env.BOOKING_NOTIFY_EMAIL?.trim() || "",
    DEFAULT_PROFILE.directAccessSlug,
    DEFAULT_PROFILE.directAccessTitle,
    DEFAULT_PROFILE.directAccessSubtitle,
    Date.now(),
  );
}

export function getSiteProfile(): SiteProfile {
  ensureProfileRow();
  const row = getDb()
    .prepare("SELECT * FROM site_profile WHERE id = 'main' LIMIT 1")
    .get() as Record<string, unknown>;

  let credentials: string[] = [];
  try {
    const parsed = JSON.parse(String(row.credentials_json ?? "[]"));
    if (Array.isArray(parsed)) credentials = parsed.map(String).filter(Boolean);
  } catch {
    credentials = [];
  }

  return {
    brandName: String(row.brand_name ?? DEFAULT_PROFILE.brandName),
    professionalName: String(row.professional_name ?? DEFAULT_PROFILE.professionalName),
    professionalRole: String(row.professional_role ?? DEFAULT_PROFILE.professionalRole),
    tagline: String(row.tagline ?? DEFAULT_PROFILE.tagline),
    heroTitle: String(row.hero_title ?? DEFAULT_PROFILE.heroTitle),
    heroSubtitle: String(row.hero_subtitle ?? DEFAULT_PROFILE.heroSubtitle),
    heroImageUrl: String(row.hero_image_url || DEFAULT_PROFILE.heroImageUrl),
    aboutBio: String(row.about_bio ?? DEFAULT_PROFILE.aboutBio),
    aboutImageUrl: String(row.about_image_url || DEFAULT_PROFILE.aboutImageUrl),
    credentials,
    whatsappNumber: String(row.whatsapp_number ?? ""),
    whatsappDisplay: String(row.whatsapp_display ?? ""),
    contactEmail: String(row.contact_email ?? ""),
    address: String(row.address ?? ""),
    city: String(row.city ?? ""),
    hoursText: String(row.hours_text ?? ""),
    mapQuery: String(row.map_query ?? ""),
    mapEmbedUrl: String(row.map_embed_url ?? ""),
    instagramUrl: String(row.instagram_url ?? ""),
    facebookUrl: String(row.facebook_url ?? ""),
    bookingEnabled: Number(row.booking_enabled ?? 1) === 1,
    bookingWindowDays: Number(row.booking_window_days ?? 60),
    cancelCutoffHours: Number(row.cancel_cutoff_hours ?? 24),
    timeZone: safeTimeZone(String(row.time_zone ?? DEFAULT_TIME_ZONE)),
    notifyEmail: String(row.notify_email ?? ""),
    directAccessSlug: String(row.direct_access_slug || DEFAULT_PROFILE.directAccessSlug),
    directAccessTitle: String(row.direct_access_title || DEFAULT_PROFILE.directAccessTitle),
    directAccessSubtitle: String(row.direct_access_subtitle ?? DEFAULT_PROFILE.directAccessSubtitle),
  };
}

export function updateSiteProfile(patch: Partial<SiteProfile>): SiteProfile {
  const current = getSiteProfile();
  const nextMapEmbed =
    patch.mapEmbedUrl !== undefined
      ? patch.mapEmbedUrl.trim() === ""
        ? ""
        : (sanitizeMapEmbedUrl(patch.mapEmbedUrl) ?? current.mapEmbedUrl)
      : current.mapEmbedUrl;

  let nextDirectSlug = current.directAccessSlug;
  if (patch.directAccessSlug !== undefined) {
    const check = validateDirectAccessSlug(patch.directAccessSlug);
    if (check.ok) nextDirectSlug = check.slug;
  }

  const merged: SiteProfile = {
    ...current,
    ...patch,
    mapEmbedUrl: nextMapEmbed,
    directAccessSlug: nextDirectSlug,
    directAccessTitle: (patch.directAccessTitle ?? current.directAccessTitle).trim() || DEFAULT_PROFILE.directAccessTitle,
    directAccessSubtitle: (patch.directAccessSubtitle ?? current.directAccessSubtitle).trim(),
    timeZone: safeTimeZone(patch.timeZone ?? current.timeZone),
    bookingWindowDays: Math.min(365, Math.max(7, Math.round(patch.bookingWindowDays ?? current.bookingWindowDays))),
    cancelCutoffHours: Math.min(168, Math.max(1, Math.round(patch.cancelCutoffHours ?? current.cancelCutoffHours))),
  };

  getDb()
    .prepare(
      `UPDATE site_profile SET
        brand_name = ?, professional_name = ?, professional_role = ?, tagline = ?,
        hero_title = ?, hero_subtitle = ?, hero_image_url = ?, about_bio = ?, about_image_url = ?,
        credentials_json = ?, whatsapp_number = ?, whatsapp_display = ?, contact_email = ?,
        address = ?, city = ?, hours_text = ?, map_query = ?, map_embed_url = ?,
        instagram_url = ?, facebook_url = ?, booking_enabled = ?, booking_window_days = ?,
        cancel_cutoff_hours = ?, time_zone = ?, notify_email = ?,
        direct_access_slug = ?, direct_access_title = ?, direct_access_subtitle = ?, updated_at = ?
       WHERE id = 'main'`,
    )
    .run(
      merged.brandName.trim(),
      merged.professionalName.trim(),
      merged.professionalRole.trim(),
      merged.tagline.trim(),
      merged.heroTitle.trim(),
      merged.heroSubtitle.trim(),
      merged.heroImageUrl.trim() || "/images/hero.svg",
      merged.aboutBio.trim(),
      merged.aboutImageUrl.trim() || "/images/avatar.svg",
      JSON.stringify(merged.credentials),
      merged.whatsappNumber.replace(/[^0-9]/g, ""),
      merged.whatsappDisplay.trim(),
      merged.contactEmail.trim(),
      merged.address.trim(),
      merged.city.trim(),
      merged.hoursText.trim(),
      merged.mapQuery.trim(),
      merged.mapEmbedUrl,
      merged.instagramUrl.trim(),
      merged.facebookUrl.trim(),
      merged.bookingEnabled ? 1 : 0,
      merged.bookingWindowDays,
      merged.cancelCutoffHours,
      merged.timeZone,
      merged.notifyEmail.trim(),
      merged.directAccessSlug,
      merged.directAccessTitle,
      merged.directAccessSubtitle,
      Date.now(),
    );

  return getSiteProfile();
}

export function getEffectiveNotifyEmail(): string {
  const fromProfile = getSiteProfile().notifyEmail.trim();
  return fromProfile || process.env.BOOKING_NOTIFY_EMAIL?.trim() || "";
}

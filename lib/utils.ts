export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function cleanDigits(phone: string): string {
  return phone.replace(/[^0-9]/g, "");
}

export function waLink(phone: string, text: string): string {
  const digits = cleanDigits(phone);
  if (!digits) return "/contacto";
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function timeLabel(hour: number, minute = 0): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function formatPriceMxn(price: number | null | undefined): string | null {
  if (price === null || price === undefined || !Number.isFinite(price) || price <= 0) return null;
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  }).format(price);
}

/** Formatea una duración total en segundos con consistencia aritmética (< 60 s exacto). */
export function formatDurationSummary(totalSec: number): string {
  if (!Number.isFinite(totalSec) || totalSec <= 0) return "";
  const roundedSec = Math.round(totalSec);
  if (roundedSec < 60) return `${roundedSec} s`;
  const totalMin = Math.round(roundedSec / 60);
  if (totalMin < 60) return `${totalMin} min`;
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return mins > 0 ? `${hours} h ${mins} min` : `${hours} h`;
}

/** Escapa `<` para impedir ruptura de `<script type="application/ld+json">` (XSS). */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const ALLOWED_MAP_HOSTS = new Set([
  "www.google.com",
  "maps.google.com",
  "google.com",
  "www.openstreetmap.org",
  "openstreetmap.org",
]);

/** Valida que una URL de mapa embebido pertenezca a dominios permitidos (Google Maps / OSM). */
export function sanitizeMapEmbedUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== "https:") return null;
    if (!ALLOWED_MAP_HOSTS.has(u.hostname)) return null;
    if (u.hostname.includes("google.") && !u.pathname.startsWith("/maps")) return null;
    if (u.hostname.includes("openstreetmap.") && !u.pathname.startsWith("/export/embed")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export function buildGoogleMapsEmbed(query: string): string {
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
}

export function modalityLabel(mod: string): string {
  return mod === "enlinea" ? "En línea" : "Presencial";
}

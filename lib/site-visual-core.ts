// ============================================================
// CONTROL VISUAL DEL SITIO — Tipos, presets AA y navegación
//
// Módulo puro (seguro para cliente y servidor). Define qué puede
// controlar visualmente el administrador sin tocar código desde
// `/admin/sitio` (Mi sitio).
// ============================================================

export interface HomeTestimonial {
  id: string;
  name: string;
  context: string;
  text: string;
}

export interface SiteSectionsConfig {
  services: boolean;
  about: boolean;
  testimonials: boolean;
  location: boolean;
  booking: boolean;
  gratis: boolean;
  aprende: boolean;
}

export interface SiteVisualConfig {
  // Identidad de la clínica
  clinicName: string;
  clinicFullName: string;
  tagline: string;
  city: string;

  // Portada (Hero)
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroCtaLabel: string;

  // Sobre nosotros / Profesional principal
  aboutTitle: string;
  aboutName: string;
  aboutRole: string;
  aboutBio: string;
  aboutEducation: string[];
  aboutImageUrl: string;

  // Contacto y ubicación
  whatsappDisplay: string;
  whatsappNumber: string; // solo dígitos con lada, ej. 5215500000000
  email: string;
  address: string;
  hours: string;

  // Secciones visibles (encender / apagar)
  sections: SiteSectionsConfig;

  // Testimonios simples en portada (sin cola de moderación aparte)
  testimonials: HomeTestimonial[];
}

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  primary_color: string;
  accent_color: string;
  background_color: string;
  text_color: string;
  text_soft_color: string;
}

/**
 * Paletas curadas con contraste WCAG 2.2 AA verificado.
 * Permiten cambiar el ambiente visual de la clínica con un clic
 * sin riesgo de generar combinaciones ilegibles.
 */
export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "botanica",
    name: "Botánica serena",
    description: "Verde salvia y terracota suave sobre fondo cálido.",
    primary_color: "#3f5e52",
    accent_color: "#c97b5a",
    background_color: "#f5efe6",
    text_color: "#1f2a27",
    text_soft_color: "#4c5b55",
  },
  {
    id: "costera",
    name: "Calma clínica",
    description: "Verde petróleo limpio y acento ámbar sobre marfil claro.",
    primary_color: "#1c5d63",
    accent_color: "#c86d44",
    background_color: "#f4f7f6",
    text_color: "#142628",
    text_soft_color: "#465c5e",
  },
  {
    id: "olivo",
    name: "Olivo editorial",
    description: "Verde olivo profundo y arcilla sobre lino natural.",
    primary_color: "#46593c",
    accent_color: "#b86b4b",
    background_color: "#f6f3ec",
    text_color: "#22291f",
    text_soft_color: "#525c4d",
  },
  {
    id: "pizarra",
    name: "Pizarra y arena",
    description: "Azul pizarra sobrio y cobre cálido para clínicas médicas.",
    primary_color: "#2c4959",
    accent_color: "#c4714a",
    background_color: "#f5f4f0",
    text_color: "#1a252c",
    text_soft_color: "#4c5b64",
  },
];

export interface PublicNavLink {
  id: string;
  label: string;
  href: string;
}

/**
 * Construye la navegación pública automáticamente a partir de las
 * secciones encendidas en `Mi sitio`. Evita romper el menú manualmente.
 */
export function buildPublicNav(cfg: SiteVisualConfig): PublicNavLink[] {
  const nav: PublicNavLink[] = [{ id: "inicio", label: "Inicio", href: "/" }];
  if (cfg.sections.services) nav.push({ id: "servicios", label: "Servicios", href: "/servicios" });
  if (cfg.sections.gratis) nav.push({ id: "gratis", label: "Gratis", href: "/gratis" });
  if (cfg.sections.aprende) nav.push({ id: "aprende", label: "Blog", href: "/aprende" });
  if (cfg.sections.about) nav.push({ id: "nosotros", label: "Nosotros", href: "/nosotros" });
  nav.push({ id: "contacto", label: "Contacto", href: "/contacto" });
  return nav;
}

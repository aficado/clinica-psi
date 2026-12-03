import type { Metadata } from "next";
import {
  getServices,
  getSiteSettings,
  getSiteVisualConfig,
} from "@/lib/content";
import { waLink } from "@/lib/utils";
import { Button, Icon } from "@/components/ui";
import { MapBlock } from "@/components/MapBlock";
import { ScrollProgress } from "@/components/ScrollProgress";
import { HomeMotionOrchestrator } from "@/components/HomeMotionOrchestrator";
import { PinnedServicesShowcase } from "@/components/PinnedServicesShowcase";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const visual = getSiteVisualConfig();
  return {
    title: visual.clinicFullName,
    description: visual.heroSubtitle || visual.tagline,
    openGraph: {
      title: visual.clinicFullName,
      description: visual.heroSubtitle || visual.tagline,
    },
  };
}

export default function HomePage() {
  const visual = getSiteVisualConfig();
  const settings = getSiteSettings();
  const services = visual.sections.services ? getServices() : [];

  const primaryCtaHref = visual.sections.booking
    ? "/agendar"
    : waLink(
        visual.whatsappNumber,
        `Hola, me gustaría información sobre los servicios de ${visual.clinicName}.`,
      );
  const waDirectHref = waLink(
    visual.whatsappNumber,
    `Hola, me gustaría información sobre ${visual.clinicName}.`,
  );

  const heroWords = visual.heroTitle.trim().split(/\s+/).filter(Boolean);

  return (
    <HomeMotionOrchestrator>
      <div className="overflow-x-clip">
        <ScrollProgress />

        {/* ================= 1. PORTADA EDITORIAL ULTRALIGERA ================= */}
        <section
          className="relative overflow-hidden bg-sand"
          aria-labelledby="hero-title"
          style={{
            background:
              "radial-gradient(60% 62% at 88% 14%, color-mix(in srgb, var(--color-terracotta) 14%, transparent) 0%, transparent 72%), radial-gradient(58% 60% at 12% 8%, color-mix(in srgb, var(--color-mist) 85%, transparent) 0%, transparent 75%), var(--color-sand)",
          }}
        >
          {/* Marco editorial sutil sin filtros pesados */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-0 mx-auto h-full max-w-6xl border-x border-sage/8"
          />

          <div className="relative z-10 mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12 lg:py-20">
            {/* Columna de mensaje principal */}
            <div className="flex flex-col">
              {visual.heroBadge ? (
                <div data-hero-fade className="mb-4">
                  <span className="inline-flex w-fit items-center gap-2 rounded-full border border-sage/20 bg-white px-4 py-1.5 text-sm font-medium text-sage-dark shadow-[0_2px_10px_rgba(31,42,39,0.05)]">
                    <Icon name="leaf" className="h-4 w-4 text-sage" />
                    {visual.heroBadge}
                  </span>
                </div>
              ) : null}

              <h1
                id="hero-title"
                className="max-w-xl font-display text-[2.25rem] leading-[1.08] tracking-[-0.02em] text-ink sm:text-5xl lg:text-[3.35rem]"
              >
                {heroWords.map((word, idx) => (
                  <span
                    key={`${word}-${idx}`}
                    className="mr-[0.26em] inline-block overflow-hidden align-top pb-[0.06em]"
                  >
                    <span data-hero-word className="inline-block will-change-transform">
                      {word}
                    </span>
                  </span>
                ))}
              </h1>

              {visual.heroSubtitle ? (
                <p
                  data-hero-fade
                  className="mt-5 max-w-lg text-base leading-relaxed text-ink-soft sm:text-lg"
                >
                  {visual.heroSubtitle}
                </p>
              ) : null}

              <div
                data-hero-fade
                className="mt-8 flex flex-wrap items-center gap-3.5"
              >
                <a
                  href={primaryCtaHref}
                  data-magnetic
                  target={!visual.sections.booking ? "_blank" : undefined}
                  rel={!visual.sections.booking ? "noopener" : undefined}
                  className="btn group inline-flex min-h-12 min-w-44 items-center justify-center gap-2 rounded-(--radius-btn) bg-terracotta px-6 py-3 text-base font-semibold text-ink no-underline shadow-[0_10px_24px_rgba(201,123,90,0.28)] transition-colors duration-200 hover:bg-terracotta-dark"
                >
                  {visual.heroCtaLabel ||
                    (visual.sections.booking ? "Agendar una cita" : "Escribir por WhatsApp")}
                  <Icon
                    name="arrow"
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                  />
                </a>

                {visual.sections.services ? (
                  <a
                    href="#servicios"
                    data-magnetic
                    className="btn inline-flex min-h-12 min-w-40 items-center justify-center gap-2 rounded-(--radius-btn) border-2 border-sage/35 bg-white px-6 py-3 text-base font-semibold text-sage-dark no-underline transition-colors duration-200 hover:border-sage"
                  >
                    Explorar servicios
                  </a>
                ) : null}
              </div>

              <ul
                data-hero-fade
                aria-label="Garantías de atención"
                className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-ink/10 pt-5 text-sm font-medium text-ink-soft"
              >
                {[
                  "Presencial y en línea",
                  "Valoración personalizada",
                  "Espacio confidencial",
                ].map((item) => (
                  <li key={item} className="inline-flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sage/15 text-sage">
                      <Icon name="check" className="h-3.5 w-3.5" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Columna visual editorial ligera */}
            <div className="relative">
              <div
                data-hero-frame
                className="overflow-hidden rounded-[2rem] border border-ink/10 bg-white shadow-[0_22px_54px_rgba(31,42,39,0.14)] will-change-transform"
              >
                <img
                  data-hero-img
                  src={visual.heroImageUrl || "/images/hero.svg"}
                  alt={visual.clinicFullName}
                  width={800}
                  height={600}
                  className="aspect-[4/3] w-full object-cover will-change-transform"
                />
              </div>

              <div
                data-hero-float
                className="relative -mt-7 mx-3 sm:mx-0 sm:absolute sm:-bottom-5 sm:left-6 sm:mt-0"
              >
                <div className="flex items-center gap-3.5 rounded-2xl border border-ink/10 bg-white px-4 py-3 shadow-[0_14px_32px_rgba(31,42,39,0.12)]">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sage text-white">
                    <Icon
                      name={visual.sections.booking ? "calendar" : "whatsapp"}
                      className="h-5 w-5"
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      {visual.sections.booking
                        ? "Reserva rápida sin registro"
                        : "Atención cercana y directa"}
                    </p>
                    <p className="text-xs text-ink-soft">
                      {visual.sections.booking
                        ? "Elige servicio, especialista y horario en minutos"
                        : visual.hours || "Escríbenos y coordinamos tu cita"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================= 2. MUESTRA PINNED GSAP (2 SEGMENTOS × 3 TARJETAS) ================= */}
        {visual.sections.services && services.length > 0 ? (
          <PinnedServicesShowcase
            services={services}
            bookingEnabled={visual.sections.booking}
            whatsappNumber={visual.whatsappNumber}
          />
        ) : null}

        {/* ================= 3. ACERCA DE NOSOTROS ================= */}
        {visual.sections.about ? (
          <section
            className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-22"
            aria-labelledby="about-title"
          >
            <div className="grid items-center gap-10 lg:grid-cols-[0.88fr_1.12fr] lg:gap-14">
              <div data-gsap-reveal="left" className="relative mx-auto max-w-md lg:mx-0">
                <div
                  aria-hidden="true"
                  className="absolute -inset-3 -z-10 rounded-[2.25rem] bg-mist/80"
                />
                <div className="overflow-hidden rounded-[2rem] border border-ink/10 bg-white shadow-[0_16px_40px_rgba(31,42,39,0.1)]">
                  <img
                    src={visual.aboutImageUrl || "/images/avatar.svg"}
                    alt={visual.aboutName || visual.clinicName}
                    width={440}
                    height={480}
                    loading="lazy"
                    className="aspect-[4/4.3] w-full object-cover"
                  />
                </div>
              </div>

              <div data-gsap-reveal="right">
                <span className="inline-flex rounded-full bg-mist px-3 py-1 text-xs font-semibold uppercase tracking-[0.1em] text-sage-dark">
                  Acerca de nosotros
                </span>
                <h2
                  id="about-title"
                  className="mt-3 font-display text-3xl leading-tight text-ink sm:text-4xl"
                >
                  {visual.aboutTitle}
                </h2>
                {visual.aboutName ? (
                  <p className="mt-4 font-display text-2xl font-medium text-ink">
                    {visual.aboutName}
                  </p>
                ) : null}
                {visual.aboutRole ? (
                  <p className="mt-1 text-sm font-semibold text-sage-dark">
                    {visual.aboutRole}
                  </p>
                ) : null}
                {visual.aboutBio ? (
                  <p className="mt-4 max-w-xl leading-relaxed text-ink-soft">
                    {visual.aboutBio}
                  </p>
                ) : null}

                {visual.aboutEducation.length > 0 ? (
                  <ul className="mt-6 space-y-2.5 text-sm text-ink-soft">
                    {visual.aboutEducation.map((edu) => (
                      <li key={edu} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sage/15 text-sage">
                          <Icon name="check" className="h-3.5 w-3.5" />
                        </span>
                        <span>{edu}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                <div className="mt-8 flex flex-wrap gap-3">
                  <a
                    href={primaryCtaHref}
                    data-magnetic
                    target={!visual.sections.booking ? "_blank" : undefined}
                    rel={!visual.sections.booking ? "noopener" : undefined}
                    className="btn inline-flex min-h-11 items-center justify-center gap-2 rounded-(--radius-btn) bg-terracotta px-5 py-2.5 font-semibold text-ink no-underline transition-colors hover:bg-terracotta-dark"
                  >
                    {visual.sections.booking
                      ? "Agendar primera consulta"
                      : "Conversar por WhatsApp"}
                  </a>
                  <Button href="/nosotros" variant="ghost">
                    Conocer más del equipo
                  </Button>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {/* ================= 4. UBICACIÓN Y CONTACTO ================= */}
        {visual.sections.location ? (
          <section
            className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 sm:pb-20"
            aria-labelledby="location-title"
          >
            <div className="grid items-stretch gap-8 lg:grid-cols-[0.95fr_1.05fr]">
              <div
                data-gsap-reveal="left"
                className="flex h-full flex-col justify-between rounded-[1.75rem] border border-ink/10 bg-white p-7 shadow-[0_10px_28px_rgba(31,42,39,0.06)] sm:p-8"
              >
                <div>
                  <h2
                    id="location-title"
                    className="font-display text-3xl leading-tight text-ink"
                  >
                    Visítanos o escríbenos
                  </h2>
                  <p className="mt-2 text-sm text-ink-soft">
                    Atención presencial en consultorio y sesiones en línea con la misma calidez.
                  </p>

                  <ul className="mt-6 space-y-4 text-sm text-ink-soft">
                    {visual.address ? (
                      <li className="flex items-start gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-mist text-sage">
                          <Icon name="pin" className="h-4 w-4" />
                        </span>
                        <span className="pt-1.5">
                          {visual.address}
                          {visual.city ? ` · ${visual.city}` : ""}
                        </span>
                      </li>
                    ) : null}
                    {visual.hours ? (
                      <li className="flex items-start gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-mist text-sage">
                          <Icon name="clock" className="h-4 w-4" />
                        </span>
                        <span className="pt-1.5">{visual.hours}</span>
                      </li>
                    ) : null}
                    {visual.whatsappDisplay ? (
                      <li className="flex items-start gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-mist text-sage">
                          <Icon name="whatsapp" className="h-4 w-4" />
                        </span>
                        <a
                          href={waDirectHref}
                          target="_blank"
                          rel="noopener"
                          className="pt-1.5 font-medium text-ink no-underline transition-colors hover:text-sage"
                        >
                          {visual.whatsappDisplay}
                        </a>
                      </li>
                    ) : null}
                  </ul>
                </div>

                <div className="mt-8 flex flex-wrap gap-3">
                  <Button href="/contacto" variant="secondary">
                    Ver contacto completo
                  </Button>
                  {visual.whatsappNumber ? (
                    <Button href={waDirectHref} variant="ghost">
                      Hablar por WhatsApp
                    </Button>
                  ) : null}
                </div>
              </div>

              <div
                data-gsap-reveal="right"
                className="h-full min-h-76 overflow-hidden rounded-[1.75rem] border border-ink/10 shadow-[0_10px_28px_rgba(31,42,39,0.08)]"
              >
                <MapBlock settings={settings} className="h-full min-h-76 w-full rounded-none border-0" />
              </div>
            </div>
          </section>
        ) : null}

        {/* ================= 5. CIERRE / CONVERSIÓN LIGERO ================= */}
        <section className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6" aria-labelledby="cta-title">
          <div
            data-gsap-reveal="scale"
            className="relative overflow-hidden rounded-[2rem] bg-sage px-6 py-12 text-center sm:px-12 sm:py-14"
            style={{
              backgroundImage:
                "radial-gradient(50% 70% at 90% 95%, rgba(201,123,90,0.28) 0%, transparent 72%), radial-gradient(45% 60% at 10% 5%, rgba(255,255,255,0.1) 0%, transparent 70%)",
            }}
          >
            <div className="relative mx-auto flex max-w-2xl flex-col items-center gap-4">
              <h2 id="cta-title" className="font-display text-3xl leading-tight text-white sm:text-4xl">
                Tu bienestar merece un espacio tranquilo y profesional
              </h2>
              <p className="text-base leading-relaxed text-mist/90">
                {visual.sections.booking
                  ? "Agenda tu primera sesión en minutos o escríbenos por WhatsApp si prefieres que te orientemos antes."
                  : "Escríbenos por WhatsApp y te orientamos con el servicio y el horario que mejor se adapten a ti."}
              </p>
              <div className="mt-2 flex flex-wrap justify-center gap-3.5">
                <a
                  href={primaryCtaHref}
                  data-magnetic
                  target={!visual.sections.booking ? "_blank" : undefined}
                  rel={!visual.sections.booking ? "noopener" : undefined}
                  className="btn group inline-flex min-h-12 min-w-44 items-center justify-center gap-2 rounded-(--radius-btn) bg-terracotta px-6 py-3 text-base font-semibold text-ink no-underline transition-colors duration-200 hover:bg-terracotta-dark"
                >
                  {visual.sections.booking ? "Agendar una cita" : "Escribir por WhatsApp"}
                  <Icon
                    name="arrow"
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                  />
                </a>
                {visual.sections.booking && visual.whatsappNumber ? (
                  <a
                    href={waDirectHref}
                    data-magnetic
                    target="_blank"
                    rel="noopener"
                    className="btn inline-flex min-h-12 items-center justify-center gap-2 rounded-(--radius-btn) border-2 border-white/55 px-6 py-3 text-base font-semibold text-white no-underline transition-colors duration-200 hover:border-white hover:bg-white/10"
                  >
                    <Icon name="whatsapp" className="h-4 w-4" />
                    Escríbenos por WhatsApp
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      </div>
    </HomeMotionOrchestrator>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { ContentCategory, ContentItem } from "@/lib/content";
import type { SiteProfile } from "@/lib/profile";
import type { ServiceItem } from "@/lib/services";
import { cleanDigits, cn, formatPriceMxn, modalityLabel, waLink } from "@/lib/utils";
import { formatVideoDuration } from "@/components/VideoPlayer";
import { MapBlock } from "@/components/MapBlock";
import { Button, Container, Icon, SectionTitle } from "@/components/ui";
import { BotanicalStage3D } from "@/components/home/BotanicalStage3D";

gsap.registerPlugin(ScrollTrigger);

export interface HomeExperienceProps {
  profile: SiteProfile;
  services: ServiceItem[];
  activityItems: ContentItem[];
  preventiveItems: ContentItem[];
  activityCategories: ContentCategory[];
  preventiveCategories: ContentCategory[];
}

interface ProcessAct {
  indexLabel: string;
  title: string;
  body: string;
  phaseCaption: string;
  targetProgress: number;
}

const PROCESS_ACTS: ProcessAct[] = [
  {
    indexLabel: "01",
    title: "Primera escucha con claridad",
    body: "Conversamos sobre tu motivo de consulta, entendemos el contexto actual y definimos objetivos realistas desde la primera sesión.",
    phaseCaption: "Apertura y escucha",
    targetProgress: 0.14,
  },
  {
    indexLabel: "02",
    title: "Herramientas prácticas a tu ritmo",
    body: "Trabajo basado en evidencia adaptado a tu semana, en sesiones presenciales o por videollamada sin trámites innecesarios.",
    phaseCaption: "Estructura práctica",
    targetProgress: 0.5,
  },
  {
    indexLabel: "03",
    title: "Autonomía que se sostiene",
    body: "Seguimiento flexible y prácticas concretas para aplicar en tu vida cotidiana, respetando tu ritmo y tu proceso de cierre.",
    phaseCaption: "Equilibrio sostenido",
    targetProgress: 0.9,
  },
];

function groupByCategory(
  services: ServiceItem[],
): Array<{ category: string; items: ServiceItem[] }> {
  const map = new Map<string, ServiceItem[]>();
  for (const s of services) {
    const key = s.category.trim() || "Servicios";
    const list = map.get(key) ?? [];
    list.push(s);
    map.set(key, list);
  }
  return Array.from(map.entries()).map(([category, items]) => ({ category, items }));
}

function PlayBadge() {
  return (
    <span
      aria-hidden="true"
      className="absolute bottom-2 left-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#1f2a27]/80 text-[#f5efe6]"
    >
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        className="h-3 w-3 translate-x-[0.5px]"
      >
        <path d="M8 5.5v13l11-6.5-11-6.5z" />
      </svg>
    </span>
  );
}

export function HomeExperience({
  profile,
  services,
  activityItems,
  preventiveItems,
  activityCategories,
  preventiveCategories,
}: HomeExperienceProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const processSectionRef = useRef<HTMLElement>(null);
  const progressBarRef = useRef<HTMLSpanElement>(null);
  const processProgressRef = useRef<number>(0);
  const activeActRef = useRef<0 | 1 | 2>(0);
  const processTriggerRef = useRef<ScrollTrigger | null>(null);

  const [activeAct, setActiveAct] = useState<0 | 1 | 2>(0);

  const groups = groupByCategory(services);
  const showCategoryHeadings = groups.length > 1;

  const durations = services
    .map((s) => s.durationMin)
    .filter((d) => Number.isFinite(d) && d > 0);
  const durationStat =
    durations.length === 0
      ? "50–60 min"
      : Math.min(...durations) === Math.max(...durations)
        ? `${Math.min(...durations)} min`
        : `${Math.min(...durations)}–${Math.max(...durations)} min`;

  const hasWa = cleanDigits(profile.whatsappNumber).length > 0;
  const waHref = hasWa
    ? waLink(
        profile.whatsappNumber,
        `Hola, me gustaría agendar una sesión en ${profile.brandName}.`,
      )
    : "";
  const primaryCtaHref = profile.bookingEnabled
    ? "/agendar"
    : hasWa
      ? waHref
      : "/contacto";
  const primaryCtaExternal = !profile.bookingEnabled && hasWa;
  const primaryCtaLabel = profile.bookingEnabled
    ? "Agendar cita"
    : hasWa
      ? "Escribir por WhatsApp"
      : "Contactar";

  const closingSecondaryHref = profile.bookingEnabled && hasWa ? waHref : "/contacto";
  const closingSecondaryExternal = profile.bookingEnabled && hasWa;
  const closingSecondaryLabel =
    profile.bookingEnabled && hasWa ? "Escribir por WhatsApp" : "Ir a contacto";

  const heroBgSrc = profile.heroImageUrl || "/images/hero.svg";

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      // 1. Clean single load choreography for the hero text column and anchor bar.
      const heroItems = root.querySelectorAll("[data-hero-reveal]");
      if (heroItems.length > 0) {
        gsap.from(heroItems, {
          y: 18,
          opacity: 0,
          duration: 0.8,
          ease: "power3.out",
          stagger: 0.07,
          clearProps: "transform,opacity",
        });
      }

      // 2. Editorial contrast band gentle entrance.
      const bandItems = root.querySelectorAll<HTMLElement>("[data-band-reveal]");
      if (bandItems.length > 0) {
        gsap.from(bandItems, {
          y: 16,
          opacity: 0,
          duration: 0.7,
          ease: "power3.out",
          stagger: 0.08,
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: bandItems[0],
            start: "top 86%",
            once: true,
          },
        });
      }

      // 3. Panoramic clinic photograph subtle scrub scale (transform only).
      const studioImg = root.querySelector<HTMLElement>("[data-studio-photo]");
      const studioFrame = root.querySelector<HTMLElement>("[data-studio-frame]");
      if (studioImg && studioFrame) {
        gsap.fromTo(
          studioImg,
          { scale: 1.07 },
          {
            scale: 1,
            ease: "none",
            scrollTrigger: {
              trigger: studioFrame,
              start: "top 92%",
              end: "bottom 15%",
              scrub: true,
            },
          },
        );
      }

      // 4. Portrait architectural plane micro-scrub.
      const aboutPlane = root.querySelector<HTMLElement>("[data-about-plane]");
      const aboutSection = root.querySelector<HTMLElement>("[data-about-section]");
      if (aboutPlane && aboutSection) {
        gsap.fromTo(
          aboutPlane,
          { y: -14 },
          {
            y: 14,
            ease: "none",
            scrollTrigger: {
              trigger: aboutSection,
              start: "top bottom",
              end: "bottom top",
              scrub: true,
            },
          },
        );
      }

      // 5. Services cards subtle staggered reveal.
      const revealBlocks = root.querySelectorAll<HTMLElement>("[data-reveal-card]");
      if (revealBlocks.length > 0) {
        gsap.set(revealBlocks, { opacity: 0, y: 18 });
        ScrollTrigger.batch(revealBlocks, {
          start: "top 88%",
          once: true,
          onEnter: (batch) => {
            gsap.to(batch, {
              opacity: 1,
              y: 0,
              duration: 0.65,
              ease: "power3.out",
              stagger: 0.08,
              clearProps: "transform,opacity",
            });
          },
        });
      }
    });

    // Desktop pinned 3-act narrative synced 1:1 with the 3D ceramic vessel and orbiting daylight.
    mm.add(
      "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
      () => {
        const section = processSectionRef.current;
        if (!section) return;

        const bar = progressBarRef.current;
        if (bar) {
          gsap.set(bar, { scaleY: 0.04, transformOrigin: "top center" });
        }

        const st = ScrollTrigger.create({
          trigger: section,
          pin: true,
          start: "top top",
          end: "+=210%",
          scrub: 0.7,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const p = self.progress;
            processProgressRef.current = p;

            if (bar) {
              bar.style.transform = `scaleY(${Math.max(0.04, Math.min(1, p))})`;
            }

            const nextAct: 0 | 1 | 2 = p < 0.33 ? 0 : p < 0.66 ? 1 : 2;
            if (nextAct !== activeActRef.current) {
              activeActRef.current = nextAct;
              setActiveAct(nextAct);
            }
          },
        });

        processTriggerRef.current = st;

        return () => {
          processTriggerRef.current = null;
        };
      },
    );

    // Mobile gentle reveal without intrusive pinning.
    mm.add(
      "(max-width: 1023px) and (prefers-reduced-motion: no-preference)",
      () => {
        const mobileSteps = root.querySelectorAll<HTMLElement>("[data-process-step]");
        if (mobileSteps.length > 0) {
          gsap.from(mobileSteps, {
            y: 16,
            opacity: 0,
            duration: 0.65,
            ease: "power3.out",
            stagger: 0.1,
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: processSectionRef.current,
              start: "top 80%",
              once: true,
            },
          });
        }
      },
    );

    return () => {
      mm.revert();
    };
  }, []);

  const handleSelectAct = (index: 0 | 1 | 2) => {
    const act = PROCESS_ACTS[index];
    const st = processTriggerRef.current;

    if (st) {
      const targetY = st.start + (st.end - st.start) * act.targetProgress;
      const prefersReduced =
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({
        top: targetY,
        behavior: prefersReduced ? "auto" : "smooth",
      });
      return;
    }

    processProgressRef.current = act.targetProgress;
    activeActRef.current = index;
    setActiveAct(index);
  };

  const currentAct = PROCESS_ACTS[activeAct];
  const locationText = profile.city || profile.address || "Atención con cita previa";

  return (
    <div ref={rootRef}>
      {/* 1. Hero como Escena Viva */}
      <section
        id="inicio"
        className="relative overflow-hidden bg-sand"
      >
        {/* Ambient clinic window photo behind the 3D botanical stage */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <img
            src={heroBgSrc}
            alt=""
            className="home-hero-photo absolute inset-0 h-full w-full object-cover object-center lg:left-[28%] lg:w-[72%]"
          />
          <div className="home-hero-scrim absolute inset-0" />
          <div className="home-hero-scrim-mobile absolute inset-0" />
          <div className="home-hero-scrim-bottom absolute inset-0" />
          <div className="home-paper-grain absolute inset-0" />
        </div>

        <Container className="relative z-10 flex min-h-[calc(100svh-4.5rem)] flex-col justify-between pb-6 pt-8 sm:pb-8 sm:pt-12 lg:pt-16">
          <div className="grid flex-1 items-center gap-6 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-12">
            <div className="min-w-0">
              {profile.professionalRole ? (
                <p
                  data-hero-reveal
                  className="mb-4 text-sm font-medium text-sage"
                >
                  {profile.professionalRole}
                </p>
              ) : null}
              <h1
                data-hero-reveal
                className="max-w-xl font-display text-4xl font-normal leading-[1.06] tracking-[-0.025em] text-ink sm:text-5xl lg:text-[3.35rem]"
              >
                {profile.heroTitle}
              </h1>
              <p
                data-hero-reveal
                className="mt-6 max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg"
              >
                {profile.heroSubtitle}
              </p>
              <div
                data-hero-reveal
                className="mt-8 flex flex-wrap items-center gap-3"
              >
                <Button
                  href={primaryCtaHref}
                  external={primaryCtaExternal}
                  variant="primary"
                >
                  {primaryCtaLabel}
                </Button>
                <Button href="#servicios" variant="ghost">
                  Ver servicios
                </Button>
              </div>
            </div>

            <div className="min-w-0">
              <BotanicalStage3D
                modelUrl="/models/hero-plant.glb"
                variant="hero"
                className="h-[340px] w-full sm:h-[440px] lg:h-[520px]"
              />
            </div>
          </div>

          {/* Real architectural anchor bar inviting scroll */}
          <div
            data-hero-reveal
            className="mt-6 rounded-2xl border border-ink/10 bg-white/90 px-5 py-4 backdrop-blur-sm sm:px-6 lg:mt-8"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
              <div className="min-w-0">
                <p className="text-xs text-ink-soft">Horarios</p>
                <p className="mt-1 text-sm font-medium text-ink tabular-nums">
                  {profile.hoursText || "Cita previa"}
                </p>
              </div>
              <div className="min-w-0 lg:border-l lg:border-ink/10 lg:pl-6">
                <p className="text-xs text-ink-soft">Modalidad</p>
                <p className="mt-1 text-sm font-medium text-ink">
                  Presencial y en línea
                </p>
              </div>
              <div className="min-w-0 lg:border-l lg:border-ink/10 lg:pl-6">
                <p className="text-xs text-ink-soft">Ubicación</p>
                <p className="mt-1 truncate text-sm font-medium text-ink">
                  {locationText}
                </p>
              </div>
              <div className="min-w-0 lg:border-l lg:border-ink/10 lg:pl-6 lg:pr-6">
                <p className="text-xs text-ink-soft">Recursos</p>
                <p className="mt-1 text-sm font-medium">
                  <Link
                    href="#recursos"
                    className="text-sage hover:text-sage-dark"
                  >
                    Prácticas gratuitas
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 2. Banda Editorial de Contraste Profundo */}
      <section className="home-forest-band relative overflow-hidden border-y border-[#f5efe6]/10 py-14 sm:py-16">
        <div
          aria-hidden="true"
          className="home-paper-grain pointer-events-none absolute inset-0"
        />
        <Container className="relative z-10">
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
            <div data-band-reveal className="lg:col-span-7">
              <p className="max-w-2xl font-display text-2xl font-normal leading-[1.2] tracking-[-0.015em] text-[#f5efe6] sm:text-3xl lg:text-[2.15rem]">
                Acompañamiento psicológico basado en evidencia, pensado para sostenerse en tu vida diaria.
              </p>
            </div>

            <div
              data-band-reveal
              className="grid grid-cols-3 gap-4 sm:gap-6 lg:col-span-5"
            >
              <div className="border-l border-[#f5efe6]/15 pl-4">
                <p className="font-display text-lg font-normal leading-tight text-[#f5efe6] tabular-nums sm:text-xl">
                  {durationStat}
                </p>
                <p className="mt-1 text-xs text-[#f5efe6]/75">Por sesión</p>
              </div>
              <div className="border-l border-[#f5efe6]/15 pl-4">
                <p className="font-display text-lg font-normal leading-tight text-[#f5efe6] sm:text-xl">
                  Presencial
                </p>
                <p className="mt-1 text-xs text-[#f5efe6]/75">Y en línea</p>
              </div>
              <div className="border-l border-[#f5efe6]/15 pl-4">
                <p className="font-display text-lg font-normal leading-tight text-[#f5efe6] sm:text-xl">
                  Sin cuentas
                </p>
                <p className="mt-1 text-xs text-[#f5efe6]/75">Agenda directa</p>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 3. Sección Pinned en 3 Actos — Hornacina Tonal de Galería */}
      <section
        id="proceso"
        ref={processSectionRef}
        className="scroll-mt-20 bg-sand pb-16 pt-20 lg:flex lg:min-h-screen lg:items-center lg:pb-12 lg:pt-24"
      >
        <Container>
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="order-2 min-w-0 lg:order-1 lg:col-span-5">
              <div className="flex items-baseline justify-between gap-4 border-b border-ink/10 pb-4">
                <h2 className="font-display text-3xl font-normal leading-tight tracking-[-0.02em] text-ink sm:text-4xl">
                  Cómo trabajamos
                </h2>
                <span className="shrink-0 text-sm font-medium text-sage tabular-nums">
                  {currentAct.indexLabel} / 03
                </span>
              </div>

              <div className="relative mt-6 lg:pl-7">
                {/* Desktop vertical hairline progress track */}
                <span
                  aria-hidden="true"
                  className="hidden lg:absolute lg:bottom-2 lg:left-0 lg:top-2 lg:block lg:w-[2px] lg:bg-ink/10"
                >
                  <span
                    ref={progressBarRef}
                    className="block h-full w-full origin-top bg-terracotta will-change-transform"
                  />
                </span>

                <ol className="divide-y divide-ink/10 lg:divide-y-0 lg:space-y-6">
                  {PROCESS_ACTS.map((act, idx) => {
                    const actIndex = idx as 0 | 1 | 2;
                    const isActive = activeAct === actIndex;
                    return (
                      <li key={act.indexLabel} data-process-step>
                        <button
                          type="button"
                          onClick={() => handleSelectAct(actIndex)}
                          aria-current={isActive ? "step" : undefined}
                          className={cn(
                            "group w-full py-5 text-left transition-[color,transform] duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 lg:py-1",
                            isActive
                              ? "translate-x-1 text-ink"
                              : "text-ink/55 hover:text-ink/80",
                          )}
                        >
                          <span className="flex items-baseline gap-3">
                            <span
                              className={cn(
                                "shrink-0 text-xs font-medium tabular-nums transition-colors duration-300",
                                isActive ? "text-terracotta-dark" : "text-ink/55",
                              )}
                            >
                              {act.indexLabel}
                            </span>
                            <span className="font-display text-xl font-normal leading-snug sm:text-2xl">
                              {act.title}
                            </span>
                          </span>
                          <p
                            className={cn(
                              "mt-2 pl-7 text-sm leading-relaxed transition-colors duration-300 sm:text-base",
                              isActive ? "text-ink-soft" : "text-ink-soft/75",
                            )}
                          >
                            {act.body}
                          </p>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>

            <div className="order-1 min-w-0 lg:order-2 lg:col-span-7">
              <div className="home-niche overflow-hidden rounded-3xl border border-ink/10">
                <BotanicalStage3D
                  modelUrl="/models/process-ceramic.glb"
                  variant="process"
                  progressRef={processProgressRef}
                  className="h-[320px] w-full sm:h-[420px] lg:h-[520px]"
                />
                <div className="flex items-center justify-between border-t border-ink/10 px-6 py-3.5 text-xs text-ink-soft">
                  <span>Fase actual</span>
                  <span className="font-medium text-ink">{currentAct.phaseCaption}</span>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 4. Escena Fotográfica Panorámica del Consultorio */}
      <section className="bg-sand pb-16 pt-4 sm:pb-20 sm:pt-8">
        <Container>
          <figure data-studio-frame className="m-0">
            <div className="overflow-hidden rounded-2xl border border-ink/10 bg-mist/40">
              <div className="aspect-[4/3] w-full overflow-hidden sm:aspect-[16/9] lg:aspect-[21/9]">
                <img
                  data-studio-photo
                  src={heroBgSrc}
                  alt={`Espacio de atención de ${profile.brandName}`}
                  className="h-full w-full object-cover will-change-transform"
                />
              </div>
            </div>
            <figcaption className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-soft tabular-nums">
              <span>
                El espacio · {profile.city || "Atención presencial"} · Presencial y en línea
              </span>
              {profile.address ? (
                <span className="truncate">{profile.address}</span>
              ) : null}
            </figcaption>
          </figure>
        </Container>
      </section>

      {/* 5. Servicios y Terapias */}
      <section
        id="servicios"
        className="scroll-mt-20 border-t border-ink/10 bg-mist/45 py-16 sm:py-24"
      >
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionTitle
              title="Servicios y terapias"
              description="Consulta la duración, modalidad e inversión de cada sesión antes de agendar."
            />
            {services.length > 0 ? (
              <Link
                href="/servicios"
                className="text-sm font-medium text-sage hover:text-sage-dark"
              >
                Ver catálogo completo
              </Link>
            ) : null}
          </div>

          {services.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-ink/10 bg-white p-6 sm:p-8">
              <p className="text-base font-medium text-ink">Servicios en actualización</p>
              <p className="mt-1.5 text-sm text-ink-soft">
                Estamos actualizando la lista de sesiones disponibles. Escríbenos para recibir información directa.
              </p>
            </div>
          ) : (
            <div className="mt-10 space-y-14">
              {groups.map((group) => {
                const featured = group.items[0];
                const rest = group.items.slice(1);
                const featuredPrice = formatPriceMxn(featured.priceMxn);
                const FeaturedHeadingTag = showCategoryHeadings ? "h4" : "h3";
                const restGridCols =
                  rest.length >= 3
                    ? "sm:grid-cols-2 lg:grid-cols-3"
                    : "sm:grid-cols-2";

                return (
                  <div key={group.category} className="space-y-6">
                    {showCategoryHeadings ? (
                      <h3 className="border-b border-ink/10 pb-2.5 font-display text-xl font-normal text-ink">
                        {group.category}
                      </h3>
                    ) : null}

                    {/* Featured asymmetric horizontal service card */}
                    <article
                      data-reveal-card
                      className="group grid overflow-hidden rounded-2xl border border-ink/10 bg-white transition-colors duration-200 hover:border-sage/45 lg:grid-cols-12"
                    >
                      {featured.imageUrl ? (
                        <div className="aspect-[16/10] w-full overflow-hidden bg-mist/60 lg:col-span-7 lg:aspect-auto lg:min-h-[340px]">
                          <img
                            src={featured.imageUrl}
                            alt={featured.name}
                            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                          />
                        </div>
                      ) : (
                        <div className="flex aspect-[16/10] w-full items-center justify-center bg-mist/50 text-sage lg:col-span-7 lg:aspect-auto lg:min-h-[300px]">
                          <Icon name="leaf" className="h-8 w-8 opacity-60" />
                        </div>
                      )}

                      <div className="flex flex-col p-6 sm:p-8 lg:col-span-5 lg:p-10">
                        {!showCategoryHeadings && featured.category ? (
                          <p className="mb-3 text-xs font-medium text-sage">
                            {featured.category}
                          </p>
                        ) : null}
                        <FeaturedHeadingTag className="font-display text-2xl font-normal leading-snug tracking-[-0.015em] text-ink sm:text-3xl">
                          <Link
                            href={`/servicios/${featured.slug}`}
                            className="no-underline hover:text-sage"
                          >
                            {featured.name}
                          </Link>
                        </FeaturedHeadingTag>
                        {featured.summary ? (
                          <p className="mt-3.5 text-sm leading-relaxed text-ink-soft sm:text-base">
                            {featured.summary}
                          </p>
                        ) : null}

                        <div className="mt-auto pt-8">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-4 text-sm text-ink-soft tabular-nums">
                            <span>
                              {featured.durationMin} min ·{" "}
                              {featured.modalities.map(modalityLabel).join(" / ")}
                            </span>
                            {featuredPrice ? (
                              <span className="font-medium text-ink">{featuredPrice}</span>
                            ) : null}
                          </div>
                          <div className="mt-5 flex flex-wrap items-center gap-4 text-sm font-medium">
                            {profile.bookingEnabled ? (
                              <Link
                                href={`/agendar?servicio=${featured.slug}`}
                                className="btn inline-flex min-h-11 items-center justify-center rounded-(--radius-btn) bg-sage px-5 py-2.5 text-sm font-medium text-white no-underline transition-colors duration-150 hover:bg-sage-dark"
                              >
                                Agendar
                              </Link>
                            ) : null}
                            <Link
                              href={`/servicios/${featured.slug}`}
                              className="text-sage hover:text-sage-dark"
                            >
                              Ver detalles
                            </Link>
                          </div>
                        </div>
                      </div>
                    </article>

                    {/* Secondary services editorial grid */}
                    {rest.length > 0 ? (
                      <div className={cn("grid gap-6", restGridCols)}>
                        {rest.map((svc) => {
                          const price = formatPriceMxn(svc.priceMxn);
                          const HeadingTag = showCategoryHeadings ? "h4" : "h3";
                          return (
                            <article
                              key={svc.id}
                              data-reveal-card
                              className="group flex h-full flex-col overflow-hidden rounded-2xl border border-ink/10 bg-white transition-colors duration-200 hover:border-sage/45"
                            >
                              {svc.imageUrl ? (
                                <div className="aspect-[16/10] overflow-hidden bg-mist/60">
                                  <img
                                    src={svc.imageUrl}
                                    alt={svc.name}
                                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                                  />
                                </div>
                              ) : null}
                              <div className="flex flex-1 flex-col p-6">
                                {!showCategoryHeadings && svc.category ? (
                                  <p className="mb-2 text-xs font-medium text-sage">
                                    {svc.category}
                                  </p>
                                ) : null}
                                <HeadingTag className="font-display text-xl font-normal leading-snug text-ink">
                                  <Link
                                    href={`/servicios/${svc.slug}`}
                                    className="no-underline hover:text-sage"
                                  >
                                    {svc.name}
                                  </Link>
                                </HeadingTag>
                                {svc.summary ? (
                                  <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">
                                    {svc.summary}
                                  </p>
                                ) : null}

                                <div className="mt-auto pt-6">
                                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-4 text-xs text-ink-soft tabular-nums">
                                    <span>
                                      {svc.durationMin} min ·{" "}
                                      {svc.modalities.map(modalityLabel).join(" / ")}
                                    </span>
                                    {price ? (
                                      <span className="font-medium text-ink">{price}</span>
                                    ) : null}
                                  </div>
                                  <div className="mt-4 flex flex-wrap items-center gap-4 text-sm font-medium">
                                    {profile.bookingEnabled ? (
                                      <Link
                                        href={`/agendar?servicio=${svc.slug}`}
                                        className="btn inline-flex min-h-10 items-center justify-center rounded-(--radius-btn) bg-sage px-4 py-2 text-sm font-medium text-white no-underline transition-colors duration-150 hover:bg-sage-dark"
                                      >
                                        Agendar
                                      </Link>
                                    ) : null}
                                    <Link
                                      href={`/servicios/${svc.slug}`}
                                      className="text-sage hover:text-sage-dark"
                                    >
                                      Ver detalles
                                    </Link>
                                  </div>
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </Container>
      </section>

      {/* 6. Recursos gratuitos y prevención */}
      <section
        id="recursos"
        className="scroll-mt-20 border-t border-ink/10 bg-sand py-16 sm:py-24"
      >
        <Container>
          <SectionTitle
            title="Recursos gratuitos y prevención"
            description="Prácticas en video para hacer en casa y guías de cuidado cotidiano organizadas por disciplina."
          />

          <div className="mt-10 grid gap-12 lg:grid-cols-2 lg:gap-16">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h3 className="font-display text-2xl font-normal text-ink">
                  Actividades guiadas en video
                </h3>
                <Link
                  href="/actividades"
                  className="shrink-0 text-sm font-medium text-sage hover:text-sage-dark"
                >
                  Ver actividades
                </Link>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                {activityItems.length > 0
                  ? "Sesiones grabadas para respirar mejor, soltar tensión y moverte a tu ritmo."
                  : "Aún no hay videos publicados. Aquí aparecerán las prácticas organizadas por categoría."}
              </p>

              {activityItems.length > 0 ? (
                <ul className="mt-6 divide-y divide-ink/10 border-b border-t border-ink/10">
                  {activityItems.map((item) => {
                    const kindLabel = item.kind === "video" ? "Video" : "Artículo";
                    const duration =
                      item.kind === "video"
                        ? formatVideoDuration(item.videoDurationSec)
                        : null;
                    return (
                      <li key={item.id}>
                        <Link
                          href={`/actividades/${item.slug}`}
                          className="group no-underline flex items-start gap-4 py-4 transition-colors duration-150 hover:bg-mist/45 sm:px-2"
                        >
                          <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-lg border border-ink/10 bg-mist sm:w-32">
                            {item.coverImageUrl ? (
                              <img
                                src={item.coverImageUrl}
                                alt={item.title}
                                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-white text-sage">
                                <svg
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth={1.5}
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  className="h-5 w-5"
                                  aria-hidden="true"
                                >
                                  <path d="M8 6l10 6-10 6V6z" />
                                </svg>
                              </div>
                            )}
                            {item.kind === "video" && item.coverImageUrl ? (
                              <PlayBadge />
                            ) : null}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                              <span className="text-xs font-medium text-sage">
                                {item.categoryName}
                              </span>
                              <span className="text-xs text-ink-soft tabular-nums">
                                {duration ? `${kindLabel} · ${duration}` : kindLabel}
                              </span>
                            </div>
                            <p className="mt-1 font-display text-lg font-normal leading-snug text-ink transition-colors duration-150 group-hover:text-sage">
                              {item.title}
                            </p>
                            {item.summary ? (
                              <p className="mt-1 line-clamp-2 text-sm text-ink-soft">
                                {item.summary}
                              </p>
                            ) : null}
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : activityCategories.length > 0 ? (
                <ul className="mt-6 divide-y divide-ink/10 border-b border-t border-ink/10">
                  {activityCategories.map((category) => (
                    <li key={category.id}>
                      <Link
                        href={`/actividades?cat=${encodeURIComponent(category.slug)}`}
                        className="group no-underline flex items-start justify-between gap-4 py-4 transition-colors duration-150 hover:bg-mist/45 sm:px-2"
                      >
                        <div className="min-w-0">
                          <p className="font-display text-lg font-normal leading-snug text-ink transition-colors duration-150 group-hover:text-sage">
                            {category.name}
                          </p>
                          {category.description ? (
                            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                              {category.description}
                            </p>
                          ) : null}
                        </div>
                        <span className="mt-1 shrink-0 text-xs font-medium text-sage">
                          Explorar
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-6 border-t border-ink/10 pt-4 text-sm text-ink-soft">
                  Próximamente estarán disponibles las categorías de práctica guiada.
                </p>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h3 className="font-display text-2xl font-normal text-ink">
                  Información preventiva
                </h3>
                <Link
                  href="/bienestar"
                  className="shrink-0 text-sm font-medium text-sage hover:text-sage-dark"
                >
                  Ver biblioteca
                </Link>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                {preventiveItems.length > 0
                  ? "Artículos y videos educativos para entender el estrés, el descanso y el cuidado corporal."
                  : "Aún no hay piezas publicadas. La biblioteca cubrirá estas disciplinas activas."}
              </p>

              {preventiveItems.length > 0 ? (
                <ul className="mt-6 divide-y divide-ink/10 border-b border-t border-ink/10">
                  {preventiveItems.map((item) => {
                    const kindLabel = item.kind === "video" ? "Video" : "Artículo";
                    const duration =
                      item.kind === "video"
                        ? formatVideoDuration(item.videoDurationSec)
                        : null;
                    return (
                      <li key={item.id}>
                        <Link
                          href={`/bienestar/${item.slug}`}
                          className="group no-underline flex items-start gap-4 py-4 transition-colors duration-150 hover:bg-mist/45 sm:px-2"
                        >
                          {item.coverImageUrl ? (
                            <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-lg border border-ink/10 bg-mist sm:w-32">
                              <img
                                src={item.coverImageUrl}
                                alt={item.title}
                                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                              />
                              {item.kind === "video" ? <PlayBadge /> : null}
                            </div>
                          ) : null}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                              <span className="text-xs font-medium text-sage">
                                {item.categoryName}
                              </span>
                              <span className="text-xs text-ink-soft tabular-nums">
                                {duration ? `${kindLabel} · ${duration}` : kindLabel}
                              </span>
                            </div>
                            <p className="mt-1 font-display text-lg font-normal leading-snug text-ink transition-colors duration-150 group-hover:text-sage">
                              {item.title}
                            </p>
                            {item.summary ? (
                              <p className="mt-1 line-clamp-2 text-sm text-ink-soft">
                                {item.summary}
                              </p>
                            ) : null}
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : preventiveCategories.length > 0 ? (
                <ul className="mt-6 divide-y divide-ink/10 border-b border-t border-ink/10">
                  {preventiveCategories.map((category) => (
                    <li key={category.id}>
                      <Link
                        href={`/bienestar?cat=${encodeURIComponent(category.slug)}`}
                        className="group no-underline flex items-start justify-between gap-4 py-4 transition-colors duration-150 hover:bg-mist/45 sm:px-2"
                      >
                        <div className="min-w-0">
                          <p className="font-display text-lg font-normal leading-snug text-ink transition-colors duration-150 group-hover:text-sage">
                            {category.name}
                          </p>
                          {category.description ? (
                            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                              {category.description}
                            </p>
                          ) : null}
                        </div>
                        <span className="mt-1 shrink-0 text-xs font-medium text-sage">
                          Explorar
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-6 border-t border-ink/10 pt-4 text-sm text-ink-soft">
                  Próximamente estarán disponibles las disciplinas preventivas.
                </p>
              )}
            </div>
          </div>

          <p className="mt-8 text-xs text-ink-soft">
            El contenido gratuito y preventivo es informativo y no sustituye la atención médica ni psicológica individual.
          </p>
        </Container>
      </section>

      {/* 7. Sobre la profesional */}
      <section
        data-about-section
        className="border-t border-ink/10 bg-mist/40 py-16 sm:py-24"
      >
        <Container>
          <div className="grid items-center gap-10 md:grid-cols-12 lg:gap-16">
            <div className="mx-auto w-full max-w-xs md:col-span-5 md:mx-0 md:max-w-none lg:col-span-4">
              <div className="relative">
                <div
                  data-about-plane
                  aria-hidden="true"
                  className="home-about-plane absolute -bottom-3 -right-3 top-3 left-3 rounded-2xl will-change-transform"
                />
                <div className="relative z-10 aspect-[4/5] overflow-hidden rounded-2xl border border-ink/10 bg-mist">
                  <img
                    src={profile.aboutImageUrl || "/images/avatar.svg"}
                    alt={profile.professionalName}
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              </div>
            </div>

            <div className="max-w-2xl md:col-span-7 lg:col-span-8">
              <SectionTitle
                eyebrow={profile.professionalRole || undefined}
                title={profile.professionalName}
              />
              <p className="mt-5 text-base leading-relaxed text-ink-soft">
                {profile.aboutBio}
              </p>

              {profile.credentials.length > 0 ? (
                <ul className="mt-6 space-y-2.5 text-sm text-ink">
                  {profile.credentials.map((cred, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <Icon
                        name="check"
                        className="mt-0.5 h-4 w-4 shrink-0 text-sage"
                      />
                      <span>{cred}</span>
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="mt-8 flex flex-wrap gap-3">
                <Button href="/nosotros" variant="ghost">
                  Conocer más sobre mi enfoque
                </Button>
                <Button
                  href={primaryCtaHref}
                  external={primaryCtaExternal}
                  variant="primary"
                >
                  {primaryCtaLabel}
                </Button>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 8. Ubicación, contacto y Cierre Monumental */}
      <section className="border-t border-ink/10 bg-sand pb-24 pt-16 sm:pb-28 sm:pt-24">
        <Container>
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-14">
            <div className="lg:col-span-5">
              <SectionTitle
                title="Ubicación y contacto"
                description="Atención presencial con cita previa y sesiones por videollamada."
              />

              <dl className="mt-8 space-y-5 text-sm">
                {profile.address ? (
                  <div className="flex items-start gap-3">
                    <Icon name="pin" className="mt-0.5 h-4 w-4 shrink-0 text-sage" />
                    <div>
                      <dt className="font-medium text-ink">Dirección</dt>
                      <dd className="mt-0.5 text-ink-soft">
                        {profile.address}
                        {profile.city &&
                        !profile.address
                          .toLowerCase()
                          .includes(profile.city.toLowerCase())
                          ? `, ${profile.city}`
                          : ""}
                      </dd>
                    </div>
                  </div>
                ) : null}

                {profile.hoursText ? (
                  <div className="flex items-start gap-3">
                    <Icon name="clock" className="mt-0.5 h-4 w-4 shrink-0 text-sage" />
                    <div>
                      <dt className="font-medium text-ink">Horarios</dt>
                      <dd className="mt-0.5 text-ink-soft tabular-nums">
                        {profile.hoursText}
                      </dd>
                    </div>
                  </div>
                ) : null}

                {hasWa ? (
                  <div className="flex items-start gap-3">
                    <Icon name="phone" className="mt-0.5 h-4 w-4 shrink-0 text-sage" />
                    <div>
                      <dt className="font-medium text-ink">WhatsApp</dt>
                      <dd className="mt-0.5 tabular-nums">
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sage hover:text-sage-dark"
                        >
                          {profile.whatsappDisplay ||
                            `+${cleanDigits(profile.whatsappNumber)}`}
                        </a>
                      </dd>
                    </div>
                  </div>
                ) : null}

                {profile.contactEmail ? (
                  <div className="flex items-start gap-3">
                    <Icon name="mail" className="mt-0.5 h-4 w-4 shrink-0 text-sage" />
                    <div>
                      <dt className="font-medium text-ink">Correo electrónico</dt>
                      <dd className="mt-0.5">
                        <a
                          href={`mailto:${profile.contactEmail}`}
                          className="break-all text-sage hover:text-sage-dark"
                        >
                          {profile.contactEmail}
                        </a>
                      </dd>
                    </div>
                  </div>
                ) : null}
              </dl>

              <div className="mt-8 flex flex-wrap gap-3">
                <Button
                  href={primaryCtaHref}
                  external={primaryCtaExternal}
                  variant="primary"
                >
                  {primaryCtaLabel}
                </Button>
                <Button href="/contacto" variant="ghost">
                  Ir a contacto
                </Button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <MapBlock
                brandName={profile.brandName}
                address={profile.address}
                city={profile.city}
                mapQuery={profile.mapQuery}
                mapEmbedUrl={profile.mapEmbedUrl}
              />
            </div>
          </div>

          {/* Cierre Monumental */}
          <div className="home-forest-band relative mt-16 overflow-hidden rounded-3xl px-6 pb-8 pt-12 sm:mt-20 sm:px-12 sm:pb-10 sm:pt-16 lg:px-16 lg:pb-12 lg:pt-20">
            <div
              aria-hidden="true"
              className="home-paper-grain pointer-events-none absolute inset-0"
            />
            <div className="relative z-10 max-w-2xl">
              <h2 className="font-display text-3xl font-normal leading-[1.1] tracking-[-0.02em] text-[#f5efe6] sm:text-4xl lg:text-[2.75rem]">
                Da el primer paso a tu ritmo
              </h2>
              {profile.hoursText ? (
                <p className="mt-4 text-sm text-[#f5efe6]/75 tabular-nums sm:text-base">
                  {profile.hoursText}
                </p>
              ) : null}
              <div className="mt-8 flex flex-wrap items-center gap-5">
                {primaryCtaExternal ? (
                  <a
                    href={primaryCtaHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn inline-flex min-h-11 items-center justify-center rounded-(--radius-btn) bg-[#f5efe6] px-6 py-2.5 text-sm font-medium text-[#1f2a27] no-underline transition-colors duration-150 hover:bg-white"
                  >
                    {primaryCtaLabel}
                  </a>
                ) : (
                  <Link
                    href={primaryCtaHref}
                    className="btn inline-flex min-h-11 items-center justify-center rounded-(--radius-btn) bg-[#f5efe6] px-6 py-2.5 text-sm font-medium text-[#1f2a27] no-underline transition-colors duration-150 hover:bg-white"
                  >
                    {primaryCtaLabel}
                  </Link>
                )}

                {closingSecondaryExternal ? (
                  <a
                    href={closingSecondaryHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-medium text-[#f5efe6]/85 underline decoration-[#f5efe6]/35 underline-offset-4 transition-colors duration-150 hover:text-white hover:decoration-white"
                  >
                    {closingSecondaryLabel}
                  </a>
                ) : (
                  <Link
                    href={closingSecondaryHref}
                    className="text-sm font-medium text-[#f5efe6]/85 underline decoration-[#f5efe6]/35 underline-offset-4 transition-colors duration-150 hover:text-white hover:decoration-white"
                  >
                    {closingSecondaryLabel}
                  </Link>
                )}
              </div>
            </div>

            <div
              aria-hidden="true"
              className="pointer-events-none relative z-0 mt-10 select-none overflow-hidden sm:mt-12 lg:mt-14"
            >
              <p className="whitespace-nowrap font-display text-[clamp(4.5rem,14vw,12rem)] font-normal leading-[0.82] tracking-[-0.04em] text-[#f5efe6]/[0.06]">
                {profile.brandName}
              </p>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}

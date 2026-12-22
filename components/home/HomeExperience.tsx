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
  shortLabel: string;
  title: string;
  body: string;
  phaseCaption: string;
  targetProgress: number;
  points: [string, string, string];
}

const PROCESS_ACTS: ProcessAct[] = [
  {
    indexLabel: "01",
    shortLabel: "Escucha",
    title: "Primera escucha con claridad",
    body: "Conversamos sobre tu motivo de consulta, entendemos tu contexto actual y definimos objetivos realistas desde la primera sesión.",
    phaseCaption: "Apertura y escucha",
    targetProgress: 0.12,
    points: [
      "Exploramos qué te trae a consulta sin juicios ni prisas.",
      "Acordamos objetivos concretos y un ritmo viable para ti.",
      "Resolvemos dudas sobre modalidad presencial o en línea.",
    ],
  },
  {
    indexLabel: "02",
    shortLabel: "Herramientas",
    title: "Herramientas prácticas a tu ritmo",
    body: "Trabajo basado en evidencia adaptado a tu semana, en sesiones presenciales o por videollamada sin trámites innecesarios.",
    phaseCaption: "Estructura práctica",
    targetProgress: 0.5,
    points: [
      "Recursos claros para regular el estrés y organizar el descanso.",
      "Ejercicios aplicables entre sesiones según tu día a día.",
      "Revisión periódica para ajustar el plan a tus avances.",
    ],
  },
  {
    indexLabel: "03",
    shortLabel: "Autonomía",
    title: "Autonomía que se sostiene",
    body: "Seguimiento flexible y prácticas concretas para aplicar en tu vida cotidiana, respetando tu ritmo y tu proceso de cierre.",
    phaseCaption: "Equilibrio sostenido",
    targetProgress: 0.9,
    points: [
      "Espaciamos las sesiones conforme ganas seguridad y claridad.",
      "Dejamos un plan de cuidado preventivo para momentos difíciles.",
      "Puedes retomar acompañamiento cuando lo necesites.",
    ],
  },
];

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function PlayDisc({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex items-center justify-center rounded-full bg-[#12201a]/90 text-[#f8f4ee] shadow-md",
        size === "md" ? "h-11 w-11" : "h-8 w-8",
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        className={cn("translate-x-[1px]", size === "md" ? "h-4 w-4" : "h-3 w-3")}
      >
        <path d="M8 5.5v13l11-6.5-11-6.5z" />
      </svg>
    </span>
  );
}

interface ResourceBoardColumnProps {
  heading: string;
  description: string;
  viewAllHref: string;
  viewAllLabel: string;
  baseHref: string;
  items: ContentItem[];
  categories: ContentCategory[];
  emptyFallbackText: string;
}

function ResourceBoardColumn({
  heading,
  description,
  viewAllHref,
  viewAllLabel,
  baseHref,
  items,
  categories,
  emptyFallbackText,
}: ResourceBoardColumnProps) {
  const featured = items[0] ?? null;
  const rest = items.slice(1);

  return (
    <div className="flex min-w-0 flex-col">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="font-display text-2xl font-semibold tracking-[-0.02em] text-ink">
          {heading}
        </h3>
        <Link
          href={viewAllHref}
          className="shrink-0 text-sm font-medium text-sage hover:text-sage-dark"
        >
          {viewAllLabel}
        </Link>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">{description}</p>

      {featured ? (
        <div className="mt-6 flex flex-1 flex-col gap-4">
          {/* Featured poster card */}
          <article
            data-reveal-card
            className="rv-card-showcase group overflow-hidden"
          >
            <Link
              href={`${baseHref}/${featured.slug}`}
              className="block no-underline"
            >
              <div className="p-3 pb-0">
                <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[20px] bg-mist">
                  {featured.coverImageUrl ? (
                    <img
                      src={featured.coverImageUrl}
                      alt={featured.title}
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-mist text-sage">
                      {featured.kind === "video" ? (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.5}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-8 w-8 opacity-65"
                          aria-hidden="true"
                        >
                          <path d="M8 6l10 6-10 6V6z" />
                        </svg>
                      ) : (
                        <Icon name="leaf" className="h-8 w-8 opacity-60" />
                      )}
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0e1713]/55 via-transparent to-transparent" />
                  {featured.kind === "video" ? (
                    <span className="absolute bottom-3 left-3">
                      <PlayDisc size="md" />
                    </span>
                  ) : null}
                  <span className="absolute bottom-3 right-3 rounded-full bg-[#12201a]/90 px-3 py-1 font-mono text-xs text-[#f8f4ee] tabular-nums">
                    {featured.kind === "video"
                      ? formatVideoDuration(featured.videoDurationSec) || "Video"
                      : "Artículo"}
                  </span>
                </div>
              </div>

              <div className="p-5 sm:p-6">
                <p className="font-mono text-xs text-sage">{featured.categoryName}</p>
                <h4 className="mt-1.5 font-display text-xl font-semibold leading-snug tracking-[-0.018em] text-ink transition-colors duration-150 group-hover:text-sage">
                  {featured.title}
                </h4>
                {featured.summary ? (
                  <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-soft">
                    {featured.summary}
                  </p>
                ) : null}
              </div>
            </Link>
          </article>

          {/* Compact horizontal rows */}
          {rest.map((item) => {
            const kindLabel = item.kind === "video" ? "Video" : "Artículo";
            const duration =
              item.kind === "video"
                ? formatVideoDuration(item.videoDurationSec)
                : null;
            return (
              <article
                key={item.id}
                data-reveal-card
                className="rv-card-showcase group overflow-hidden"
              >
                <Link
                  href={`${baseHref}/${item.slug}`}
                  className="flex items-center gap-4 p-3 no-underline sm:gap-5 sm:p-3.5"
                >
                  <div className="relative aspect-[16/10] w-28 shrink-0 overflow-hidden rounded-[14px] bg-mist sm:w-36">
                    {item.coverImageUrl ? (
                      <img
                        src={item.coverImageUrl}
                        alt={item.title}
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-mist text-sage">
                        {item.kind === "video" ? (
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={1.5}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="h-5 w-5 opacity-65"
                            aria-hidden="true"
                          >
                            <path d="M8 6l10 6-10 6V6z" />
                          </svg>
                        ) : (
                          <Icon name="leaf" className="h-5 w-5 opacity-60" />
                        )}
                      </div>
                    )}
                    {item.kind === "video" ? (
                      <span className="absolute bottom-1.5 left-1.5">
                        <PlayDisc size="sm" />
                      </span>
                    ) : null}
                  </div>

                  <div className="min-w-0 flex-1 pr-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                      <span className="font-mono text-xs text-sage">
                        {item.categoryName}
                      </span>
                      <span className="font-mono text-xs text-ink-soft tabular-nums">
                        {duration ? `${kindLabel} · ${duration}` : kindLabel}
                      </span>
                    </div>
                    <p className="mt-1 font-display text-base font-semibold leading-snug text-ink transition-colors duration-150 group-hover:text-sage sm:text-lg">
                      {item.title}
                    </p>
                    {item.summary ? (
                      <p className="mt-1 line-clamp-1 text-sm text-ink-soft">
                        {item.summary}
                      </p>
                    ) : null}
                  </div>
                </Link>
              </article>
            );
          })}
        </div>
      ) : categories.length > 0 ? (
        <div className="mt-6 grid gap-3">
          {categories.map((category) => (
            <article
              key={category.id}
              data-reveal-card
              className="rv-card-showcase group overflow-hidden"
            >
              <Link
                href={`${baseHref}?cat=${encodeURIComponent(category.slug)}`}
                className="flex items-start justify-between gap-4 p-5 no-underline"
              >
                <div className="min-w-0">
                  <p className="font-display text-lg font-semibold leading-snug text-ink transition-colors duration-150 group-hover:text-sage">
                    {category.name}
                  </p>
                  {category.description ? (
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                      {category.description}
                    </p>
                  ) : null}
                </div>
                <span className="mt-1 shrink-0 text-xs font-medium text-sage">
                  Explorar
                </span>
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <div className="rv-card-showcase mt-6 p-6 text-sm text-ink-soft">
          {emptyFallbackText}
        </div>
      )}
    </div>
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
  const processTrackRef = useRef<HTMLElement>(null);
  const verticalBarRef = useRef<HTMLSpanElement>(null);
  const horizontalBarRef = useRef<HTMLSpanElement>(null);
  const percentLabelRef = useRef<HTMLSpanElement>(null);
  const processProgressRef = useRef<number>(0);
  const activeActRef = useRef<0 | 1 | 2>(0);

  const [activeAct, setActiveAct] = useState<0 | 1 | 2>(0);
  const [selectedServiceIdx, setSelectedServiceIdx] = useState(0);

  const showcaseServices = services.slice(0, 4);
  const safeServiceIdx =
    showcaseServices.length > 0
      ? Math.min(selectedServiceIdx, showcaseServices.length - 1)
      : 0;
  const selectedService = showcaseServices[safeServiceIdx] ?? null;

  const featuredServices = services.slice(0, 2);
  const secondaryServices = services.slice(2);
  const secondaryGridCols =
    secondaryServices.length >= 3 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2";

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
  const selectedPrice = selectedService
    ? formatPriceMxn(selectedService.priceMxn)
    : null;
  const isDarkAct = activeAct === 2;
  const currentAct = PROCESS_ACTS[activeAct];

  // Unconditional 1:1 continuous scroll progress engine for #proceso (position: sticky).
  useEffect(() => {
    const track = processTrackRef.current;
    if (!track) return;

    let rafId = 0;

    const update = () => {
      rafId = 0;
      const rect = track.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      const isDesktop = window.innerWidth >= 1024;

      if (!isDesktop) {
        return;
      }

      const p = clamp01(-rect.top / scrollable);
      processProgressRef.current = p;
      track.style.setProperty("--p", p.toFixed(4));

      if (verticalBarRef.current) {
        verticalBarRef.current.style.transform = `scaleY(${Math.max(0.04, p)})`;
      }
      if (horizontalBarRef.current) {
        horizontalBarRef.current.style.transform = `scaleX(${Math.max(0.03, p)})`;
      }
      if (percentLabelRef.current) {
        percentLabelRef.current.textContent = `${Math.round(p * 100)}%`;
      }

      const nextAct: 0 | 1 | 2 = p < 0.33 ? 0 : p < 0.66 ? 1 : 2;
      if (nextAct !== activeActRef.current) {
        activeActRef.current = nextAct;
        setActiveAct(nextAct);
      }
    };

    const scheduleUpdate = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  // GSAP scroll reveals & scrubs (non-pinning).
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      // 1. Hero entrance choreography.
      const heroItems = root.querySelectorAll("[data-hero-reveal]");
      if (heroItems.length > 0) {
        gsap.from(heroItems, {
          y: 20,
          opacity: 0,
          duration: 0.78,
          ease: "power3.out",
          stagger: 0.06,
          clearProps: "transform,opacity",
        });
      }

      const heroWindow = root.querySelector<HTMLElement>("[data-hero-window]");
      if (heroWindow) {
        gsap.from(heroWindow, {
          y: 26,
          scale: 0.985,
          opacity: 0,
          duration: 0.9,
          delay: 0.14,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
      }

      // 2. Scrubbed inset-to-wide clinic space reveal (#espacio).
      const openFrame = root.querySelector<HTMLElement>("[data-open-frame]");
      const openPhoto = root.querySelector<HTMLElement>("[data-open-photo]");
      if (openFrame) {
        gsap.fromTo(
          openFrame,
          { scale: 0.9, borderRadius: "36px" },
          {
            scale: 1,
            borderRadius: "24px",
            ease: "none",
            scrollTrigger: {
              trigger: openFrame,
              start: "top 95%",
              end: "center 55%",
              scrub: true,
              invalidateOnRefresh: true,
            },
          },
        );
      }
      if (openPhoto && openFrame) {
        gsap.fromTo(
          openPhoto,
          { scale: 1.14 },
          {
            scale: 1,
            ease: "none",
            scrollTrigger: {
              trigger: openFrame,
              start: "top 95%",
              end: "bottom 20%",
              scrub: true,
              invalidateOnRefresh: true,
            },
          },
        );
      }

      // 3. About portrait plane scrub.
      const aboutPlane = root.querySelector<HTMLElement>("[data-about-plane]");
      const aboutSection = root.querySelector<HTMLElement>("[data-about-section]");
      if (aboutPlane && aboutSection) {
        gsap.fromTo(
          aboutPlane,
          { y: -22 },
          {
            y: 22,
            ease: "none",
            scrollTrigger: {
              trigger: aboutSection,
              start: "top bottom",
              end: "bottom top",
              scrub: true,
              invalidateOnRefresh: true,
            },
          },
        );
      }

      // 4. Closing poster monumental wordmark horizontal scrub.
      const closingWordmark = root.querySelector<HTMLElement>(
        "[data-closing-wordmark]",
      );
      if (closingWordmark) {
        gsap.fromTo(
          closingWordmark,
          { x: "-4%" },
          {
            x: "4%",
            ease: "none",
            scrollTrigger: {
              trigger: closingWordmark.closest(".home-forest-band") || closingWordmark,
              start: "top bottom",
              end: "bottom top",
              scrub: true,
              invalidateOnRefresh: true,
            },
          },
        );
      }

      // 5. Card batch reveal with safety fallback so no card stays hidden.
      const revealCards = Array.from(
        root.querySelectorAll<HTMLElement>("[data-reveal-card]"),
      );
      if (revealCards.length > 0) {
        gsap.set(revealCards, { opacity: 0, y: 36, scale: 0.98 });
        ScrollTrigger.batch(revealCards, {
          start: "top 90%",
          once: true,
          onEnter: (batch) => {
            gsap.to(batch, {
              opacity: 1,
              y: 0,
              scale: 1,
              duration: 0.72,
              ease: "power3.out",
              stagger: 0.08,
              clearProps: "transform,opacity",
            });
          },
        });

        // Safety sweep for any card already above the fold after refresh.
        const revealVisible = () => {
          const vh = window.innerHeight;
          const visible = revealCards.filter((el) => {
            const style = window.getComputedStyle(el);
            if (Number(style.opacity) > 0.9) return false;
            return el.getBoundingClientRect().top < vh * 0.94;
          });
          if (visible.length > 0) {
            gsap.to(visible, {
              opacity: 1,
              y: 0,
              scale: 1,
              duration: 0.65,
              ease: "power3.out",
              stagger: 0.06,
              clearProps: "transform,opacity",
            });
          }
        };

        const refreshTimer = window.setTimeout(() => {
          ScrollTrigger.refresh();
          revealVisible();
        }, 160);

        return () => {
          window.clearTimeout(refreshTimer);
        };
      }
    });

    const settleRaf = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      window.cancelAnimationFrame(settleRaf);
      mm.revert();
    };
  }, []);

  const handleSelectAct = (index: 0 | 1 | 2) => {
    const act = PROCESS_ACTS[index];
    const track = processTrackRef.current;

    if (track && window.innerWidth >= 1024) {
      const rect = track.getBoundingClientRect();
      const trackTop = window.scrollY + rect.top;
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      const targetY = trackTop + act.targetProgress * scrollable;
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
    if (horizontalBarRef.current) {
      horizontalBarRef.current.style.transform = `scaleX(${Math.max(
        0.03,
        act.targetProgress,
      )})`;
    }
    if (percentLabelRef.current) {
      percentLabelRef.current.textContent = `${Math.round(act.targetProgress * 100)}%`;
    }
  };

  const badgeParts = [profile.professionalRole, profile.city].filter(Boolean);

  return (
    <div ref={rootRef}>
      {/* 1. Full-Bleed Atmospheric Hero + Interactive Live Service Showcase */}
      <section
        id="inicio"
        className="rv-hero-atmosphere relative overflow-x-clip pb-10 pt-[5.5rem] sm:pb-12 lg:pb-12 lg:pt-[5.75rem]"
      >
        <div
          aria-hidden="true"
          className="home-paper-grain pointer-events-none absolute inset-0"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-[radial-gradient(ellipse_60%_70%_at_50%_100%,rgba(200,113,77,0.16),transparent_72%)]"
        />

        <Container className="relative z-10">
          {/* Compact editorial header block */}
          <div className="max-w-5xl">
            {badgeParts.length > 0 ? (
              <div
                data-hero-reveal
                className="mb-3.5 inline-flex max-w-full items-center gap-2 rounded-2xl border border-[#f8f4ee]/15 bg-[#f8f4ee]/10 px-3.5 py-1.5 text-xs font-medium leading-snug text-[#f8f4ee]/90 sm:rounded-full sm:py-1"
              >
                <span className="whitespace-normal leading-snug">{badgeParts.join(" · ")}</span>
              </div>
            ) : null}

            <h1
              data-hero-reveal
              className="max-w-5xl font-display text-[clamp(2.2rem,4.1vw,3.95rem)] font-semibold leading-[1.03] tracking-[-0.038em] text-[#f8f4ee]"
            >
              {profile.heroTitle}
            </h1>

            <p
              data-hero-reveal
              className="mt-3 max-w-2xl text-base leading-relaxed text-[#f8f4ee]/78 sm:text-lg"
            >
              {profile.heroSubtitle}
            </p>

            <div
              data-hero-reveal
              className="mt-4 flex flex-wrap items-center gap-3"
            >
              {primaryCtaExternal ? (
                <a
                  href={primaryCtaHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn inline-flex min-h-11 items-center justify-center rounded-full bg-[#f8f4ee] px-6 py-3 text-sm font-semibold text-[#12201a] no-underline transition-colors duration-150 hover:bg-white"
                >
                  {primaryCtaLabel}
                </a>
              ) : (
                <Link
                  href={primaryCtaHref}
                  className="btn inline-flex min-h-11 items-center justify-center rounded-full bg-[#f8f4ee] px-6 py-3 text-sm font-semibold text-[#12201a] no-underline transition-colors duration-150 hover:bg-white"
                >
                  {primaryCtaLabel}
                </Link>
              )}

              <a
                href="#servicios"
                className="btn inline-flex min-h-11 items-center justify-center rounded-full border border-[#f8f4ee]/20 bg-[#f8f4ee]/8 px-6 py-3 text-sm font-medium text-[#f8f4ee] no-underline transition-colors duration-150 hover:bg-[#f8f4ee]/15"
              >
                Explorar servicios
              </a>

              {profile.hoursText ? (
                <span className="font-mono text-xs text-[#f8f4ee]/70 tabular-nums sm:ml-2">
                  {profile.hoursText}
                </span>
              ) : null}
            </div>
          </div>

          {/* Interactive service switcher pill bar */}
          {showcaseServices.length > 0 ? (
            <div data-hero-reveal className="mt-5">
              <div
                role="tablist"
                aria-label="Servicios destacados"
                className="rv-no-scrollbar inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-[#f8f4ee]/14 bg-[#0d1712]/55 p-1 backdrop-blur-md"
              >
                {showcaseServices.map((svc, idx) => {
                  const isActive = idx === safeServiceIdx;
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setSelectedServiceIdx(idx)}
                      className={cn(
                        "shrink-0 cursor-pointer whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-medium transition-colors duration-200 sm:text-sm",
                        isActive
                          ? "bg-[#f8f4ee] text-[#12201a] shadow-sm"
                          : "text-[#f8f4ee]/75 hover:text-[#f8f4ee]",
                      )}
                    >
                      {svc.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Elevated 3D live service showcase window */}
          <div
            data-hero-window
            className="mt-3.5 overflow-hidden rounded-[28px] border border-[#f8f4ee]/15 bg-[#12201a]/70 shadow-[0_32px_80px_-24px_rgba(0,0,0,0.65)] backdrop-blur-sm"
          >
            <div className="grid lg:grid-cols-12">
              {/* Left live service preview panel */}
              <div className="flex flex-col justify-between p-6 sm:p-7 lg:col-span-5 lg:p-7">
                {selectedService ? (
                  <div key={selectedService.id} className="flex h-full flex-col justify-between">
                    <div>
                      <p className="font-mono text-xs text-[#e09270]">
                        {selectedService.category || "Atención clínica"}
                      </p>
                      <h2 className="mt-1.5 font-display text-2xl font-semibold leading-tight tracking-[-0.025em] text-[#f8f4ee] sm:text-3xl">
                        {selectedService.name}
                      </h2>
                      {selectedService.summary ? (
                        <p className="mt-2.5 text-sm leading-relaxed text-[#f8f4ee]/75 sm:text-base">
                          {selectedService.summary}
                        </p>
                      ) : null}

                      <dl className="mt-5 flex flex-wrap items-start gap-x-7 gap-y-3 border-t border-[#f8f4ee]/12 pt-4">
                        <div className="min-w-0">
                          <dt className="text-xs text-[#f8f4ee]/60">Duración</dt>
                          <dd className="mt-1 font-mono text-sm font-medium text-[#f8f4ee] tabular-nums">
                            {selectedService.durationMin} min
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-xs text-[#f8f4ee]/60">Modalidad</dt>
                          <dd className="mt-1 font-mono text-xs font-medium text-[#f8f4ee] sm:text-sm">
                            {selectedService.modalities.map(modalityLabel).join(" / ")}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-xs text-[#f8f4ee]/60">Inversión</dt>
                          <dd className="mt-1 font-mono text-sm font-medium text-[#f8f4ee] tabular-nums">
                            {selectedPrice || "Consultar"}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-4">
                      {profile.bookingEnabled ? (
                        <Link
                          href={`/agendar?servicio=${selectedService.slug}`}
                          className="btn inline-flex min-h-10 items-center justify-center rounded-full bg-[#f8f4ee] px-5 py-2.5 text-sm font-semibold text-[#12201a] no-underline transition-colors duration-150 hover:bg-white"
                        >
                          Agendar esta sesión
                        </Link>
                      ) : (
                        <a
                          href={primaryCtaHref}
                          target={primaryCtaExternal ? "_blank" : undefined}
                          rel={primaryCtaExternal ? "noopener noreferrer" : undefined}
                          className="btn inline-flex min-h-10 items-center justify-center rounded-full bg-[#f8f4ee] px-5 py-2.5 text-sm font-semibold text-[#12201a] no-underline transition-colors duration-150 hover:bg-white"
                        >
                          {primaryCtaLabel}
                        </a>
                      )}
                      <Link
                        href={`/servicios/${selectedService.slug}`}
                        className="text-sm font-medium text-[#f8f4ee]/85 underline decoration-[#f8f4ee]/35 underline-offset-4 transition-colors duration-150 hover:text-white hover:decoration-white"
                      >
                        Ver detalles
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="flex h-full flex-col justify-between">
                    <div>
                      <p className="font-mono text-xs text-[#e09270]">
                        Atención clínica
                      </p>
                      <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.025em] text-[#f8f4ee] sm:text-3xl">
                        Sesiones presenciales y en línea
                      </h2>
                      <p className="mt-3 text-sm leading-relaxed text-[#f8f4ee]/75 sm:text-base">
                        Acompañamiento psicológico basado en evidencia, adaptado a tu ritmo y sin necesidad de crear una cuenta para agendar.
                      </p>
                    </div>
                    <div className="mt-7 flex flex-wrap items-center gap-4">
                      <a
                        href="#servicios"
                        className="btn inline-flex min-h-10 items-center justify-center rounded-full bg-[#f8f4ee] px-5 py-2.5 text-sm font-semibold text-[#12201a] no-underline transition-colors duration-150 hover:bg-white"
                      >
                        Explorar servicios
                      </a>
                    </div>
                  </div>
                )}
              </div>

              {/* Right 3D botanical stage over warmly lit clinic backdrop */}
              <div className="relative min-h-[280px] overflow-hidden border-t border-[#f8f4ee]/10 sm:min-h-[340px] lg:col-span-7 lg:min-h-[380px] lg:border-l lg:border-t-0">
                <img
                  src={heroBgSrc}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-28"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_55%_45%,rgba(200,113,77,0.12)_0%,rgba(16,28,23,0.72)_68%,rgba(13,23,18,0.92)_100%)]"
                />
                <div className="relative z-10 h-full w-full">
                  <BotanicalStage3D
                    modelUrl="/models/hero-plant.glb"
                    variant="hero"
                    className="h-[280px] w-full sm:h-[340px] lg:h-[380px]"
                  />
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 2. Pinned 3-Act Scroll-Driven Clinical Journey (native position: sticky) */}
      <section
        id="proceso"
        ref={processTrackRef}
        data-act={activeAct}
        className="rv-process-ground relative h-auto scroll-mt-20 lg:h-[290vh]"
      >
        <div className="py-16 sm:py-20 lg:sticky lg:top-0 lg:flex lg:h-screen lg:items-center lg:overflow-hidden lg:py-0">
          <Container>
            <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
              {/* Left narrative column */}
              <div className="min-w-0 lg:col-span-5">
                <div
                  className={cn(
                    "flex items-baseline justify-between gap-4 border-b pb-4 transition-colors duration-500",
                    isDarkAct ? "border-[#f6f1e9]/15" : "border-ink/12",
                  )}
                >
                  <h2
                    className={cn(
                      "font-display text-3xl font-semibold leading-tight tracking-[-0.028em] transition-colors duration-500 sm:text-4xl",
                      isDarkAct ? "text-[#f6f1e9]" : "text-ink",
                    )}
                  >
                    Cómo trabajamos
                  </h2>
                  <span
                    className={cn(
                      "shrink-0 font-mono text-sm font-medium tabular-nums transition-colors duration-500",
                      isDarkAct ? "text-[#e09270]" : "text-sage",
                    )}
                  >
                    {currentAct.indexLabel} / 03
                  </span>
                </div>

                {/* Interactive act pills */}
                <div className="mt-5 flex flex-wrap gap-2">
                  {PROCESS_ACTS.map((act, idx) => {
                    const actIndex = idx as 0 | 1 | 2;
                    const isActive = activeAct === actIndex;
                    return (
                      <button
                        key={act.indexLabel}
                        type="button"
                        onClick={() => handleSelectAct(actIndex)}
                        aria-current={isActive ? "step" : undefined}
                        className={cn(
                          "cursor-pointer rounded-full border px-3.5 py-1.5 font-mono text-xs font-medium tabular-nums transition-colors duration-300",
                          isActive
                            ? isDarkAct
                              ? "border-[#e09270] bg-[#e09270] text-[#12201a]"
                              : "border-ink bg-ink text-sand"
                            : isDarkAct
                              ? "border-[#f6f1e9]/18 bg-transparent text-[#f6f1e9]/75 hover:border-[#f6f1e9]/40 hover:text-[#f6f1e9]"
                              : "border-ink/12 bg-transparent text-ink-soft hover:border-ink/35 hover:text-ink",
                        )}
                      >
                        {act.indexLabel} {act.shortLabel}
                      </button>
                    );
                  })}
                </div>

                {/* Desktop single-act showcase with vertical continuous progress rail */}
                <div className="relative mt-7 hidden lg:block lg:pl-7">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute bottom-1 left-0 top-1 block w-[2px] transition-colors duration-500",
                      isDarkAct ? "bg-[#f6f1e9]/15" : "bg-ink/12",
                    )}
                  >
                    <span
                      ref={verticalBarRef}
                      className="block h-full w-full origin-top bg-[#e09270] will-change-transform"
                      style={{ transform: "scaleY(0.04)" }}
                    />
                  </span>

                  <div key={currentAct.indexLabel} className="rv-sticky-stage">
                    <p
                      className={cn(
                        "font-mono text-xs tabular-nums transition-colors duration-500",
                        isDarkAct ? "text-[#e09270]" : "text-sage",
                      )}
                    >
                      Paso {currentAct.indexLabel} · {currentAct.phaseCaption}
                    </p>
                    <h3
                      className={cn(
                        "mt-2 font-display text-3xl font-semibold leading-snug tracking-[-0.025em] transition-colors duration-500",
                        isDarkAct ? "text-[#f6f1e9]" : "text-ink",
                      )}
                    >
                      {currentAct.title}
                    </h3>
                    <p
                      className={cn(
                        "mt-3.5 text-base leading-relaxed transition-colors duration-500",
                        isDarkAct ? "text-[#f6f1e9]/78" : "text-ink-soft",
                      )}
                    >
                      {currentAct.body}
                    </p>

                    <ul className="mt-6 space-y-3">
                      {currentAct.points.map((point, pointIdx) => (
                        <li
                          key={pointIdx}
                          className={cn(
                            "flex items-start gap-3 text-sm leading-relaxed transition-colors duration-500",
                            isDarkAct ? "text-[#f6f1e9]/88" : "text-ink",
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              "mt-2 h-1.5 w-1.5 shrink-0 rounded-full",
                              isDarkAct ? "bg-[#e09270]" : "bg-sage",
                            )}
                          />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>

                    {activeAct === 2 ? (
                      <div className="mt-8">
                        {primaryCtaExternal ? (
                          <a
                            href={primaryCtaHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn inline-flex min-h-11 items-center justify-center rounded-full bg-[#f6f1e9] px-6 py-3 text-sm font-semibold text-[#13221c] no-underline transition-colors duration-150 hover:bg-white"
                          >
                            Agendar primera sesión
                          </a>
                        ) : (
                          <Link
                            href={primaryCtaHref}
                            className="btn inline-flex min-h-11 items-center justify-center rounded-full bg-[#f6f1e9] px-6 py-3 text-sm font-semibold text-[#13221c] no-underline transition-colors duration-150 hover:bg-white"
                          >
                            Agendar primera sesión
                          </Link>
                        )}
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Mobile stacked acts (no pinning) */}
                <ol
                  className={cn(
                    "mt-7 divide-y lg:hidden",
                    isDarkAct ? "divide-[#f6f1e9]/15" : "divide-ink/12",
                  )}
                >
                  {PROCESS_ACTS.map((act, idx) => {
                    const actIndex = idx as 0 | 1 | 2;
                    const isActive = activeAct === actIndex;
                    return (
                      <li key={act.indexLabel} className="py-5 first:pt-2 last:pb-0">
                        <button
                          type="button"
                          onClick={() => handleSelectAct(actIndex)}
                          className="w-full cursor-pointer text-left"
                        >
                          <div className="flex items-baseline gap-3">
                            <span
                              className={cn(
                                "font-mono text-xs font-medium tabular-nums",
                                isActive
                                  ? "text-[#e09270]"
                                  : isDarkAct
                                    ? "text-[#f6f1e9]/60"
                                    : "text-ink-soft",
                              )}
                            >
                              {act.indexLabel}
                            </span>
                            <h3
                              className={cn(
                                "font-display text-xl font-semibold leading-snug",
                                isDarkAct ? "text-[#f6f1e9]" : "text-ink",
                              )}
                            >
                              {act.title}
                            </h3>
                          </div>
                          <p
                            className={cn(
                              "mt-2 pl-7 text-sm leading-relaxed",
                              isDarkAct ? "text-[#f6f1e9]/75" : "text-ink-soft",
                            )}
                          >
                            {act.body}
                          </p>
                          <ul className="mt-3 space-y-1.5 pl-7">
                            {act.points.map((pt, ptIdx) => (
                              <li
                                key={ptIdx}
                                className={cn(
                                  "flex items-start gap-2 text-xs leading-relaxed",
                                  isDarkAct ? "text-[#f6f1e9]/80" : "text-ink-soft",
                                )}
                              >
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    "mt-1.5 h-1 w-1 shrink-0 rounded-full",
                                    isDarkAct ? "bg-[#e09270]" : "bg-sage",
                                  )}
                                />
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {/* Right 3D ceramic vessel gallery niche */}
              <div className="min-w-0 lg:col-span-7">
                <div
                  className={cn(
                    "overflow-hidden rounded-[28px] border transition-[background-color,border-color] duration-500",
                    isDarkAct
                      ? "border-[#f6f1e9]/15 bg-[#0d1914]/75"
                      : "home-niche border-ink/10",
                  )}
                >
                  <BotanicalStage3D
                    modelUrl="/models/process-ceramic.glb"
                    variant="process"
                    progressRef={processProgressRef}
                    className="h-[310px] w-full sm:h-[390px] lg:h-[490px]"
                  />

                  <div
                    className={cn(
                      "border-t px-6 py-4 transition-colors duration-500",
                      isDarkAct ? "border-[#f6f1e9]/15" : "border-ink/10",
                    )}
                  >
                    <div className="flex items-center justify-between gap-4 text-xs">
                      <span
                        className={cn(
                          "font-medium transition-colors duration-500",
                          isDarkAct ? "text-[#f6f1e9]" : "text-ink",
                        )}
                      >
                        {currentAct.phaseCaption}
                      </span>
                      <span
                        ref={percentLabelRef}
                        className={cn(
                          "font-mono tabular-nums transition-colors duration-500",
                          isDarkAct ? "text-[#e09270]" : "text-ink-soft",
                        )}
                      >
                        {Math.round(currentAct.targetProgress * 100)}%
                      </span>
                    </div>
                    <div
                      className={cn(
                        "mt-2.5 h-[2px] w-full overflow-hidden rounded-full",
                        isDarkAct ? "bg-[#f6f1e9]/15" : "bg-ink/12",
                      )}
                    >
                      <span
                        ref={horizontalBarRef}
                        className="block h-full w-full origin-left bg-[#e09270] will-change-transform"
                        style={{ transform: "scaleX(0.03)" }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Container>
        </div>
      </section>

      {/* 3. Scrubbed Inset-to-Wide Clinic Space Reveal */}
      <section id="espacio" className="scroll-mt-20 bg-sand py-14 sm:py-20">
        <Container>
          <figure className="m-0">
            <div
              data-open-frame
              className="relative overflow-hidden rounded-[24px] bg-mist/40 will-change-transform"
            >
              <div className="aspect-[16/10] w-full overflow-hidden sm:aspect-[16/9] lg:aspect-[21/9]">
                <img
                  data-open-photo
                  src={heroBgSrc}
                  alt={`Espacio de atención de ${profile.brandName}`}
                  className="h-full w-full object-cover will-change-transform"
                />
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0e1713]/82 via-[#0e1713]/30 to-transparent"
              />
              <figcaption className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-2 px-5 pb-4 pt-10 text-xs text-[#f8f4ee]/92 sm:px-8 sm:pb-6 sm:text-sm">
                <span className="font-medium">
                  El espacio · {profile.city || "Atención con cita previa"} · Presencial y en línea
                </span>
                {profile.address ? (
                  <span className="truncate font-mono text-xs text-[#f8f4ee]/78 tabular-nums">
                    {profile.address}
                  </span>
                ) : null}
              </figcaption>
            </div>
          </figure>
        </Container>
      </section>

      {/* 4. Alternating Showcase & Bento Grid for Services */}
      <section
        id="servicios"
        className="scroll-mt-20 border-t border-ink/10 bg-mist/50 py-16 sm:py-24"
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
            <div className="rv-card-showcase mt-8 p-6 sm:p-8">
              <p className="text-base font-semibold text-ink">
                Servicios en actualización
              </p>
              <p className="mt-1.5 text-sm text-ink-soft">
                Estamos actualizando la lista de sesiones disponibles. Escríbenos para recibir información directa.
              </p>
            </div>
          ) : (
            <div className="mt-10 space-y-6">
              {/* First 2 services: large alternating split showcase cards */}
              {featuredServices.map((svc, idx) => {
                const price = formatPriceMxn(svc.priceMxn);
                const reverse = idx === 1;
                const badgeText = price
                  ? `${svc.durationMin} min · ${price}`
                  : `${svc.durationMin} min`;

                return (
                  <article
                    key={svc.id}
                    data-reveal-card
                    className="rv-card-showcase group grid overflow-hidden lg:grid-cols-12"
                  >
                    <div
                      className={cn(
                        "p-3",
                        reverse ? "lg:order-2 lg:col-span-7" : "lg:col-span-7",
                      )}
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[20px] bg-mist lg:aspect-auto lg:h-full lg:min-h-[340px]">
                        {svc.imageUrl ? (
                          <img
                            src={svc.imageUrl}
                            alt={svc.name}
                            className="h-full w-full object-cover transition-transform duration-600 ease-out group-hover:scale-[1.04]"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-mist text-sage">
                            <Icon name="leaf" className="h-9 w-9 opacity-60" />
                          </div>
                        )}
                        <span className="absolute bottom-3.5 left-3.5 rounded-full bg-[#12201a]/90 px-3.5 py-1.5 font-mono text-xs font-medium text-[#f8f4ee] tabular-nums">
                          {badgeText}
                        </span>
                      </div>
                    </div>

                    <div
                      className={cn(
                        "flex flex-col justify-center p-6 sm:p-8 lg:p-10",
                        reverse ? "lg:order-1 lg:col-span-5" : "lg:col-span-5",
                      )}
                    >
                      <div>
                        <p className="font-mono text-xs text-sage">
                          {svc.category || "Servicios"}
                        </p>
                        <h3 className="mt-2 font-display text-2xl font-semibold leading-snug tracking-[-0.025em] text-ink sm:text-3xl">
                          <Link
                            href={`/servicios/${svc.slug}`}
                            className="no-underline hover:text-sage"
                          >
                            {svc.name}
                          </Link>
                        </h3>
                        {svc.summary ? (
                          <p className="mt-3.5 text-sm leading-relaxed text-ink-soft sm:text-base">
                            {svc.summary}
                          </p>
                        ) : null}
                      </div>

                      <div className="mt-6 border-t border-ink/10 pt-5">
                        <dl className="flex flex-wrap items-start gap-x-6 gap-y-3">
                          <div className="min-w-0">
                            <dt className="text-[11px] font-medium text-ink-soft">
                              Duración
                            </dt>
                            <dd className="mt-0.5 font-mono text-xs font-medium text-ink tabular-nums">
                              {svc.durationMin} min
                            </dd>
                          </div>
                          <div className="min-w-0">
                            <dt className="text-[11px] font-medium text-ink-soft">
                              Modalidad
                            </dt>
                            <dd className="mt-0.5 font-mono text-xs font-medium text-ink">
                              {svc.modalities.map(modalityLabel).join(" / ")}
                            </dd>
                          </div>
                          {price ? (
                            <div className="min-w-0">
                              <dt className="text-[11px] font-medium text-ink-soft">
                                Inversión
                              </dt>
                              <dd className="mt-0.5 font-mono text-xs font-medium text-ink tabular-nums">
                                {price}
                              </dd>
                            </div>
                          ) : null}
                        </dl>

                        <div className="mt-5 flex flex-wrap items-center gap-4 text-sm font-medium">
                          {profile.bookingEnabled ? (
                            <Link
                              href={`/agendar?servicio=${svc.slug}`}
                              className="btn inline-flex min-h-11 items-center justify-center rounded-full bg-sage px-5 py-2.5 text-sm font-semibold text-white no-underline transition-colors duration-150 hover:bg-sage-dark"
                            >
                              Agendar
                            </Link>
                          ) : null}
                          <Link
                            href={`/servicios/${svc.slug}`}
                            className="text-sage underline decoration-sage/40 underline-offset-4 hover:text-sage-dark hover:decoration-sage"
                          >
                            Ver detalles
                          </Link>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}

              {/* Remaining services: balanced bento grid */}
              {secondaryServices.length > 0 ? (
                <div className={cn("grid gap-6", secondaryGridCols)}>
                  {secondaryServices.map((svc) => {
                    const price = formatPriceMxn(svc.priceMxn);
                    return (
                      <article
                        key={svc.id}
                        data-reveal-card
                        className="rv-card-showcase group flex h-full flex-col overflow-hidden"
                      >
                        <div className="p-3 pb-0">
                          <div className="aspect-[16/10] overflow-hidden rounded-[20px] bg-mist">
                            {svc.imageUrl ? (
                              <img
                                src={svc.imageUrl}
                                alt={svc.name}
                                className="h-full w-full object-cover transition-transform duration-600 ease-out group-hover:scale-[1.04]"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-mist text-sage">
                                <Icon name="leaf" className="h-7 w-7 opacity-60" />
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-1 flex-col p-6">
                          <p className="font-mono text-xs text-sage">
                            {svc.category || "Servicios"}
                          </p>
                          <h3 className="mt-1.5 font-display text-xl font-semibold leading-snug tracking-[-0.018em] text-ink">
                            <Link
                              href={`/servicios/${svc.slug}`}
                              className="no-underline hover:text-sage"
                            >
                              {svc.name}
                            </Link>
                          </h3>
                          {svc.summary ? (
                            <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">
                              {svc.summary}
                            </p>
                          ) : null}

                          <div className="mt-auto pt-6">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-4 font-mono text-xs text-ink-soft tabular-nums">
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
                                  className="btn inline-flex min-h-10 items-center justify-center rounded-full bg-sage px-4 py-2 text-sm font-semibold text-white no-underline transition-colors duration-150 hover:bg-sage-dark"
                                >
                                  Agendar
                                </Link>
                              ) : null}
                              <Link
                                href={`/servicios/${svc.slug}`}
                                className="text-sage underline decoration-sage/40 underline-offset-4 hover:text-sage-dark hover:decoration-sage"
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
          )}
        </Container>
      </section>

      {/* 5. Free Guided Activities & Preventive Library Poster Board */}
      <section
        id="recursos"
        className="scroll-mt-20 border-t border-ink/10 bg-sand py-16 sm:py-24"
      >
        <Container>
          <SectionTitle
            title="Recursos gratuitos y prevención"
            description="Prácticas en video para hacer en casa y guías de cuidado cotidiano organizadas por disciplina."
          />

          <div className="mt-10 grid gap-10 lg:grid-cols-2 lg:gap-12">
            <ResourceBoardColumn
              heading="Actividades guiadas en video"
              description={
                activityItems.length > 0
                  ? "Sesiones grabadas para respirar mejor, soltar tensión y moverte a tu ritmo."
                  : "Aún no hay videos publicados. Aquí aparecerán las prácticas organizadas por categoría."
              }
              viewAllHref="/actividades"
              viewAllLabel="Ver actividades"
              baseHref="/actividades"
              items={activityItems}
              categories={activityCategories}
              emptyFallbackText="Próximamente estarán disponibles las categorías de práctica guiada."
            />

            <ResourceBoardColumn
              heading="Información preventiva"
              description={
                preventiveItems.length > 0
                  ? "Artículos y videos educativos para entender el estrés, el descanso y el cuidado corporal."
                  : "Aún no hay piezas publicadas. La biblioteca cubrirá estas disciplinas activas."
              }
              viewAllHref="/bienestar"
              viewAllLabel="Ver biblioteca"
              baseHref="/bienestar"
              items={preventiveItems}
              categories={preventiveCategories}
              emptyFallbackText="Próximamente estarán disponibles las disciplinas preventivas."
            />
          </div>

          <p className="mt-10 text-[13px] text-ink-soft">
            El contenido gratuito y preventivo es informativo y no sustituye la atención médica ni psicológica individual.
          </p>
        </Container>
      </section>

      {/* 6. About the Clinical Psychologist */}
      <section
        id="profesional"
        data-about-section
        className="scroll-mt-20 border-t border-ink/10 bg-mist/45 py-16 sm:py-24"
      >
        <Container>
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-16">
            <div className="mx-auto w-full max-w-md lg:col-span-5 lg:max-w-none">
              <div className="relative">
                <div
                  data-about-plane
                  aria-hidden="true"
                  className="home-about-plane absolute -bottom-3.5 -right-3.5 left-3.5 top-3.5 rounded-[28px] will-change-transform"
                />
                <div className="relative z-10 aspect-[4/5] overflow-hidden rounded-[28px] border border-ink/10 bg-mist">
                  <img
                    src={profile.aboutImageUrl || "/images/avatar.svg"}
                    alt={profile.professionalName}
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              </div>
            </div>

            <div className="max-w-2xl lg:col-span-7">
              <SectionTitle
                eyebrow={profile.professionalRole || undefined}
                title={profile.professionalName}
              />
              <p className="mt-5 text-base leading-relaxed text-ink-soft">
                {profile.aboutBio}
              </p>

              {profile.credentials.length > 0 ? (
                <ul className="mt-7 grid gap-3 sm:grid-cols-2">
                  {profile.credentials.map((cred, idx) => (
                    <li
                      key={idx}
                      className={cn(
                        "flex items-start gap-2.5 rounded-2xl border border-ink/10 bg-white/80 p-3.5 text-sm leading-snug text-ink",
                        profile.credentials.length % 2 === 1 &&
                          idx === profile.credentials.length - 1 &&
                          "sm:col-span-2",
                      )}
                    >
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

      {/* 7. Location, Contact & Monumental Scrubbed Closing Poster */}
      <section
        id="contacto"
        className="scroll-mt-20 border-t border-ink/10 bg-sand pb-20 pt-16 sm:pb-24 sm:pt-24"
      >
        <Container>
          <div className="grid gap-8 lg:grid-cols-12 lg:items-stretch">
            <div className="rv-card-showcase flex flex-col justify-between p-7 sm:p-9 lg:col-span-5">
              <div>
                <SectionTitle
                  title="Ubicación y contacto"
                  description="Atención presencial con cita previa y sesiones por videollamada."
                />

                <dl className="mt-8 space-y-5 text-sm">
                  {profile.address ? (
                    <div className="flex items-start gap-3">
                      <Icon name="pin" className="mt-0.5 h-4 w-4 shrink-0 text-sage" />
                      <div>
                        <dt className="font-semibold text-ink">Dirección</dt>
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
                        <dt className="font-semibold text-ink">Horarios</dt>
                        <dd className="mt-0.5 font-mono text-xs text-ink-soft tabular-nums sm:text-sm">
                          {profile.hoursText}
                        </dd>
                      </div>
                    </div>
                  ) : null}

                  {hasWa ? (
                    <div className="flex items-start gap-3">
                      <Icon name="phone" className="mt-0.5 h-4 w-4 shrink-0 text-sage" />
                      <div>
                        <dt className="font-semibold text-ink">WhatsApp</dt>
                        <dd className="mt-0.5 font-mono text-xs tabular-nums sm:text-sm">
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
                        <dt className="font-semibold text-ink">Correo electrónico</dt>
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
              </div>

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

            <div className="overflow-hidden rounded-[28px] lg:col-span-7">
              <MapBlock
                brandName={profile.brandName}
                address={profile.address}
                city={profile.city}
                mapQuery={profile.mapQuery}
                mapEmbedUrl={profile.mapEmbedUrl}
              />
            </div>
          </div>

          {/* Monumental scrubbed closing poster */}
          <div className="home-forest-band relative mt-14 overflow-hidden rounded-[32px] px-7 pb-6 pt-12 sm:mt-16 sm:px-12 sm:pt-16 lg:px-16 lg:pt-20">
            <div
              aria-hidden="true"
              className="home-paper-grain pointer-events-none absolute inset-0"
            />
            <div className="relative z-10 max-w-2xl">
              <h2 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.032em] text-[#f8f4ee] sm:text-5xl">
                Da el primer paso a tu ritmo
              </h2>
              {profile.hoursText ? (
                <p className="mt-4 font-mono text-sm text-[#f8f4ee]/72 tabular-nums">
                  {profile.hoursText}
                </p>
              ) : null}
              <div className="mt-8 flex flex-wrap items-center gap-5">
                {primaryCtaExternal ? (
                  <a
                    href={primaryCtaHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn inline-flex min-h-11 items-center justify-center rounded-full bg-[#f8f4ee] px-6 py-3 text-sm font-semibold text-[#12201a] no-underline transition-colors duration-150 hover:bg-white"
                  >
                    {primaryCtaLabel}
                  </a>
                ) : (
                  <Link
                    href={primaryCtaHref}
                    className="btn inline-flex min-h-11 items-center justify-center rounded-full bg-[#f8f4ee] px-6 py-3 text-sm font-semibold text-[#12201a] no-underline transition-colors duration-150 hover:bg-white"
                  >
                    {primaryCtaLabel}
                  </Link>
                )}

                {closingSecondaryExternal ? (
                  <a
                    href={closingSecondaryHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-medium text-[#f8f4ee]/85 underline decoration-[#f8f4ee]/35 underline-offset-4 transition-colors duration-150 hover:text-white hover:decoration-white"
                  >
                    {closingSecondaryLabel}
                  </a>
                ) : (
                  <Link
                    href={closingSecondaryHref}
                    className="text-sm font-medium text-[#f8f4ee]/85 underline decoration-[#f8f4ee]/35 underline-offset-4 transition-colors duration-150 hover:text-white hover:decoration-white"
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
              <p
                data-closing-wordmark
                className="whitespace-nowrap font-display text-[clamp(4.2rem,14.5vw,12.5rem)] font-semibold leading-[0.82] tracking-[-0.045em] text-[#f8f4ee]/[0.07] will-change-transform"
              >
                {profile.brandName}
              </p>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}

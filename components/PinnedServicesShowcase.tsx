"use client";

import { useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { Service } from "@/lib/data";
import { serviceCategories } from "@/lib/data";
import { cn, waLink } from "@/lib/utils";
import { Icon } from "@/components/ui";

gsap.registerPlugin(ScrollTrigger);

interface SegmentMeta {
  shortLabel: string;
  watermark: string;
  eyebrow: string;
  tagline: string;
  icon: React.ComponentProps<typeof Icon>["name"];
  bandClass: string;
}

const SEGMENT_META: Record<string, SegmentMeta> = {
  psicologia: {
    shortLabel: "Terapia psicológica",
    watermark: "PSICOLOGÍA",
    eyebrow: "Salud emocional y mente",
    tagline:
      "Acompañamiento clínico cercano para ansiedad, pareja, familia y bienestar cotidiano.",
    icon: "heart",
    bandClass: "from-mist/90 via-mist/55 to-sand/40",
  },
  masajes: {
    shortLabel: "Masajes terapéuticos",
    watermark: "MASAJES",
    eyebrow: "Cuerpo, postura y descarga",
    tagline:
      "Terapia manual especializada para liberar tensión profunda, calmar el estrés y recuperar movilidad.",
    icon: "leaf",
    bandClass: "from-terracotta/18 via-sand/75 to-mist/45",
  },
};

const FALLBACK_META: SegmentMeta = {
  shortLabel: "Especialidad",
  watermark: "BIENESTAR",
  eyebrow: "Atención profesional",
  tagline: "Servicios clínicos diseñados a tu ritmo.",
  icon: "leaf",
  bandClass: "from-mist/85 via-sand/60 to-mist/40",
};

const modLabel = (m: string) => (m === "enlinea" ? "En línea" : "Presencial");

interface SegmentData {
  key: string;
  label: string;
  meta: SegmentMeta;
  items: Service[];
}

function KineticServiceCard({
  service,
  meta,
  bookingEnabled,
  whatsappNumber,
  cardAttr,
}: {
  service: Service;
  meta: SegmentMeta;
  bookingEnabled: boolean;
  whatsappNumber: string;
  cardAttr: "seg1" | "seg2";
}) {
  const actionHref = bookingEnabled
    ? `/agendar?service=${service.slug}`
    : waLink(whatsappNumber, `Hola, me gustaría información sobre ${service.name}.`);
  const external = !bookingEnabled;

  return (
    /* Wrapper externo controlado EXCLUSIVAMENTE por GSAP (sin transition CSS en transform) */
    <div
      data-card-wrap={cardAttr}
      className="h-full will-change-transform"
    >
      {/* Superficie interna con micro-interacción de borde/sombra en hover (sin pelear con GSAP) */}
      <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-[0_2px_10px_rgba(31,42,39,0.04),0_12px_28px_rgba(31,42,39,0.06)] transition-[border-color,box-shadow] duration-300 hover:border-sage/45 hover:shadow-[0_14px_34px_rgba(31,42,39,0.12)] lg:rounded-[1.5rem]">
        {/* Banda superior (solo visible completa en escritorio; compacta en móvil) */}
        {service.image ? (
          <Link
            href={`/servicios/${service.slug}`}
            className="relative hidden overflow-hidden bg-mist lg:block"
            aria-label={`Ver detalle de ${service.name}`}
          >
            <img
              src={service.image}
              alt={service.name}
              width={640}
              height={360}
              loading="lazy"
              className="aspect-[16/9] w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
            <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-ink/10 bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-ink">
              <Icon name="clock" className="h-3.5 w-3.5 text-sage" />
              {service.duration} min
            </span>
          </Link>
        ) : (
          <div
            className={cn(
              "relative hidden items-center justify-between border-b border-ink/10 bg-gradient-to-br px-4 py-2.5 lg:flex",
              meta.bandClass,
            )}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-2 top-1.5 text-[10px] leading-none text-sage/35"
            >
              +
            </span>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-1.5 right-2 text-[10px] leading-none text-sage/35"
            >
              +
            </span>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-sage">
                <Icon name={meta.icon} className="h-4 w-4" />
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-0.5 text-xs font-semibold text-sage-dark">
                <Icon name="clock" className="h-3.5 w-3.5 text-sage" />
                {service.duration} min
              </span>
            </div>
            {service.price ? (
              <span className="font-display text-sm font-semibold text-sage-dark">
                {service.price}
              </span>
            ) : null}
          </div>
        )}

        {/* Contenido de tarjeta: compacto y escaneable en móvil, editorial completo en escritorio */}
        <div className="flex flex-1 flex-col gap-2 p-3.5 sm:p-4 lg:gap-2.5 lg:p-5">
          {/* Fila superior móvil: icono + título + duración */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2 lg:block">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-mist text-sage lg:hidden">
                <Icon name={meta.icon} className="h-3.5 w-3.5" />
              </span>
              <h3 className="truncate font-display text-base leading-snug text-ink lg:whitespace-normal lg:text-[1.15rem]">
                <Link
                  href={`/servicios/${service.slug}`}
                  className="no-underline transition-colors group-hover:text-sage"
                >
                  {service.name}
                </Link>
              </h3>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-mist px-2 py-0.5 text-[11px] font-semibold text-sage-dark lg:hidden">
              {service.duration} min
            </span>
          </div>

          <p className="line-clamp-1 text-xs leading-relaxed text-ink-soft lg:line-clamp-2 lg:text-sm">
            {service.description}
          </p>

          {service.forWho ? (
            <div className="hidden rounded-xl bg-sand/75 px-2.5 py-1.5 lg:block">
              <p className="line-clamp-2 text-xs leading-snug text-ink-soft">
                <span className="font-semibold text-ink">Ideal para: </span>
                {service.forWho}
              </p>
            </div>
          ) : null}

          <div className="mt-auto flex items-center justify-between gap-2 pt-1 lg:flex-col lg:items-stretch lg:gap-2.5 lg:pt-1.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-ink-soft lg:text-xs">
              {service.modalities.map((m) => (
                <span
                  key={m}
                  className="inline-flex items-center rounded-full border border-ink/10 bg-mist/60 px-2 py-0.5 text-sage-dark"
                >
                  {modLabel(m)}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <a
                href={actionHref}
                target={external ? "_blank" : undefined}
                rel={external ? "noopener" : undefined}
                className="btn inline-flex min-h-9 items-center justify-center gap-1 rounded-(--radius-btn) bg-terracotta px-3 py-1.5 text-xs font-semibold text-ink no-underline transition-colors duration-200 hover:bg-terracotta-dark lg:min-h-10 lg:flex-1 lg:px-3.5 lg:py-2 lg:text-sm"
              >
                {bookingEnabled ? "Agendar" : "Consultar"}
                <Icon name="arrow" className="h-3.5 w-3.5" />
              </a>
              <Link
                href={`/servicios/${service.slug}`}
                className="btn inline-flex min-h-9 items-center justify-center rounded-(--radius-btn) border border-ink/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-soft no-underline transition-colors hover:border-sage hover:text-sage lg:min-h-10 lg:px-3.5 lg:py-2 lg:text-sm"
              >
                Detalles
              </Link>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

/**
 * Muestra ligera y fluida de servicios con GSAP ScrollTrigger `pin: true`
 * tanto en escritorio como en teléfono móvil:
 * - Solo 2 segmentos: Terapia psicológica (3 tarjetas) + Masajes terapéuticos (3 tarjetas).
 * - 0 re-renders de React durante el scroll, 0 `blur-3xl`, 0 `backdrop-blur`.
 * - Movimiento espacial continuo en GPU (`xPercent`, `y`, `rotation`, `scale`, `autoAlpha`).
 */
export function PinnedServicesShowcase({
  services,
  bookingEnabled,
  whatsappNumber,
}: {
  services: Service[];
  bookingEnabled: boolean;
  whatsappNumber: string;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<ScrollTrigger | null>(null);

  // Selecciona estrictamente los 2 segmentos solicitados: Psicología (3) y Masajes (3)
  const segments = useMemo<SegmentData[]>(() => {
    const preferred = ["psicologia", "masajes"];
    const result: SegmentData[] = [];

    for (const key of preferred) {
      const list = services.filter((s) => s.category === key).slice(0, 3);
      if (list.length > 0) {
        const label =
          serviceCategories.find((c) => c.key === key)?.label ??
          SEGMENT_META[key]?.shortLabel ??
          key;
        result.push({
          key,
          label,
          meta: SEGMENT_META[key] ?? FALLBACK_META,
          items: list,
        });
      }
    }

    // Respaldo solo si el admin ocultó alguna de las 2 categorías preferidas
    if (result.length < 2) {
      for (const cat of serviceCategories) {
        if (result.length >= 2) break;
        if (result.some((r) => r.key === cat.key)) continue;
        const list = services.filter((s) => s.category === cat.key).slice(0, 3);
        if (list.length > 0) {
          result.push({
            key: cat.key,
            label: cat.label,
            meta: SEGMENT_META[cat.key] ?? FALLBACK_META,
            items: list,
          });
        }
      }
    }

    return result;
  }, [services]);

  const seg1 = segments[0];
  const seg2 = segments[1];

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || !seg1 || !seg2) return;

    ScrollTrigger.config({ ignoreMobileResize: true });

    const mm = gsap.matchMedia();

    const buildTimeline = (isDesktop: boolean) => {
      const bg2 = section.querySelector<HTMLElement>("[data-bg-2]");
      const wm1 = section.querySelector<HTMLElement>("[data-wm-1]");
      const wm2 = section.querySelector<HTMLElement>("[data-wm-2]");
      const pillThumb = section.querySelector<HTMLElement>("[data-pill-thumb]");
      const progressLine = section.querySelector<HTMLElement>("[data-progress-line]");
      const head1 = section.querySelector<HTMLElement>("[data-head-1]");
      const head2 = section.querySelector<HTMLElement>("[data-head-2]");
      const panel1 = section.querySelector<HTMLElement>("[data-panel-1]");
      const panel2 = section.querySelector<HTMLElement>("[data-panel-2]");
      const seg1Cards = Array.from(
        section.querySelectorAll<HTMLElement>('[data-card-wrap="seg1"]'),
      );
      const seg2Cards = Array.from(
        section.querySelectorAll<HTMLElement>('[data-card-wrap="seg2"]'),
      );

      // Estados iniciales GPU (sin parpadeo)
      gsap.set(panel1, { autoAlpha: 1, zIndex: 2 });
      gsap.set(panel2, { autoAlpha: 0, zIndex: 1 });
      gsap.set(head1, { autoAlpha: 1, y: 0 });
      gsap.set(head2, { autoAlpha: 0, y: 20 });
      gsap.set(bg2, { opacity: 0 });
      gsap.set(wm1, { xPercent: 4, opacity: 1 });
      gsap.set(wm2, { xPercent: 22, opacity: 0 });
      gsap.set(pillThumb, { xPercent: 0 });
      gsap.set(progressLine, { scaleX: 0.08 });

      // Tarjetas del segmento 1 llegan con ligera profundidad escalonada
      gsap.set(seg1Cards, {
        xPercent: 0,
        y: (i) => (isDesktop ? 16 + i * 10 : 12 + i * 6),
        rotation: 0,
        scale: 0.96,
        autoAlpha: 1,
        force3D: true,
      });

      // Tarjetas del segmento 2 preparadas fuera a la derecha con inclinación orgánica
      gsap.set(seg2Cards, {
        xPercent: isDesktop ? 112 : 105,
        y: (i) => (isDesktop ? 24 + i * 8 : 14 + i * 5),
        rotation: isDesktop ? 2.4 : 1.5,
        scale: 0.91,
        autoAlpha: 0,
        force3D: true,
      });

      const tl = gsap.timeline({
        defaults: { force3D: true },
        scrollTrigger: {
          trigger: section,
          start: isDesktop ? "top 76px" : "top 64px",
          end: isDesktop ? "+=150%" : "+=130%",
          pin: true,
          scrub: isDesktop ? 0.85 : 0.65,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      });

      triggerRef.current = tl.scrollTrigger ?? null;

      // 0.00 -> 1.00: Progreso continuo y paralaje tipográfico de fondo
      tl.to(progressLine, { scaleX: 1, ease: "none", duration: 1 }, 0);
      tl.to(wm1, { xPercent: -18, opacity: 0, ease: "none", duration: 0.55 }, 0.05);
      tl.to(wm2, { xPercent: -4, opacity: 1, ease: "none", duration: 0.55 }, 0.42);

      // 0.00 -> 0.16: Aterrizaje vivo y elástico de las 3 tarjetas de Psicología
      tl.to(
        seg1Cards,
        {
          y: 0,
          scale: 1,
          stagger: 0.03,
          duration: 0.16,
          ease: "power2.out",
        },
        0,
      );

      // 0.30 -> 0.66: Cambio de atmósfera cálida + cápsula deslizante + titulares
      tl.to(bg2, { opacity: 1, duration: 0.36, ease: "power1.inOut" }, 0.3);
      tl.to(pillThumb, { xPercent: 100, duration: 0.32, ease: "power2.inOut" }, 0.32);

      tl.to(head1, { y: -20, autoAlpha: 0, duration: 0.18, ease: "power2.in" }, 0.3);
      tl.to(head2, { y: 0, autoAlpha: 1, duration: 0.22, ease: "power2.out" }, 0.48);

      // 0.32 -> 0.60: Salida en oleada escalonada de Psicología hacia la izquierda
      tl.to(
        seg1Cards,
        {
          xPercent: isDesktop ? -112 : -105,
          y: isDesktop ? -18 : -10,
          rotation: isDesktop ? -2.4 : -1.5,
          scale: 0.9,
          autoAlpha: 0,
          stagger: 0.045,
          duration: 0.26,
          ease: "power2.inOut",
        },
        0.32,
      );
      tl.set(panel1, { autoAlpha: 0, zIndex: 1 }, 0.62);
      tl.set(panel2, { autoAlpha: 1, zIndex: 2 }, 0.39);

      // 0.40 -> 0.74: Entrada en oleada escalonada de Masajes desde la derecha
      tl.to(
        seg2Cards,
        {
          xPercent: 0,
          y: 0,
          rotation: 0,
          scale: 1,
          autoAlpha: 1,
          stagger: 0.05,
          duration: 0.28,
          ease: "power2.out",
        },
        0.4,
      );

      // 0.76 -> 1.00: Pausa cómoda de lectura + respiración sutil al liberar el pin
      tl.to(
        seg2Cards,
        {
          y: isDesktop ? -5 : -3,
          duration: 0.22,
          ease: "power1.out",
        },
        0.78,
      );

      return () => {
        triggerRef.current = null;
      };
    };

    mm.add("(min-width: 1024px)", () => buildTimeline(true));
    mm.add("(max-width: 1023px)", () => buildTimeline(false));

    return () => {
      mm.revert();
    };
  }, [seg1, seg2]);

  const jumpToSegment = (index: 0 | 1) => {
    const st = triggerRef.current;
    if (!st) return;
    const progress = index === 0 ? 0.18 : 0.82;
    const targetY = st.start + (st.end - st.start) * progress;
    window.scrollTo({ top: targetY, behavior: "smooth" });
  };

  if (!seg1 || !seg2) return null;

  return (
    <section
      ref={sectionRef}
      id="servicios"
      aria-labelledby="services-pinned-title"
      className="relative overflow-hidden border-y border-ink/10 bg-sand"
    >
      {/* Atmósferas ligeras sin blur-3xl (gradientes radiales puros en GPU) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(62% 58% at 88% 12%, color-mix(in srgb, var(--color-sage) 16%, transparent) 0%, transparent 72%), radial-gradient(48% 50% at 12% 90%, color-mix(in srgb, var(--color-mist) 65%, transparent) 0%, transparent 74%)",
        }}
      />
      <div
        data-bg-2
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 will-change-opacity"
        style={{
          background:
            "radial-gradient(65% 60% at 85% 15%, color-mix(in srgb, var(--color-terracotta) 20%, transparent) 0%, transparent 72%), radial-gradient(50% 52% at 14% 88%, color-mix(in srgb, var(--color-mist) 55%, transparent) 0%, transparent 74%)",
        }}
      />

      {/* Tipografía cinética de fondo con paralaje ligero */}
      <span
        data-wm-1
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-4 left-4 select-none font-display text-[5.5rem] font-semibold leading-none tracking-tight text-sage/[0.06] will-change-transform sm:text-[8.5rem] lg:text-[11rem]"
      >
        {seg1.meta.watermark}
      </span>
      <span
        data-wm-2
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-4 right-4 select-none font-display text-[5.5rem] font-semibold leading-none tracking-tight text-terracotta/[0.08] opacity-0 will-change-transform sm:text-[8.5rem] lg:text-[11rem]"
      >
        {seg2.meta.watermark}
      </span>

      {/* Escenario fijado (funciona tanto en teléfono móvil como en PC) */}
      <div className="relative mx-auto flex min-h-[calc(100svh-64px)] w-full max-w-6xl flex-col justify-center px-4 py-4 sm:px-6 lg:min-h-[calc(100svh-76px)] lg:py-6">
        {/* Encabezado compacto + cápsula deslizante de 2 segmentos */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 lg:gap-4">
          <div className="flex items-center gap-2.5">
            <h2
              id="services-pinned-title"
              className="font-display text-xl leading-tight text-ink sm:text-2xl lg:text-[1.85rem]"
            >
              Muestra de servicios
            </h2>
            <span className="hidden rounded-full border border-sage/20 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-sage-dark sm:inline-flex">
              Desliza para explorar
            </span>
          </div>

          <Link
            href="/servicios"
            className="group inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-sage no-underline hover:text-sage-dark sm:text-sm"
          >
            Ver todos los servicios
            <Icon
              name="arrow"
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1 sm:h-4 sm:w-4"
            />
          </Link>
        </div>

        {/* Selector visual deslizante (01 Terapia psicológica | 02 Masajes terapéuticos) */}
        <div className="mt-2.5 lg:mt-3.5">
          <div className="relative grid grid-cols-2 rounded-xl border border-ink/10 bg-white/80 p-1">
            <div
              data-pill-thumb
              aria-hidden="true"
              className="pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-lg border border-sage/35 bg-mist shadow-[0_3px_12px_rgba(31,42,39,0.08)] will-change-transform"
            />
            <button
              type="button"
              onClick={() => jumpToSegment(0)}
              className="relative z-10 flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-ink transition-colors sm:text-sm"
            >
              <span className="font-mono text-[11px] text-terracotta-dark">01</span>
              <span className="truncate">{seg1.label}</span>
            </button>
            <button
              type="button"
              onClick={() => jumpToSegment(1)}
              className="relative z-10 flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-ink transition-colors sm:text-sm"
            >
              <span className="font-mono text-[11px] text-terracotta-dark">02</span>
              <span className="truncate">{seg2.label}</span>
            </button>
          </div>

          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-ink/10">
            <div
              data-progress-line
              className="h-full w-full origin-left rounded-full bg-gradient-to-r from-sage via-sage to-terracotta will-change-transform"
            />
          </div>
        </div>

        {/* Subtítulo cinético superpuesto (Segmento 1 <-> Segmento 2) */}
        <div className="relative mt-3 min-h-[3.25rem] lg:mt-4 lg:min-h-[3.1rem]">
          <div
            data-head-1
            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-l-2 border-sage pl-3 will-change-transform"
          >
            <div className="flex flex-wrap items-baseline gap-x-2.5">
              <h3 className="font-display text-lg text-ink sm:text-xl lg:text-2xl">
                {seg1.label}
              </h3>
              <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-sage-dark">
                {seg1.meta.eyebrow}
              </span>
            </div>
            <p className="hidden max-w-md text-xs text-ink-soft lg:block xl:text-sm">
              {seg1.meta.tagline}
            </p>
          </div>

          <div
            data-head-2
            className="invisible absolute inset-0 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-l-2 border-terracotta pl-3 opacity-0 will-change-transform"
          >
            <div className="flex flex-wrap items-baseline gap-x-2.5">
              <h3 className="font-display text-lg text-ink sm:text-xl lg:text-2xl">
                {seg2.label}
              </h3>
              <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-terracotta-dark">
                {seg2.meta.eyebrow}
              </span>
            </div>
            <p className="hidden max-w-md text-xs text-ink-soft lg:block xl:text-sm">
              {seg2.meta.tagline}
            </p>
          </div>
        </div>

        {/* Escenario de tarjetas superpuestas: 3 de Psicología <-> 3 de Masajes */}
        <div className="relative mt-3 lg:mt-4">
          {/* Panel 1: Terapia psicológica (3 tarjetas) */}
          <div
            data-panel-1
            className="grid grid-cols-1 gap-2.5 lg:grid-cols-3 lg:gap-4"
          >
            {seg1.items.map((service) => (
              <KineticServiceCard
                key={service.slug}
                service={service}
                meta={seg1.meta}
                bookingEnabled={bookingEnabled}
                whatsappNumber={whatsappNumber}
                cardAttr="seg1"
              />
            ))}
          </div>

          {/* Panel 2: Masajes terapéuticos (3 tarjetas) */}
          <div
            data-panel-2
            className="invisible absolute inset-0 grid grid-cols-1 gap-2.5 opacity-0 lg:grid-cols-3 lg:gap-4"
          >
            {seg2.items.map((service) => (
              <KineticServiceCard
                key={service.slug}
                service={service}
                meta={seg2.meta}
                bookingEnabled={bookingEnabled}
                whatsappNumber={whatsappNumber}
                cardAttr="seg2"
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

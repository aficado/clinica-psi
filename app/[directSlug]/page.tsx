import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSiteProfile } from "@/lib/profile";
import { cleanDigits, waLink } from "@/lib/utils";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Icon, type IconName } from "@/components/ui";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ directSlug: string }>;
}): Promise<Metadata> {
  const { directSlug } = await params;
  const profile = getSiteProfile();

  if (!profile.directAccessSlug || directSlug !== profile.directAccessSlug) {
    return {
      robots: {
        index: false,
        follow: false,
        nocache: true,
        googleBot: { index: false, follow: false },
      },
    };
  }

  return {
    title: profile.directAccessTitle || profile.brandName,
    description: profile.directAccessSubtitle || profile.tagline,
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: {
        index: false,
        follow: false,
      },
    },
  };
}

interface DirectLinkItem {
  href: string;
  label: string;
  description: string;
  icon: IconName;
  external?: boolean;
}

export default async function DirectAccessPage({
  params,
}: {
  params: Promise<{ directSlug: string }>;
}) {
  const { directSlug } = await params;
  const profile = getSiteProfile();

  if (!profile.directAccessSlug || directSlug !== profile.directAccessSlug) {
    notFound();
  }

  const hasWa = cleanDigits(profile.whatsappNumber).length > 0;
  const waHref = waLink(
    profile.whatsappNumber,
    `Hola, me gustaría recibir información sobre ${profile.brandName}.`,
  );

  const primaryHref = profile.bookingEnabled
    ? "/agendar"
    : hasWa
      ? waHref
      : "/contacto";
  const primaryExternal = !profile.bookingEnabled && hasWa;
  const primaryLabel = profile.bookingEnabled
    ? "Agendar cita"
    : hasWa
      ? "Agendar por WhatsApp"
      : "Solicitar cita";

  const secondaryLinks: DirectLinkItem[] = [
    {
      href: "/servicios",
      label: "Servicios y terapias",
      description: "Duración, modalidad y detalles de cada sesión",
      icon: "leaf",
    },
    {
      href: "/cursos",
      label: "Cursos y clases",
      description: "Aprende nuestras prácticas paso a paso",
      icon: "sun",
    },
    {
      href: "/aula",
      label: "Aula de alumnos",
      description: "Entrar a tus cursos activos y continuar donde te quedaste",
      icon: "user",
    },
    {
      href: "/actividades",
      label: "Actividades gratuitas",
      description: "Respiración, movilidad y movimiento en video",
      icon: "clock",
    },
    {
      href: "/bienestar",
      label: "Información preventiva",
      description: "Artículos y videos por disciplina",
      icon: "shield",
    },
    ...(hasWa
      ? [
          {
            href: waHref,
            label: "WhatsApp directo",
            description: profile.whatsappDisplay || "Escribir mensaje",
            icon: "whatsapp" as IconName,
            external: true,
          },
        ]
      : []),
    {
      href: "/contacto",
      label: "Contacto y ubicación",
      description: profile.city || "Horarios, dirección y correo",
      icon: "pin",
    },
  ];

  const rowClass =
    "no-underline flex min-h-[56px] items-center gap-3.5 rounded-(--radius-card) border border-ink/10 bg-white px-4 py-3 text-ink shadow-[0_1px_2px_rgba(31,42,39,0.04)] transition-colors duration-150 hover:border-sage/45 hover:bg-mist/35";

  return (
    <div
      data-direct-access="true"
      className="mx-auto flex min-h-screen w-full max-w-lg flex-col px-4 py-6 sm:px-6 sm:py-10"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2.5 text-ink">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-mist text-sage">
            <Icon name="leaf" className="h-4 w-4" />
          </span>
          <span className="truncate font-display text-lg font-medium tracking-tight">
            {profile.brandName}
          </span>
        </div>
        <ThemeToggle />
      </div>

      <section className="mt-8 space-y-2">
        <h1 className="text-3xl font-medium leading-tight text-ink sm:text-4xl">
          {profile.directAccessTitle || "Acceso directo"}
        </h1>
        <p className="text-sm font-medium text-sage">{profile.professionalName}</p>
        {profile.directAccessSubtitle ? (
          <p className="pt-1 text-sm leading-relaxed text-ink-soft sm:text-base">
            {profile.directAccessSubtitle}
          </p>
        ) : null}
      </section>

      <nav aria-label="Accesos directos" className="mt-8 flex flex-col gap-3">
        {primaryExternal ? (
          <a
            href={primaryHref}
            target="_blank"
            rel="noopener noreferrer"
            className="no-underline flex min-h-[56px] items-center justify-between gap-3 rounded-(--radius-card) bg-sage px-5 py-3.5 text-white transition-colors duration-150 hover:bg-sage-dark"
          >
            <span className="flex min-w-0 items-center gap-3.5">
              <Icon name="whatsapp" className="h-5 w-5" />
              <span className="truncate text-base font-medium">{primaryLabel}</span>
            </span>
            <Icon name="arrow" className="h-4 w-4" />
          </a>
        ) : (
          <Link
            href={primaryHref}
            className="no-underline flex min-h-[56px] items-center justify-between gap-3 rounded-(--radius-card) bg-sage px-5 py-3.5 text-white transition-colors duration-150 hover:bg-sage-dark"
          >
            <span className="flex min-w-0 items-center gap-3.5">
              <Icon name="calendar" className="h-5 w-5" />
              <span className="truncate text-base font-medium">{primaryLabel}</span>
            </span>
            <Icon name="arrow" className="h-4 w-4" />
          </Link>
        )}

        <div className="mt-1 flex flex-col gap-2.5">
          {secondaryLinks.map((item) => {
            const content = (
              <>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-mist text-sage">
                  <Icon name={item.icon} className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">
                    {item.label}
                  </span>
                  <span className="block truncate text-xs text-ink-soft">
                    {item.description}
                  </span>
                </span>
                <Icon name="chevronRight" className="h-4 w-4 text-ink-soft" />
              </>
            );

            if (item.external) {
              return (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={rowClass}
                >
                  {content}
                </a>
              );
            }

            return (
              <Link key={item.href} href={item.href} className={rowClass}>
                {content}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="mt-auto pt-8">
        <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-ink/10 pt-5 text-xs text-ink-soft">
          <Link href="/" className="inline-flex min-h-11 items-center px-2 hover:text-sage">
            Ver página principal
          </Link>
          <Link href="/privacidad" className="inline-flex min-h-11 items-center px-2 hover:text-sage">
            Aviso de privacidad
          </Link>
        </footer>
      </div>
    </div>
  );
}

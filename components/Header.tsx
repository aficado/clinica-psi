"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn, cleanDigits, waLink } from "@/lib/utils";
import { Button, Container, Icon } from "@/components/ui";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { PublicChromeProfile } from "@/components/SiteChrome";

const NAV_ITEMS = [
  { href: "/servicios", label: "Servicios" },
  { href: "/cursos", label: "Cursos" },
  { href: "/actividades", label: "Actividades" },
  { href: "/bienestar", label: "Preventivo" },
  { href: "/nosotros", label: "Sobre mí" },
  { href: "/contacto", label: "Contacto" },
];

export function Header({ profile }: { profile: PublicChromeProfile }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const hasWa = cleanDigits(profile.whatsappNumber).length > 0;
  const ctaHref = profile.bookingEnabled
    ? "/agendar"
    : hasWa
      ? waLink(
          profile.whatsappNumber,
          `Hola, me gustaría agendar una consulta en ${profile.brandName}.`,
        )
      : "/contacto";
  const ctaExternal = !profile.bookingEnabled && hasWa;
  const ctaLabel = profile.bookingEnabled ? "Agendar cita" : hasWa ? "WhatsApp" : "Contacto";

  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-sand/95 backdrop-blur-sm">
      <Container className="flex h-16 items-center justify-between gap-4">
        <Link
          href="/"
          className="no-underline flex min-w-0 items-center gap-2.5 text-ink transition-colors hover:text-sage"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-mist text-sage">
            <Icon name="leaf" className="h-4 w-4" />
          </span>
          <span className="truncate font-display text-lg font-medium tracking-tight">
            {profile.brandName}
          </span>
        </Link>

        <nav aria-label="Navegación principal" className="hidden items-center gap-1 lg:flex">
          {NAV_ITEMS.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/" && pathname?.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "no-underline whitespace-nowrap rounded-(--radius-btn) px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-mist text-sage-dark"
                    : "text-ink-soft hover:bg-mist/60 hover:text-ink",
                )}
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle className="hidden sm:inline-flex" />
          <div className="hidden lg:block">
            <Button href={ctaHref} external={ctaExternal} variant="primary" className="whitespace-nowrap">
              {ctaLabel}
            </Button>
          </div>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="menu-movil"
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-(--radius-btn) border border-ink/15 bg-white text-ink transition-colors hover:border-sage hover:text-sage lg:hidden"
          >
            <Icon name={open ? "close" : "menu"} className="h-5 w-5" />
          </button>
        </div>
      </Container>

      {open ? (
        <div id="menu-movil" className="border-t border-ink/10 bg-sand lg:hidden">
          <Container className="flex flex-col gap-1 py-4">
            <nav aria-label="Navegación móvil" className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const active =
                  pathname === item.href ||
                  (item.href !== "/" && pathname?.startsWith(`${item.href}/`));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "no-underline flex min-h-11 items-center rounded-(--radius-btn) px-3 text-sm font-medium transition-colors",
                      active ? "bg-mist text-sage-dark" : "text-ink hover:bg-mist/60",
                    )}
                    aria-current={active ? "page" : undefined}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="mt-3 flex items-center gap-2 border-t border-ink/10 pt-4">
              <Button href={ctaHref} external={ctaExternal} variant="primary" className="flex-1">
                {ctaLabel}
              </Button>
              <ThemeToggle className="sm:hidden" />
            </div>
          </Container>
        </div>
      ) : null}
    </header>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn, cleanDigits, waLink } from "@/lib/utils";
import { Icon } from "@/components/ui";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { PublicChromeProfile } from "@/components/SiteChrome";

const NAV_ITEMS = [
  { href: "/servicios", label: "Servicios" },
  { href: "/actividades", label: "Actividades" },
  { href: "/bienestar", label: "Preventivo" },
  { href: "/nosotros", label: "Sobre mí" },
  { href: "/contacto", label: "Contacto" },
];

export function Header({ profile }: { profile: PublicChromeProfile }) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [open, setOpen] = useState(false);
  const [onDark, setOnDark] = useState(isHome);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!isHome) {
      setOnDark(false);
      return;
    }

    const probeY = 40;
    const evaluate = () => {
      const hero = document.getElementById("inicio");
      if (hero) {
        const heroRect = hero.getBoundingClientRect();
        if (heroRect.top <= probeY && heroRect.bottom > 72) {
          setOnDark(true);
          return;
        }
      }

      const proceso = document.getElementById("proceso");
      if (proceso && proceso.dataset.act === "2") {
        const procRect = proceso.getBoundingClientRect();
        if (procRect.top <= probeY && procRect.bottom > probeY) {
          setOnDark(true);
          return;
        }
      }

      setOnDark(false);
    };

    evaluate();
    window.addEventListener("scroll", evaluate, { passive: true });
    window.addEventListener("resize", evaluate, { passive: true });

    const observer = new ResizeObserver(evaluate);
    const heroEl = document.getElementById("inicio");
    const procEl = document.getElementById("proceso");
    if (heroEl) observer.observe(heroEl);
    if (procEl) observer.observe(procEl);

    let attrObserver: MutationObserver | null = null;
    if (procEl) {
      attrObserver = new MutationObserver(evaluate);
      attrObserver.observe(procEl, { attributes: true, attributeFilter: ["data-act"] });
    }

    return () => {
      window.removeEventListener("scroll", evaluate);
      window.removeEventListener("resize", evaluate);
      observer.disconnect();
      attrObserver?.disconnect();
    };
  }, [isHome]);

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

  const pillSurface = onDark ? "rv-nav-pill rv-nav-pill--dark" : "rv-nav-pill rv-nav-pill--light";
  const drawerSurface = onDark ? "rv-nav-drawer--dark" : "rv-nav-drawer--light";
  const ctaClass =
    "rv-nav-cta btn no-underline h-9 items-center justify-center rounded-xl px-4 text-[13.5px] font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98]";

  return (
    <header className="fixed left-1/2 top-3.5 z-50 w-[min(calc(100%-24px),960px)] -translate-x-1/2">
      <div
        className={cn(
          pillSurface,
          "flex h-[52px] items-center justify-between gap-3 rounded-2xl px-2.5 pl-4",
        )}
      >
        <Link
          href="/"
          className={cn(
            "no-underline flex min-w-0 items-center gap-2.5 transition-opacity hover:opacity-85",
            onDark ? "text-[#f8f4ee]" : "text-ink",
          )}
        >
          <span
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors",
              onDark
                ? "bg-[#f8f4ee]/12 text-[#f8f4ee]"
                : "bg-mist text-sage",
            )}
          >
            <Icon name="leaf" className="h-3.5 w-3.5" />
          </span>
          <span className="truncate font-display text-[15px] font-semibold tracking-[-0.02em] whitespace-nowrap">
            {profile.brandName}
          </span>
        </Link>

        <nav aria-label="Navegación principal" className="hidden items-center gap-0.5 lg:flex">
          {NAV_ITEMS.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/" && pathname?.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "no-underline whitespace-nowrap rounded-xl px-3 py-1.5 text-[13.5px] font-medium transition-colors",
                  onDark
                    ? active
                      ? "bg-[#f8f4ee]/16 text-[#f8f4ee]"
                      : "text-[#f8f4ee]/78 hover:bg-[#f8f4ee]/10 hover:text-[#f8f4ee]"
                    : active
                      ? "bg-mist text-sage-dark"
                      : "text-ink-soft hover:bg-mist/70 hover:text-ink",
                )}
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle className="rv-nav-theme-btn" />
          {ctaExternal ? (
            <a
              href={ctaHref}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(ctaClass, "hidden sm:inline-flex")}
            >
              {ctaLabel}
            </a>
          ) : (
            <Link href={ctaHref} className={cn(ctaClass, "hidden sm:inline-flex")}>
              {ctaLabel}
            </Link>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="menu-movil"
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            className={cn(
              "inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors lg:hidden",
              onDark
                ? "border-[#f8f4ee]/18 bg-[#f8f4ee]/10 text-[#f8f4ee] hover:bg-[#f8f4ee]/18"
                : "border-ink/12 bg-ink/[0.04] text-ink hover:border-sage/40 hover:text-sage",
            )}
          >
            <Icon name={open ? "close" : "menu"} className="h-4 w-4" />
          </button>
        </div>
      </div>

      {open ? (
        <div id="menu-movil" className={cn(drawerSurface, "mt-2 rounded-2xl p-2.5 lg:hidden")}>
          <nav aria-label="Navegación móvil" className="flex flex-col gap-0.5">
            {NAV_ITEMS.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== "/" && pathname?.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "no-underline flex min-h-11 items-center rounded-xl px-3.5 text-sm font-medium transition-colors",
                    onDark
                      ? active
                        ? "bg-[#f8f4ee]/16 text-[#f8f4ee]"
                        : "text-[#f8f4ee]/85 hover:bg-[#f8f4ee]/10 hover:text-[#f8f4ee]"
                      : active
                        ? "bg-mist text-sage-dark"
                        : "text-ink hover:bg-mist/70",
                  )}
                  aria-current={active ? "page" : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div
            className={cn(
              "mt-2 flex items-center gap-2 border-t pt-2.5",
              onDark ? "border-[#f8f4ee]/14" : "border-ink/10",
            )}
          >
            {ctaExternal ? (
              <a
                href={ctaHref}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(ctaClass, "inline-flex h-10 flex-1")}
              >
                {ctaLabel}
              </a>
            ) : (
              <Link href={ctaHref} className={cn(ctaClass, "inline-flex h-10 flex-1")}>
                {ctaLabel}
              </Link>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}

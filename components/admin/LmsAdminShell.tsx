"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/lib/actions";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";

export interface LmsAdminUserSummary {
  id: number;
  email: string;
  fullName: string;
  role: "admin";
}

const ICONS = {
  overview: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5z",
  courses: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z",
  submissions: "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2M9 5h6M9 14l2 2 4-4",
  enrollments: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-6 10v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m2-10 2 2 4-4",
  students: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm13 10v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  clinic: "M19 12H5m0 0 6-6m-6 6 6 6",
  switch: "M4 7h12m0 0-3-3m3 3-3 3M20 17H8m0 0 3 3m-3-3 3-3",
  logout: "M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3",
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "M18 6 6 18M6 6l12 12",
  leaf: "M12 21c-5 0-8-4-8-8 0-5 4-8 8-8 4 0 7 3 7 7 0 4-3 7-7 7zm0 0c0-6 2-9 6-11",
} as const;

function NavIcon({ name, className }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("h-4 w-4 shrink-0", className)}
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

interface NavItem {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  exact?: boolean;
  badgeKey?: "pendingExamReviews" | "pendingEnrollments";
}

const NAV_ITEMS: NavItem[] = [
  { href: "/admin/lms", label: "Resumen", icon: "overview", exact: true },
  { href: "/admin/lms/cursos", label: "Cursos", icon: "courses" },
  {
    href: "/admin/lms/entregas",
    label: "Entregas",
    icon: "submissions",
    badgeKey: "pendingExamReviews",
  },
  {
    href: "/admin/lms/inscripciones",
    label: "Inscripciones",
    icon: "enrollments",
    badgeKey: "pendingEnrollments",
  },
  { href: "/admin/lms/alumnos", label: "Alumnos", icon: "students" },
];

export function LmsAdminShell({
  user,
  brandName,
  pendingEnrollments = 0,
  pendingExamReviews = 0,
  children,
}: {
  user: LmsAdminUserSummary;
  brandName: string;
  pendingEnrollments?: number;
  pendingExamReviews?: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setDrawerOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  function isActive(href: string, exact?: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const badges: Record<"pendingExamReviews" | "pendingEnrollments", number> = {
    pendingExamReviews,
    pendingEnrollments,
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-sand text-ink">
      {/* Barra móvil */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-ink/10 bg-white px-4 lg:hidden">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Abrir menú"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-ink/10 text-ink transition-colors hover:bg-sand"
          >
            <NavIcon name="menu" />
          </button>
          <Link
            href="/admin/lms"
            className="no-underline flex min-w-0 items-center gap-2 text-ink"
          >
            <NavIcon name="leaf" className="text-sage" />
            <span className="truncate font-display text-sm font-medium">{brandName}</span>
          </Link>
        </div>
        <ThemeToggle className="min-h-9 min-w-9 rounded-lg border-ink/10 px-2" />
      </header>

      {/* Fondo drawer móvil */}
      {drawerOpen ? (
        <div
          className="fixed inset-0 z-40 bg-ink/30 lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      {/* Barra lateral fija en escritorio, drawer en móvil */}
      <aside
        aria-label="Navegación de academia"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-ink/10 bg-white transition-transform duration-200 ease-out lg:z-20 lg:translate-x-0",
          drawerOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {/* Marca */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-ink/10 px-4">
          <Link
            href="/admin/lms"
            onClick={() => setDrawerOpen(false)}
            className="no-underline flex min-w-0 items-center gap-2.5 text-ink"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-mist text-sage">
              <NavIcon name="leaf" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-medium leading-tight text-ink">
                {brandName}
              </p>
              <p className="truncate text-xs leading-tight text-ink-soft">
                Academia en línea
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Cerrar menú"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-sand hover:text-ink lg:hidden"
          >
            <NavIcon name="close" />
          </button>
        </div>

        {/* Navegación principal */}
        <nav className="flex-1 overflow-y-auto p-4">
          <div className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href, item.exact);
              const badgeCount = item.badgeKey ? badges[item.badgeKey] : 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setDrawerOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "no-underline flex h-9 items-center justify-between gap-2 rounded-lg px-3 text-sm transition-colors",
                    active
                      ? "bg-mist font-medium text-ink"
                      : "text-ink-soft hover:bg-sand hover:text-ink",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <NavIcon
                      name={item.icon}
                      className={active ? "text-sage" : "text-ink-soft"}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {badgeCount > 0 ? (
                    <span className="shrink-0 text-xs font-medium tabular-nums text-terracotta-dark">
                      {badgeCount}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Utilidades inferiores */}
        <div className="shrink-0 space-y-4 border-t border-ink/10 p-4">
          <div className="space-y-1">
            <Link
              href="/admin"
              onClick={() => setDrawerOpen(false)}
              className="no-underline flex h-8 items-center gap-2.5 rounded-lg px-3 text-xs text-ink-soft transition-colors hover:bg-sand hover:text-ink"
            >
              <NavIcon name="clinic" className="text-ink-soft" />
              <span className="truncate">Panel clínica</span>
            </Link>
            <Link
              href="/admin/entrar"
              onClick={() => setDrawerOpen(false)}
              className="no-underline flex h-8 items-center gap-2.5 rounded-lg px-3 text-xs text-ink-soft transition-colors hover:bg-sand hover:text-ink"
            >
              <NavIcon name="switch" className="text-ink-soft" />
              <span className="truncate">Cambiar panel</span>
            </Link>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-ink/10 pt-3">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-ink">{user.fullName}</p>
              <p className="truncate text-xs text-ink-soft">{user.email}</p>
            </div>
            <ThemeToggle className="min-h-8 min-w-8 shrink-0 rounded-lg border-ink/10 px-1.5 py-1" />
          </div>

          <form action={logoutAction}>
            <button
              type="submit"
              className="flex h-8 w-full items-center gap-2.5 rounded-lg px-3 text-xs text-ink-soft transition-colors hover:bg-sand hover:text-ink"
            >
              <NavIcon name="logout" className="text-ink-soft" />
              <span>Cerrar sesión</span>
            </button>
          </form>
        </div>
      </aside>

      {/* Contenido principal */}
      <main className="min-h-screen px-4 pt-6 pb-12 sm:px-6 lg:pl-68 lg:pr-8 lg:pt-8">
        <div className="mx-auto w-full max-w-[1440px]">{children}</div>
      </main>
    </div>
  );
}

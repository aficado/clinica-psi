"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { studentLogoutAction } from "@/lib/actions-lms";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Icon } from "@/components/ui";
import { cn } from "@/lib/utils";

export function AulaHeader({
  brandName,
  user,
}: {
  brandName: string;
  user: {
    fullName: string;
    email: string;
    role: "admin" | "student";
  };
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleLogout() {
    startTransition(async () => {
      await studentLogoutAction();
      router.push("/aula/login");
      router.refresh();
    });
  }

  const isDashboard = pathname === "/aula";
  const secondaryLabel =
    user.role === "admin"
      ? user.fullName.trim().toLowerCase() === "administrador"
        ? user.email
        : "Administrador"
      : user.email;

  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-sand/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-6">
          <Link
            href="/aula"
            className="no-underline flex min-w-0 items-center gap-2.5 text-ink transition-colors hover:text-sage"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-mist text-sage">
              <Icon name="leaf" className="h-4 w-4" />
            </span>
            <span className="truncate font-display text-lg font-medium tracking-tight">
              {brandName}
            </span>
          </Link>

          <nav aria-label="Navegación del aula" className="hidden items-center gap-1 md:flex">
            <Link
              href="/aula"
              aria-current={isDashboard ? "page" : undefined}
              className={cn(
                "no-underline whitespace-nowrap rounded-(--radius-btn) px-3 py-2 text-sm font-medium transition-colors",
                isDashboard
                  ? "bg-mist text-sage-dark"
                  : "text-ink-soft hover:bg-mist/60 hover:text-ink",
              )}
            >
              Mis cursos
            </Link>
            <Link
              href="/cursos"
              className="no-underline whitespace-nowrap rounded-(--radius-btn) px-3 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-mist/60 hover:text-ink"
            >
              Catálogo
            </Link>
            {user.role === "admin" ? (
              <Link
                href="/admin/lms"
                className="no-underline ml-2 inline-flex whitespace-nowrap items-center gap-1.5 rounded-(--radius-btn) border border-sage/35 bg-white px-3 py-1.5 text-sm font-medium text-sage transition-colors hover:border-sage hover:bg-mist/50"
              >
                <Icon name="chevronLeft" className="h-3.5 w-3.5" />
                <span>Volver a Admin LMS</span>
              </Link>
            ) : null}
          </nav>
        </div>

        <div className="hidden shrink-0 items-center gap-3 md:flex">
          <div className="text-right leading-tight">
            <p className="max-w-44 truncate text-sm font-medium text-ink">{user.fullName}</p>
            <p className="max-w-44 truncate text-xs text-ink-soft">{secondaryLabel}</p>
          </div>
          <ThemeToggle />
          <button
            type="button"
            onClick={handleLogout}
            disabled={isPending}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-(--radius-btn) border border-ink/15 bg-white px-3.5 text-sm font-medium text-ink transition-colors hover:border-sage hover:text-sage disabled:opacity-60"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="h-4 w-4 shrink-0"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
            <span>{isPending ? "Saliendo..." : "Salir"}</span>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-2 md:hidden">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-controls="aula-mobile-menu"
            aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-(--radius-btn) border border-ink/15 bg-white text-ink transition-colors hover:border-sage hover:text-sage"
          >
            <Icon name={menuOpen ? "close" : "menu"} className="h-5 w-5" />
          </button>
        </div>
      </div>

      {menuOpen ? (
        <div id="aula-mobile-menu" className="border-t border-ink/10 bg-sand md:hidden">
          <div className="space-y-1 px-4 py-4">
            <div className="mb-3 border-b border-ink/10 pb-3">
              <p className="truncate text-sm font-medium text-ink">{user.fullName}</p>
              <p className="truncate text-xs text-ink-soft">{secondaryLabel}</p>
            </div>
            <Link
              href="/aula"
              onClick={() => setMenuOpen(false)}
              className={cn(
                "no-underline flex min-h-11 items-center rounded-(--radius-btn) px-3 text-sm font-medium",
                isDashboard ? "bg-mist text-sage-dark" : "text-ink hover:bg-mist/60",
              )}
            >
              Mis cursos
            </Link>
            <Link
              href="/cursos"
              onClick={() => setMenuOpen(false)}
              className="no-underline flex min-h-11 items-center rounded-(--radius-btn) px-3 text-sm font-medium text-ink hover:bg-mist/60"
            >
              Catálogo de cursos
            </Link>
            {user.role === "admin" ? (
              <Link
                href="/admin/lms"
                onClick={() => setMenuOpen(false)}
                className="no-underline flex min-h-11 items-center gap-1.5 rounded-(--radius-btn) px-3 text-sm font-medium text-sage hover:bg-mist/60"
              >
                <Icon name="chevronLeft" className="h-3.5 w-3.5" />
                <span>Volver a Admin LMS</span>
              </Link>
            ) : null}
            <button
              type="button"
              onClick={handleLogout}
              disabled={isPending}
              className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-(--radius-btn) border border-ink/15 bg-white px-4 text-sm font-medium text-ink hover:border-sage hover:text-sage disabled:opacity-60"
            >
              <span>{isPending ? "Saliendo..." : "Cerrar sesión"}</span>
            </button>
          </div>
        </div>
      ) : null}
    </header>
  );
}

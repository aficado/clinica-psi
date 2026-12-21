"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { loginAction, logoutAction } from "@/lib/actions";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Icon } from "@/components/ui";
import { cn } from "@/lib/utils";

export interface AdminUserSummary {
  id: number;
  email: string;
  fullName: string;
  role: "admin";
}

const navIcons = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5z",
  calendar:
    "M8 2v4M16 2v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  layers: "M12 3 3 8l9 5 9-5-9-5zm-9 9 9 5 9-5M3 16l9 5 9-5",
  video: "M4 6a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6zm13 4 4-2.5v9L17 14",
  user: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 10a8 8 0 0 1 16 0",
  book: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm13 10v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  play: "M5 3l14 9-14 9V3z",
  external: "M14 4h6v6m0-6L10 14M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  logout: "M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3",
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "M18 6 6 18M6 6l12 12",
  leaf: "M12 21c-5 0-8-4-8-8 0-5 4-8 8-8 4 0 7 3 7 7 0 4-3 7-7 7zm0 0c0-6 2-9 6-11",
};

function NavIcon({ name, className }: { name: keyof typeof navIcons; className?: string }) {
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
      <path d={navIcons[name]} />
    </svg>
  );
}

interface NavItem {
  href: string;
  label: string;
  icon: keyof typeof navIcons;
  exact?: boolean;
  external?: boolean;
}

const CLINIC_NAV_ITEMS: NavItem[] = [
  { href: "/admin", label: "Inicio", icon: "home", exact: true },
  { href: "/admin/agenda", label: "Agenda", icon: "calendar" },
  { href: "/admin/servicios", label: "Servicios", icon: "layers" },
  { href: "/admin/contenido", label: "Contenido", icon: "video" },
  { href: "/admin/perfil", label: "Perfil y sitio", icon: "user" },
];

const LMS_NAV_ITEMS: NavItem[] = [
  { href: "/admin/lms", label: "Cursos y temario", icon: "book", exact: true },
  { href: "/admin/lms/inscripciones", label: "Inscripciones", icon: "users" },
  { href: "/aula", label: "Vista previa Aula", icon: "play", external: true },
];

export function AdminShell({
  user,
  brandName,
  pendingEnrollments,
  children,
}: {
  user: AdminUserSummary;
  brandName: string;
  pendingEnrollments?: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  function renderNavItem(item: NavItem) {
    if (item.external) {
      return (
        <Link
          key={item.href}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => setDrawerOpen(false)}
          className="no-underline flex h-9 items-center justify-between gap-2 rounded-lg px-3 text-sm text-ink-soft transition-colors hover:bg-sand hover:text-ink"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <NavIcon name={item.icon} className="text-ink-soft" />
            <span className="truncate">{item.label}</span>
          </span>
          <NavIcon name="external" className="h-3.5 w-3.5 text-ink-soft/70" />
        </Link>
      );
    }

    const active = isActive(item.href, item.exact);
    const showPendingBadge =
      item.href === "/admin/lms/inscripciones" &&
      typeof pendingEnrollments === "number" &&
      pendingEnrollments > 0;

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
        {showPendingBadge ? (
          <span className="shrink-0 rounded-full border border-terracotta/40 bg-terracotta/15 px-1.5 py-0.5 text-[11px] font-medium tabular-nums leading-none text-ink">
            {pendingEnrollments}
          </span>
        ) : null}
      </Link>
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-sand text-ink">
      {/* Barra móvil */}
      <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between border-b border-ink/10 bg-white/95 px-4 backdrop-blur lg:hidden">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Abrir menú"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-ink/10 bg-white text-ink transition-colors hover:bg-mist"
          >
            <NavIcon name="menu" />
          </button>
          <Link
            href="/admin"
            className="no-underline flex min-w-0 items-center gap-2 text-ink"
          >
            <NavIcon name="leaf" className="text-sage" />
            <span className="truncate font-display text-base font-medium">{brandName}</span>
          </Link>
        </div>
        <ThemeToggle className="min-h-10 min-w-10 rounded-lg border-ink/10 px-2.5" />
      </header>

      {/* Fondo semitransparente para drawer móvil */}
      {drawerOpen ? (
        <div
          className="fixed inset-0 z-40 bg-ink/35 lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      {/* Barra lateral fija en escritorio, drawer en móvil */}
      <aside
        aria-label="Navegación del panel"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-ink/10 bg-white transition-transform duration-200 ease-out lg:z-20 lg:translate-x-0",
          drawerOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {/* Cabecera de marca */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-ink/10 px-4">
          <Link
            href="/admin"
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
              <p className="text-xs leading-tight text-ink-soft">Panel privado</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Cerrar menú"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-mist hover:text-ink lg:hidden"
          >
            <NavIcon name="close" />
          </button>
        </div>

        {/* Navegación dividida en Clínica y Academia · LMS */}
        <nav className="flex-1 overflow-y-auto p-3">
          <div>
            <p className="mb-1.5 px-3 text-[11px] font-medium uppercase tracking-wider text-ink-soft">
              Clínica
            </p>
            <div className="space-y-1">{CLINIC_NAV_ITEMS.map(renderNavItem)}</div>
          </div>

          <div className="my-4 border-t border-ink/10" />

          <div>
            <p className="mb-1.5 px-3 text-[11px] font-medium uppercase tracking-wider text-sage">
              Academia · LMS
            </p>
            <div className="space-y-1">{LMS_NAV_ITEMS.map(renderNavItem)}</div>
          </div>

          <div className="my-4 border-t border-ink/10" />

          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setDrawerOpen(false)}
            className="no-underline flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm text-ink-soft transition-colors hover:bg-sand hover:text-ink"
          >
            <NavIcon name="external" className="text-ink-soft" />
            <span className="truncate">Ver sitio público</span>
          </Link>
        </nav>

        {/* Pie del sidebar: tema, usuario y salir */}
        <div className="shrink-0 space-y-3 border-t border-ink/10 p-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-xs text-ink-soft">Apariencia</span>
            <ThemeToggle className="min-h-8 min-w-8 rounded-lg border-ink/10 px-2 py-1" />
          </div>

          <div className="rounded-lg border border-ink/10 bg-sand/60 px-3 py-2.5">
            <p className="truncate text-sm font-medium text-ink">{user.fullName}</p>
            <p className="truncate text-xs text-ink-soft">{user.email}</p>
          </div>

          <form action={logoutAction}>
            <button
              type="submit"
              className="flex h-9 w-full items-center gap-2.5 rounded-lg border border-ink/10 bg-white px-3 text-sm text-ink-soft transition-colors hover:border-ink/20 hover:bg-sand hover:text-ink"
            >
              <NavIcon name="logout" />
              <span>Salir</span>
            </button>
          </form>
        </div>
      </aside>

      {/* Área principal */}
      <main className="min-h-screen px-4 pt-20 pb-10 sm:px-6 lg:pl-72 lg:pr-8 lg:pt-8">
        <div className="mx-auto w-full max-w-6xl">{children}</div>
      </main>
    </div>
  );
}

export function AdminLoginForm({ brandName }: { brandName: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await loginAction(email, password);
      if (!res.ok) {
        setError(res.error);
        setSubmitting(false);
        return;
      }
      router.replace("/admin");
      router.refresh();
    } catch {
      setError("No se pudo iniciar sesión. Intenta de nuevo.");
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-sand px-4 py-12">
      <div className="absolute right-4 top-4">
        <ThemeToggle className="min-h-10 min-w-10 rounded-lg border-ink/10 px-2.5" />
      </div>

      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-mist text-sage">
            <Icon name="leaf" className="h-5 w-5" />
          </span>
          <h1 className="font-display text-2xl font-medium text-ink">{brandName}</h1>
          <p className="mt-1 text-sm text-ink-soft">Acceso al panel de administración</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-ink/10 bg-white p-6 shadow-[0_1px_2px_rgba(31,42,39,0.04)]"
        >
          <div className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="mb-1.5 block text-sm font-medium text-ink">
                Correo electrónico
              </label>
              <input
                id="admin-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nombre@consultorio.com"
                className="h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="mb-1.5 block text-sm font-medium text-ink">
                Contraseña
              </label>
              <input
                id="admin-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
              />
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-lg border border-terracotta/40 bg-terracotta/10 px-3 py-2 text-sm text-ink"
              >
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="flex h-10 w-full items-center justify-center rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
            >
              {submitting ? "Ingresando…" : "Entrar"}
            </button>
          </div>
        </form>

        <div className="mt-6 text-center">
          <Link href="/" className="text-sm text-ink-soft hover:text-ink">
            Volver al sitio público
          </Link>
        </div>
      </div>
    </div>
  );
}

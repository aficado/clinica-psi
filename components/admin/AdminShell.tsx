"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/lib/admin/actions";
import { clearStoredSession } from "@/lib/admin/storage";
import type { Profile, RoleId } from "@/lib/admin/store";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui";
import { ThemeToggle } from "@/components/ThemeToggle";

type AdminIcon = React.ComponentProps<typeof Icon>["name"];

interface NavDef {
  id: string;
  label: string;
  href: string;
  icon: AdminIcon;
  roles: RoleId[];
  optionalContent?: boolean;
}

/**
 * Navegación minimalista del panel (4 pantallas principales + Blog/Gratis solo si están activos).
 * Cero ítems "Próximamente", cero duplicados, cero enlaces rotos.
 */
const NAV_ITEMS: NavDef[] = [
  { id: "inicio", label: "Inicio", href: "/admin", icon: "spark", roles: ["admin", "therapist"] },
  { id: "sitio", label: "Mi sitio", href: "/admin/sitio", icon: "leaf", roles: ["admin"] },
  { id: "servicios", label: "Servicios", href: "/admin/servicios", icon: "check", roles: ["admin", "therapist"] },
  { id: "agenda", label: "Agenda", href: "/admin/horarios", icon: "calendar", roles: ["admin", "therapist"] },
  {
    id: "contenido",
    label: "Blog y Gratis",
    href: "/admin/contenido",
    icon: "book",
    roles: ["admin", "therapist"],
    optionalContent: true,
  },
];

const roleLabels: Record<RoleId, string> = {
  admin: "Administrador",
  therapist: "Terapeuta",
  assistant: "Asistente",
};

export function AdminShell({
  profile,
  clinicName,
  showContentNav = false,
}: {
  profile: Profile;
  clinicName: string;
  showContentNav?: boolean;
}) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  async function onSignOut() {
    // Limpiar el almacenamiento local ANTES de `signOut()`, porque la server action redirige.
    clearStoredSession();
    await signOut();
  }

  const visibleNav = NAV_ITEMS.filter(
    (item) => item.roles.includes(profile.role) && (!item.optionalContent || showContentNav),
  );

  return (
    <>
      {drawerOpen ? (
        <div
          className="fixed inset-0 z-40 bg-ink/40 lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-ink/10 bg-white transition-transform duration-200 lg:translate-x-0",
          drawerOpen ? "translate-x-0" : "-translate-x-64",
        )}
      >
        <div className="flex h-16 items-center gap-2.5 border-b border-ink/10 px-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sage text-white">
            <Icon name="leaf" className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-base font-semibold text-ink">{clinicName}</p>
            <p className="text-xs text-ink-soft">Panel visual</p>
          </div>
          <button
            type="button"
            className="ml-auto flex h-10 w-10 items-center justify-center rounded-lg text-ink-soft hover:bg-mist lg:hidden"
            onClick={() => setDrawerOpen(false)}
            aria-label="Cerrar menú"
          >
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5" aria-label="Panel de administración">
          <ul className="flex flex-col gap-1.5">
            {visibleNav.map((item) => {
              const active =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold no-underline transition-colors",
                      active
                        ? "bg-sage text-white"
                        : "text-ink-soft hover:bg-mist hover:text-ink",
                    )}
                  >
                    <Icon name={item.icon} className="h-4 w-4 shrink-0" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="mt-6 border-t border-ink/10 pt-5">
            <Link
              href="/"
              target="_blank"
              rel="noopener"
              className="flex min-h-11 items-center justify-between rounded-xl border border-sage/30 bg-mist/40 px-3.5 py-2.5 text-sm font-semibold text-sage-dark no-underline transition-colors hover:bg-mist"
            >
              <span>Ver sitio público</span>
              <Icon name="arrow" className="h-4 w-4" />
            </Link>
          </div>
        </nav>

        <div className="border-t border-ink/10 p-3.5">
          <div className="flex items-center gap-3 rounded-xl bg-mist/60 px-3 py-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sage text-sm font-semibold text-white">
              {(profile.full_name ?? profile.email).charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">
                {profile.full_name ?? profile.email}
              </p>
              <p className="truncate text-xs text-ink-soft">{roleLabels[profile.role]}</p>
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-2">
            <ThemeToggle label="Tema" className="flex-1 justify-center" />
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-(--radius-btn) border border-ink/15 bg-white px-3 text-sm font-semibold text-ink-soft transition-colors hover:border-terracotta hover:text-terracotta-dark"
            >
              Salir
            </button>
          </div>
        </div>
      </aside>

      <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center gap-3 border-b border-ink/10 bg-white/95 px-4 backdrop-blur lg:hidden">
        <button
          type="button"
          className="flex h-11 w-11 items-center justify-center rounded-lg text-ink hover:bg-mist"
          onClick={() => setDrawerOpen(true)}
          aria-label="Abrir menú"
        >
          <Icon name="menu" className="h-5 w-5" />
        </button>
        <p className="truncate font-display text-base font-semibold text-ink">{clinicName}</p>
        <ThemeToggle className="ml-auto" />
      </header>
    </>
  );
}

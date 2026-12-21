import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction } from "@/lib/actions";
import { getCurrentAdmin } from "@/lib/auth";
import { countLmsStats } from "@/lib/lms";
import { getSiteProfile } from "@/lib/profile";
import { countUpcomingAppointments } from "@/lib/schedule";
import { listAllServices } from "@/lib/services";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Icon } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AdminPanelChooserPage() {
  const user = await getCurrentAdmin();
  if (!user) {
    redirect("/admin/login");
  }

  const profile = getSiteProfile();
  const upcomingCount = countUpcomingAppointments();
  const visibleServices = listAllServices().filter((s) => s.visible).length;
  const lmsStats = countLmsStats();

  const clinicSummary = `${upcomingCount} ${upcomingCount === 1 ? "cita próxima" : "citas próximas"} · ${visibleServices} ${visibleServices === 1 ? "servicio" : "servicios"}`;
  const lmsSummary = `${lmsStats.cursosPublicados} ${lmsStats.cursosPublicados === 1 ? "curso publicado" : "cursos publicados"} · ${lmsStats.inscripcionesPendientes} ${lmsStats.inscripcionesPendientes === 1 ? "pendiente" : "pendientes"}`;

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-sand px-4 py-12 text-ink">
      <div className="absolute right-4 top-4">
        <ThemeToggle className="min-h-10 min-w-10 rounded-lg border-ink/10 px-2.5" />
      </div>

      <main className="w-full max-w-2xl">
        <header className="flex flex-col items-center text-center">
          <div className="flex items-center gap-2.5 text-ink">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-mist text-sage">
              <Icon name="leaf" className="h-[18px] w-[18px]" />
            </span>
            <span className="font-display text-base font-medium">{profile.brandName}</span>
          </div>
          <h1 className="mt-6 font-display text-2xl font-medium text-ink sm:text-3xl">
            Elige un panel
          </h1>
          <p className="mt-1 text-sm text-ink-soft">{user.email}</p>
        </header>

        <nav
          aria-label="Paneles disponibles"
          className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <Link
            href="/admin"
            className="no-underline group flex h-full flex-col justify-between gap-6 rounded-xl border border-ink/10 bg-white p-6 transition-colors hover:border-sage/50 hover:bg-mist/25"
          >
            <div className="flex items-center justify-between gap-2">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-[18px] w-[18px] text-ink-soft transition-colors group-hover:text-sage"
                aria-hidden="true"
              >
                <path d="M8 2v4M16 2v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
              </svg>
              <Icon
                name="arrow"
                className="h-4 w-4 text-ink-soft transition-colors group-hover:text-sage"
              />
            </div>
            <div>
              <h2 className="font-display text-lg font-medium text-ink">Clínica y citas</h2>
              <p className="mt-1 text-sm tabular-nums text-ink-soft">{clinicSummary}</p>
            </div>
          </Link>

          <Link
            href="/admin/lms"
            className="no-underline group flex h-full flex-col justify-between gap-6 rounded-xl border border-ink/10 bg-white p-6 transition-colors hover:border-sage/50 hover:bg-mist/25"
          >
            <div className="flex items-center justify-between gap-2">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-[18px] w-[18px] text-ink-soft transition-colors group-hover:text-sage"
                aria-hidden="true"
              >
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
              <Icon
                name="arrow"
                className="h-4 w-4 text-ink-soft transition-colors group-hover:text-sage"
              />
            </div>
            <div>
              <h2 className="font-display text-lg font-medium text-ink">Academia · LMS</h2>
              <p className="mt-1 flex items-center gap-2 text-sm tabular-nums text-ink-soft">
                {lmsStats.inscripcionesPendientes > 0 ? (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full bg-terracotta"
                    aria-hidden="true"
                  />
                ) : null}
                <span>{lmsSummary}</span>
              </p>
            </div>
          </Link>
        </nav>

        <footer className="mt-8 flex items-center justify-center gap-3 text-sm text-ink-soft">
          <Link href="/" className="no-underline text-ink-soft transition-colors hover:text-ink">
            Ver sitio
          </Link>
          <span className="text-ink/20" aria-hidden="true">
            ·
          </span>
          <form action={logoutAction}>
            <button
              type="submit"
              className="cursor-pointer text-ink-soft transition-colors hover:text-ink"
            >
              Salir
            </button>
          </form>
        </footer>
      </main>
    </div>
  );
}

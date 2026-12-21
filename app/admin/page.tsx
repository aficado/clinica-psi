import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { countContentStats } from "@/lib/content";
import { getSiteProfile } from "@/lib/profile";
import { listAllServices } from "@/lib/services";
import { countUpcomingAppointments, listAppointments, listExceptions } from "@/lib/schedule";
import { todayIsoInTz } from "@/lib/tz";
import { modalityLabel, timeLabel } from "@/lib/utils";
import { Icon } from "@/components/ui";

export const dynamic = "force-dynamic";

const QUICK_LINKS = [
  { href: "/admin/agenda", title: "Agenda" },
  { href: "/admin/servicios", title: "Servicios" },
  { href: "/admin/perfil", title: "Perfil y sitio" },
];

export default async function AdminHomePage() {
  const user = await getCurrentAdmin();
  if (!user) {
    redirect("/admin/login");
  }

  const profile = getSiteProfile();
  const todayIso = todayIsoInTz(profile.timeZone);
  const services = listAllServices();
  const visibleServices = services.filter((s) => s.visible).length;
  const upcomingCount = countUpcomingAppointments();
  const activeExceptions = listExceptions().filter((ex) => ex.dateTo >= todayIso).length;
  const contentStats = countContentStats();
  const upcomingList = listAppointments()
    .filter((a) => a.status === "confirmada" && !a.isPast)
    .slice(0, 5);

  const metrics = [
    {
      label: "Servicios visibles",
      value: String(visibleServices),
      detail: `${services.length} registrados`,
    },
    {
      label: "Citas próximas",
      value: String(upcomingCount),
      detail: upcomingCount === 1 ? "Confirmada" : "Confirmadas",
    },
    {
      label: "Bloqueos activos",
      value: String(activeExceptions),
      detail: activeExceptions === 0 ? "Sin excepciones" : "Desde hoy",
    },
    {
      label: "Estado de agenda",
      value: profile.bookingEnabled ? "Abierta" : "Pausada",
      detail: `Ventana de ${profile.bookingWindowDays} días`,
    },
  ];

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-medium text-ink sm:text-3xl">Inicio</h1>
        <p className="text-sm text-ink-soft">
          {profile.brandName} · {profile.timeZone}
        </p>
      </header>

      {/* 4 métricas reales */}
      <section
        aria-label="Métricas de clínica"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {metrics.map((m) => (
          <div key={m.label} className="rounded-xl border border-ink/10 bg-white p-5">
            <p className="text-sm text-ink-soft">{m.label}</p>
            <p className="mt-2 font-display text-3xl font-medium tabular-nums text-ink">
              {m.value}
            </p>
            <p className="mt-1 text-xs text-ink-soft">{m.detail}</p>
          </div>
        ))}
      </section>

      {/* Accesos rápidos */}
      <section aria-label="Accesos rápidos" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {QUICK_LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="no-underline group flex items-center justify-between gap-2 rounded-xl border border-ink/10 bg-white px-5 py-4 transition-colors hover:border-sage/50 hover:bg-mist/25"
          >
            <span className="font-display text-base font-medium text-ink">{item.title}</span>
            <Icon
              name="arrow"
              className="h-4 w-4 text-ink-soft transition-colors group-hover:text-sage"
            />
          </Link>
        ))}
      </section>

      {/* Contenido gratuito y acceso directo */}
      <section
        aria-label="Contenido gratuito y acceso directo"
        className="grid grid-cols-1 gap-4 lg:grid-cols-3"
      >
        <div className="rounded-xl border border-ink/10 bg-white p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-medium text-ink">Contenido gratuito</h2>
            <Link
              href="/admin/contenido"
              className="no-underline text-sm text-sage hover:text-sage-dark"
            >
              Administrar
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-ink/10 bg-sand/40 p-4">
              <p className="text-xs text-ink-soft">Actividades</p>
              <p className="mt-1 font-display text-2xl font-medium tabular-nums text-ink">
                {contentStats.actividadesPublicadas}
              </p>
              <p className="mt-1 text-xs tabular-nums text-ink-soft">
                Publicadas · {contentStats.actividadesBorrador}{" "}
                {contentStats.actividadesBorrador === 1 ? "borrador" : "borradores"}
              </p>
            </div>
            <div className="rounded-lg border border-ink/10 bg-sand/40 p-4">
              <p className="text-xs text-ink-soft">Biblioteca preventiva</p>
              <p className="mt-1 font-display text-2xl font-medium tabular-nums text-ink">
                {contentStats.preventivoPublicado}
              </p>
              <p className="mt-1 text-xs tabular-nums text-ink-soft">
                Publicadas · {contentStats.preventivoBorrador}{" "}
                {contentStats.preventivoBorrador === 1 ? "borrador" : "borradores"}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-xl border border-ink/10 bg-white p-5">
          <div className="space-y-1">
            <p className="text-xs text-ink-soft">Acceso directo</p>
            <p className="font-display text-base font-medium text-ink">
              /{profile.directAccessSlug}
            </p>
            <p className="text-xs text-ink-soft">
              {profile.directAccessTitle &&
              profile.directAccessTitle.trim().toLowerCase() !== "acceso directo"
                ? profile.directAccessTitle
                : "Enlace compartible"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/${profile.directAccessSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="no-underline inline-flex h-9 items-center justify-center rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-mist"
            >
              Abrir vista
            </a>
            <Link
              href="/admin/perfil#acceso-directo"
              className="no-underline inline-flex h-9 items-center justify-center rounded-lg px-2.5 text-xs font-medium text-sage transition-colors hover:bg-mist/60 hover:text-sage-dark"
            >
              Configurar
            </Link>
          </div>
        </div>
      </section>

      {/* Próximas citas */}
      <section aria-label="Próximas citas" className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-medium text-ink">Próximas citas</h2>
          <Link href="/admin/agenda" className="no-underline text-sm text-sage hover:text-sage-dark">
            Ver agenda
          </Link>
        </div>

        <div className="overflow-hidden rounded-xl border border-ink/10 bg-white">
          {upcomingList.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-ink-soft">
              Sin citas próximas
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead className="border-b border-ink/10 bg-sand/50 text-xs font-medium text-ink-soft">
                  <tr>
                    <th className="px-4 py-3 font-medium">Fecha y hora</th>
                    <th className="px-4 py-3 font-medium">Paciente</th>
                    <th className="px-4 py-3 font-medium">Servicio</th>
                    <th className="px-4 py-3 font-medium">Modalidad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/10">
                  {upcomingList.map((appt) => (
                    <tr key={appt.id} className="transition-colors hover:bg-sand/30">
                      <td className="px-4 py-3 tabular-nums text-ink">
                        {appt.dateIso} · {timeLabel(appt.hour)}
                      </td>
                      <td className="px-4 py-3 text-ink">{appt.patientName}</td>
                      <td className="px-4 py-3 text-ink-soft">{appt.serviceName}</td>
                      <td className="px-4 py-3 text-ink-soft">{modalityLabel(appt.modality)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

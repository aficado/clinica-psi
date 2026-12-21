import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { countContentStats } from "@/lib/content";
import { countLmsStats } from "@/lib/lms";
import { getSiteProfile } from "@/lib/profile";
import { listAllServices } from "@/lib/services";
import { countUpcomingAppointments, listAppointments, listExceptions } from "@/lib/schedule";
import { todayIsoInTz } from "@/lib/tz";
import { cn, modalityLabel, timeLabel } from "@/lib/utils";
import { Icon } from "@/components/ui";

export const dynamic = "force-dynamic";

const QUICK_LINKS = [
  {
    href: "/admin/agenda",
    title: "Agenda",
    description: "Gestiona citas próximas, bloqueos del calendario, horario semanal y avisos.",
  },
  {
    href: "/admin/servicios",
    title: "Servicios",
    description: "Crea, ordena, edita o pausa los servicios visibles en el sitio público.",
  },
  {
    href: "/admin/perfil",
    title: "Perfil y sitio",
    description: "Actualiza portada, biografía, credenciales, WhatsApp, dirección y redes.",
  },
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
  const lmsStats = countLmsStats();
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
      detail: upcomingCount === 1 ? "Confirmada por atender" : "Confirmadas por atender",
    },
    {
      label: "Bloqueos activos",
      value: String(activeExceptions),
      detail: activeExceptions === 0 ? "Sin excepciones vigentes" : "Desde hoy en adelante",
    },
    {
      label: "Estado de agenda",
      value: profile.bookingEnabled ? "Abierta" : "Pausada",
      detail: `Ventana de ${profile.bookingWindowDays} días`,
    },
  ];

  const hasPendingEnrollments = lmsStats.inscripcionesPendientes > 0;

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-medium text-ink sm:text-3xl">Inicio</h1>
        <p className="text-sm text-ink-soft">
          Resumen operativo de {profile.brandName} · Zona horaria {profile.timeZone}
        </p>
      </header>

      {/* 4 métricas reales */}
      <section aria-label="Resumen operativo" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="rounded-xl border border-ink/10 bg-white p-5"
          >
            <p className="text-sm text-ink-soft">{m.label}</p>
            <p className="mt-2 font-display text-3xl font-medium tabular-nums text-ink">
              {m.value}
            </p>
            <p className="mt-1 text-xs text-ink-soft">{m.detail}</p>
          </div>
        ))}
      </section>

      {/* Resumen del apartado Academia · LMS */}
      <section
        aria-label="Academia LMS"
        className={cn(
          "rounded-xl border bg-white p-5",
          hasPendingEnrollments ? "border-terracotta/50" : "border-ink/10",
        )}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-medium uppercase tracking-wider text-sage">
                Academia · LMS
              </p>
              {hasPendingEnrollments ? (
                <span className="inline-flex items-center rounded-full border border-terracotta/40 bg-terracotta/15 px-2.5 py-0.5 text-xs font-medium tabular-nums text-ink">
                  {lmsStats.inscripcionesPendientes}{" "}
                  {lmsStats.inscripcionesPendientes === 1
                    ? "inscripción pendiente"
                    : "inscripciones pendientes"}
                </span>
              ) : null}
            </div>
            <h2 className="font-display text-lg font-medium text-ink">
              Cursos en línea y alumnos
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/lms"
              className="no-underline inline-flex h-9 items-center justify-center rounded-lg border border-ink/15 bg-white px-3.5 text-xs font-medium text-ink transition-colors hover:bg-mist"
            >
              Cursos y temario
            </Link>
            <Link
              href="/admin/lms/inscripciones"
              className={cn(
                "no-underline inline-flex h-9 items-center justify-center rounded-lg px-3.5 text-xs font-medium transition-colors",
                hasPendingEnrollments
                  ? "bg-terracotta text-ink hover:bg-terracotta-dark"
                  : "bg-sage text-white hover:bg-sage-dark",
              )}
            >
              {hasPendingEnrollments ? "Revisar pendientes" : "Inscripciones"}
            </Link>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-lg border border-ink/10 bg-sand/40 p-3.5">
            <p className="text-xs text-ink-soft">Cursos publicados</p>
            <p className="mt-1 font-display text-2xl font-medium tabular-nums text-ink">
              {lmsStats.cursosPublicados}
            </p>
            <p className="mt-0.5 text-xs tabular-nums text-ink-soft">
              {lmsStats.cursosBorrador}{" "}
              {lmsStats.cursosBorrador === 1 ? "borrador" : "borradores"}
            </p>
          </div>
          <div
            className={cn(
              "rounded-lg border p-3.5",
              hasPendingEnrollments
                ? "border-terracotta/40 bg-terracotta/10"
                : "border-ink/10 bg-sand/40",
            )}
          >
            <p className="text-xs text-ink-soft">Pendientes por activar</p>
            <p className="mt-1 font-display text-2xl font-medium tabular-nums text-ink">
              {lmsStats.inscripcionesPendientes}
            </p>
            <p className="mt-0.5 text-xs text-ink-soft">
              {hasPendingEnrollments ? "Requiere validación" : "Todo al día"}
            </p>
          </div>
          <div className="rounded-lg border border-ink/10 bg-sand/40 p-3.5">
            <p className="text-xs text-ink-soft">Inscripciones activas</p>
            <p className="mt-1 font-display text-2xl font-medium tabular-nums text-ink">
              {lmsStats.inscripcionesActivas}
            </p>
            <p className="mt-0.5 text-xs text-ink-soft">Con acceso al aula</p>
          </div>
          <div className="rounded-lg border border-ink/10 bg-sand/40 p-3.5">
            <p className="text-xs text-ink-soft">Alumnos registrados</p>
            <p className="mt-1 font-display text-2xl font-medium tabular-nums text-ink">
              {lmsStats.totalAlumnos}
            </p>
            <p className="mt-0.5 text-xs text-ink-soft">Cuentas activas</p>
          </div>
        </div>
      </section>

      {/* Accesos rápidos a las 3 áreas operativas */}
      <section aria-label="Áreas operativas" className="space-y-3">
        <h2 className="font-display text-lg font-medium text-ink">Áreas operativas</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {QUICK_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="no-underline group flex flex-col justify-between rounded-xl border border-ink/10 bg-white p-5 transition-colors hover:border-sage/50 hover:bg-mist/30"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-medium text-ink">{item.title}</h3>
                  <Icon
                    name="arrow"
                    className="h-4 w-4 text-ink-soft transition-transform group-hover:translate-x-0.5 group-hover:text-sage"
                  />
                </div>
                <p className="mt-2 text-sm text-ink-soft">{item.description}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Contenido gratuito y Acceso directo */}
      <section
        aria-label="Contenido gratuito y acceso directo"
        className="grid grid-cols-1 gap-4 lg:grid-cols-3"
      >
        <div className="rounded-xl border border-ink/10 bg-white p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-medium text-ink">Contenido gratuito</h2>
            <Link href="/admin/contenido" className="text-sm text-sage hover:text-sage-dark">
              Administrar contenido
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-ink/10 bg-sand/40 p-4">
              <p className="text-xs font-medium text-ink-soft">Actividades (videos)</p>
              <p className="mt-1 font-display text-2xl font-medium tabular-nums text-ink">
                {contentStats.actividadesPublicadas}{" "}
                <span className="font-sans text-xs font-normal text-ink-soft">
                  publicadas · {contentStats.actividadesBorrador} borrador
                </span>
              </p>
            </div>
            <div className="rounded-lg border border-ink/10 bg-sand/40 p-4">
              <p className="text-xs font-medium text-ink-soft">Biblioteca preventiva</p>
              <p className="mt-1 font-display text-2xl font-medium tabular-nums text-ink">
                {contentStats.preventivoPublicado}{" "}
                <span className="font-sans text-xs font-normal text-ink-soft">
                  publicadas · {contentStats.preventivoBorrador} borrador
                </span>
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-ink/10 bg-white p-5">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-ink-soft">Acceso directo oculto</p>
            <p className="font-display text-base font-medium text-ink">
              /{profile.directAccessSlug}
            </p>
            <p className="text-xs text-ink-soft">{profile.directAccessTitle}</p>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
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

      {/* Vista compacta de próximas citas reales */}
      <section aria-label="Próximas citas" className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-medium text-ink">Próximas citas</h2>
          <Link href="/admin/agenda" className="text-sm text-sage hover:text-sage-dark">
            Ver agenda completa
          </Link>
        </div>

        <div className="overflow-hidden rounded-xl border border-ink/10 bg-white">
          {upcomingList.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-ink-soft">
              No hay citas próximas confirmadas.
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
                    <tr key={appt.id} className="hover:bg-sand/30">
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

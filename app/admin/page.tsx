import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionProfile } from "@/lib/admin/session";
import { getServicesAll, getSiteVisualConfig } from "@/lib/content";
import { getProfessionals } from "@/lib/professionals";
import { countUpcoming } from "@/lib/schedule";
import { Icon } from "@/components/ui";
import { cn } from "@/lib/utils";

const SESSION_COOKIE = "rv_admin_session";

export const dynamic = "force-dynamic";

type IconName = React.ComponentProps<typeof Icon>["name"];

export default async function DashboardPage() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const profile = getSessionProfile(token);
  if (!profile) {
    redirect("/admin/login");
  }

  const visual = getSiteVisualConfig();
  const allServices = getServicesAll();
  const visibleServices = allServices.filter((s) => s.visible).length;
  const activePros = getProfessionals().length;
  const upcoming = countUpcoming();
  const activeSections = Object.values(visual.sections).filter(Boolean).length;
  const isAdmin = profile.role === "admin";
  const showContentNav = visual.sections.aprende || visual.sections.gratis;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8">
      {/* Encabezado limpio con acción principal */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/10 pb-6">
        <div>
          <h1 className="text-3xl font-semibold text-ink">{visual.clinicName}</h1>
          <p className="mt-1.5 text-ink-soft">
            Controla lo que ven tus pacientes sin tocar código.
          </p>
        </div>
        <Link
          href="/"
          target="_blank"
          rel="noopener"
          className="btn inline-flex min-h-11 items-center gap-2 rounded-(--radius-btn) bg-sage px-5 py-2.5 text-sm font-semibold text-white no-underline hover:bg-sage-dark"
        >
          Abrir sitio público
          <Icon name="arrow" className="h-4 w-4" />
        </Link>
      </div>

      {/* Métricas reales de la clínica */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          icon="check"
          label="Servicios visibles"
          value={`${visibleServices}`}
          hint={`de ${allServices.length} en catálogo`}
        />
        <MetricCard
          icon="calendar"
          label="Citas próximas"
          value={`${upcoming}`}
          hint={upcoming === 1 ? "confirmada en agenda" : "confirmadas en agenda"}
        />
        <MetricCard
          icon="user"
          label="Profesionales"
          value={`${activePros}`}
          hint={activePros === 1 ? "activo en agenda" : "activos en agenda"}
        />
        <MetricCard
          icon="leaf"
          label="Secciones activas"
          value={`${activeSections} / 7`}
          hint={visual.sections.booking ? "Agenda en línea activa" : "Solo contacto WhatsApp"}
        />
      </div>

      {/* Accesos directos reales filtrados por rol */}
      <section aria-labelledby="accesos-h" className="space-y-4">
        <h2 id="accesos-h" className="text-xl font-semibold text-ink">
          ¿Qué quieres editar hoy?
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {isAdmin ? (
            <ActionCard
              icon="leaf"
              title="Mi sitio (Control visual)"
              desc="Cambia textos de portada, fotos, paleta de colores, secciones visibles, WhatsApp, dirección, mapa y redes."
              href="/admin/sitio"
              accent
            />
          ) : null}
          <ActionCard
            icon="check"
            title="Servicios"
            desc="Agrega, edita, ordena, oculta y sube foto a cada servicio que ofrece la clínica."
            href="/admin/servicios"
          />
          <ActionCard
            icon="calendar"
            title="Agenda y profesionales"
            desc="Revisa próximas citas, marca sesiones completadas, bloquea días y configura quién atiende."
            href="/admin/horarios"
          />
          {showContentNav ? (
            <ActionCard
              icon="book"
              title="Blog y recursos gratuitos"
              desc="Administra los artículos y ejercicios gratuitos habilitados en tu sitio."
              href="/admin/contenido"
            />
          ) : null}
        </div>
      </section>
    </div>
  );
}

function MetricCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: IconName;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-(--radius-card) border border-ink/10 bg-white px-5 py-4">
      <div className="flex items-center gap-2 text-sage">
        <Icon name={icon} className="h-4 w-4" />
        <span className="text-sm font-medium text-ink-soft">{label}</span>
      </div>
      <p className="mt-2 font-display text-3xl font-semibold text-ink">{value}</p>
      <p className="mt-0.5 text-xs text-ink-soft">{hint}</p>
    </div>
  );
}

function ActionCard({
  icon,
  title,
  desc,
  href,
  accent,
}: {
  icon: IconName;
  title: string;
  desc: string;
  href: string;
  accent?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex items-start gap-4 rounded-(--radius-card) border p-5 no-underline transition-colors",
        accent
          ? "border-sage/30 bg-mist/40 hover:border-sage hover:bg-mist/70"
          : "border-ink/10 bg-white hover:border-sage/40 hover:bg-sand/40",
      )}
    >
      <div
        className={cn(
          "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
          accent ? "bg-sage text-white" : "bg-mist text-sage",
        )}
      >
        <Icon name={icon} className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
          <Icon
            name="arrow"
            className="h-4 w-4 shrink-0 text-ink-soft transition-transform group-hover:translate-x-0.5 group-hover:text-sage"
          />
        </div>
        <p className="mt-1 text-sm text-ink-soft">{desc}</p>
      </div>
    </Link>
  );
}

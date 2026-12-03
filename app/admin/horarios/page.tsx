import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionProfile } from "@/lib/admin/session";
import { canManageSchedule } from "@/lib/rbac";
import { getProfessionals, getProfessionalsAll } from "@/lib/professionals";
import { getServices, getSiteSettings } from "@/lib/content";
import { getRules, listAppointments, listExceptions, yearSchedule } from "@/lib/schedule";
import { Icon } from "@/components/ui";
import { AgendaHub } from "@/components/admin/AgendaHub";

const SESSION_COOKIE = "rv_admin_session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Agenda y profesionales",
  description: "Citas, bloqueos, profesionales, horarios y política de cancelación.",
};

function clampMonth(raw: unknown): number {
  const n = Number(typeof raw === "string" ? raw : NaN);
  if (!Number.isInteger(n) || n < 1 || n > 12) return new Date().getMonth() + 1;
  return n;
}

function clampYear(raw: unknown): number {
  const now = new Date().getFullYear();
  const n = Number(typeof raw === "string" ? raw : NaN);
  if (!Number.isInteger(n)) return now;
  return Math.min(now + 3, Math.max(now - 1, n));
}

export default async function HorariosPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? null;
  const profile = getSessionProfile(token);
  if (!profile) redirect("/admin/login");
  if (!canManageSchedule(profile.role)) {
    return (
      <div className="mx-auto w-full max-w-3xl rounded-(--radius-card) border border-terracotta/40 bg-terracotta/10 px-5 py-4 text-sm text-ink">
        <div className="flex items-start gap-3">
          <Icon name="shield" className="mt-0.5 h-5 w-5 shrink-0 text-terracotta-dark" />
          <p>Solo el administrador y la terapeuta gestionan la agenda.</p>
        </div>
      </div>
    );
  }

  const sp = await searchParams;
  const pros = getProfessionals();
  const year = clampYear(sp.year);
  const month = clampMonth(sp.month);
  const proArg = typeof sp.pro === "string" ? sp.pro : "";
  const proId = pros.some((p) => p.id === proArg) ? proArg : (pros[0]?.id ?? "");

  const rawTab = typeof sp.tab === "string" ? sp.tab : "";
  const initialTab =
    rawTab === "calendario" || rawTab === "profesionales" || rawTab === "politica"
      ? rawTab
      : "citas";

  const services = getServices();
  const previews: Record<string, string> = {};
  for (const p of pros) {
    const svc = services.find((s) => p.services.includes(s.slug) && s.modalities.length > 0);
    if (svc) previews[p.id] = `/agendar?service=${svc.slug}&mode=${svc.modalities[0]}&pro=${p.id}`;
  }

  const settings = getSiteSettings();

  return (
    <div className="mx-auto w-full max-w-5xl">
      <div className="mb-6">
        <h1 className="text-3xl font-semibold text-ink">Agenda</h1>
        <p className="mt-1.5 text-ink-soft">
          Administra tus citas, bloquea días festivos o vacaciones y configura quién atiende en qué horario.
        </p>
      </div>
      <AgendaHub
        initialTab={initialTab}
        isAdmin={profile.role === "admin"}
        rules={getRules()}
        appointments={listAppointments()}
        professionals={pros}
        allProfessionals={getProfessionalsAll()}
        services={services}
        year={year}
        month={month}
        proId={proId}
        yearDays={proId ? yearSchedule(proId, year) : []}
        exceptions={listExceptions()}
        previews={previews}
        bookingSettings={{
          cancelCutoffHours: settings.cancelCutoffHours,
          bookingWindowDays: settings.bookingWindowDays,
          timeZone: settings.timeZone,
        }}
      />
    </div>
  );
}

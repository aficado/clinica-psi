import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { getSiteProfile } from "@/lib/profile";
import {
  getRules,
  listAdminEmailLogs,
  listAppointments,
  listExceptions,
} from "@/lib/schedule";
import { todayIsoInTz } from "@/lib/tz";
import { AgendaManager } from "@/components/admin/AgendaManager";

export const dynamic = "force-dynamic";

export default async function AdminAgendaPage() {
  const user = await getCurrentAdmin();
  if (!user) {
    redirect("/admin/login");
  }

  const profile = getSiteProfile();
  const todayIso = todayIsoInTz(profile.timeZone);
  const appointments = listAppointments();
  const rules = getRules();
  const exceptions = listExceptions();
  const emailLogs = listAdminEmailLogs(12);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-medium text-ink sm:text-3xl">Agenda</h1>
        <p className="text-sm text-ink-soft">
          Citas, bloqueos del calendario, horario semanal y política de reservas
        </p>
      </header>

      <AgendaManager
        appointments={appointments}
        rules={rules}
        exceptions={exceptions}
        emailLogs={emailLogs}
        todayIso={todayIso}
        policy={{
          bookingEnabled: profile.bookingEnabled,
          bookingWindowDays: profile.bookingWindowDays,
          cancelCutoffHours: profile.cancelCutoffHours,
          timeZone: profile.timeZone,
          notifyEmail: profile.notifyEmail,
        }}
      />
    </div>
  );
}

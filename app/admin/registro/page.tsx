import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { getSiteProfile } from "@/lib/profile";
import { addDaysIso, todayIsoInTz } from "@/lib/tz";
import { RegistroExport } from "@/components/admin/RegistroExport";

export const dynamic = "force-dynamic";

export default async function AdminRegistroPage() {
  const user = await getCurrentAdmin();
  if (!user) {
    redirect("/admin/login");
  }

  const profile = getSiteProfile();
  const todayIso = todayIsoInTz(profile.timeZone);
  const defaultFrom = addDaysIso(todayIso, -30);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-medium text-ink sm:text-3xl">
          Registro de actividad
        </h1>
        <p className="text-sm text-ink-soft">
          Exportación privada de eventos del sistema en zona horaria {profile.timeZone}
        </p>
      </header>

      <RegistroExport defaultFrom={defaultFrom} defaultTo={todayIso} timeZone={profile.timeZone} />
    </div>
  );
}

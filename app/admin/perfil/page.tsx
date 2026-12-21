import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { getSiteProfile } from "@/lib/profile";
import { ProfileAdmin } from "@/components/admin/ProfileAdmin";

export const dynamic = "force-dynamic";

export default async function AdminProfilePage() {
  const user = await getCurrentAdmin();
  if (!user) {
    redirect("/admin/login");
  }

  const profile = getSiteProfile();

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-medium text-ink sm:text-3xl">Perfil y sitio</h1>
        <p className="text-sm text-ink-soft">
          Datos reales del profesional, portada, contacto, ubicación y redes sociales
        </p>
      </header>

      <ProfileAdmin profile={profile} />
    </div>
  );
}

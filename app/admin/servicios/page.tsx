import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { listAllServices } from "@/lib/services";
import { ServicesAdmin } from "@/components/admin/ServicesAdmin";

export const dynamic = "force-dynamic";

export default async function AdminServicesPage() {
  const user = await getCurrentAdmin();
  if (!user) {
    redirect("/admin/login");
  }

  const services = listAllServices();

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-medium text-ink sm:text-3xl">Servicios</h1>
        <p className="text-sm text-ink-soft">
          Catálogo de atención mostrado en el sitio público y en la agenda en línea
        </p>
      </header>

      <ServicesAdmin services={services} />
    </div>
  );
}

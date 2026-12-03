import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionProfile } from "@/lib/admin/session";
import { canEditContent } from "@/lib/rbac";
import { getFreeResourcesAll, getServicesAll, getSiteVisualConfig } from "@/lib/content";
import { asString } from "@/lib/utils";
import { Icon } from "@/components/ui";
import { ServicesManager } from "@/components/admin/ServicesManager";

const SESSION_COOKIE = "rv_admin_session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Servicios",
  description: "Administra los servicios que ofrece tu clínica.",
};

export default async function ServiciosPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? null;
  const profile = getSessionProfile(token);
  if (!profile) redirect("/admin/login");

  if (!canEditContent(profile.role)) {
    return (
      <div className="mx-auto w-full max-w-3xl rounded-(--radius-card) border border-terracotta/40 bg-terracotta/10 px-5 py-4 text-sm text-ink">
        <div className="flex items-start gap-3">
          <Icon name="shield" className="mt-0.5 h-5 w-5 shrink-0 text-terracotta-dark" />
          <p>Tu rol no puede administrar los servicios del catálogo.</p>
        </div>
      </div>
    );
  }

  const sp = await searchParams;
  const visual = getSiteVisualConfig();
  const resourceOptions = visual.sections.gratis
    ? getFreeResourcesAll().map((r) => ({ key: r.slug, label: r.title }))
    : [];

  return (
    <div className="mx-auto w-full max-w-5xl">
      <div className="mb-6">
        <h1 className="text-3xl font-semibold text-ink">Servicios</h1>
        <p className="mt-1.5 text-ink-soft">
          Crea, edita, sube foto, ordena u oculta los servicios que aparecen en tu sitio.
        </p>
      </div>
      <ServicesManager
        services={getServicesAll()}
        resourceOptions={resourceOptions}
        isAdmin={profile.role === "admin"}
        initialEdit={asString(sp.edit) || undefined}
      />
    </div>
  );
}

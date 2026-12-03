import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionProfile } from "@/lib/admin/session";
import { canEditContent } from "@/lib/rbac";
import {
  getArticlesAll,
  getFreeResourcesAll,
  getServicesAll,
} from "@/lib/content";
import { asString } from "@/lib/utils";
import { Icon } from "@/components/ui";
import { ContentHub } from "@/components/admin/ContentHub";

const SESSION_COOKIE = "rv_admin_session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Blog y Zona gratuita",
  description: "Artículos educativos y recursos gratuitos opcionales.",
};

export default async function ContenidoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? null;
  const profile = getSessionProfile(token);
  if (!profile) redirect("/admin/login");

  const sp = await searchParams;
  if (sp.tab === "servicios") {
    const slug = asString(sp.edit);
    redirect(slug ? `/admin/servicios?edit=${encodeURIComponent(slug)}` : "/admin/servicios");
  }

  if (!canEditContent(profile.role)) {
    return (
      <div className="mx-auto w-full max-w-3xl rounded-(--radius-card) border border-terracotta/40 bg-terracotta/10 px-5 py-4 text-sm text-ink">
        <div className="flex items-start gap-3">
          <Icon name="shield" className="mt-0.5 h-5 w-5 shrink-0 text-terracotta-dark" />
          <p>Tu rol no tiene permisos para editar artículos o recursos.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl">
      <div className="mb-6">
        <h1 className="text-3xl font-semibold text-ink">Blog y Zona gratuita</h1>
        <p className="mt-1.5 text-ink-soft">
          Administra tus artículos educativos y recursos gratuitos. Para editar servicios usa la sección «Servicios».
        </p>
      </div>
      <ContentHub
        articles={getArticlesAll()}
        resources={getFreeResourcesAll()}
        services={getServicesAll()}
        isAdmin={profile.role === "admin"}
        initialTab={asString(sp.tab) || undefined}
        initialEdit={asString(sp.edit) || undefined}
      />
    </div>
  );
}

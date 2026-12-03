import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionProfile } from "@/lib/admin/session";
import { canAdmin } from "@/lib/rbac";
import { getSiteSettings, getSiteVisualConfig } from "@/lib/content";
import { getThemeTokens } from "@/lib/themes";
import { asString } from "@/lib/utils";
import { Icon } from "@/components/ui";
import { SiteVisualEditor } from "@/components/admin/SiteVisualEditor";

const SESSION_COOKIE = "rv_admin_session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mi sitio · Control visual",
  description: "Controla visualmente portada, secciones, colores, datos de contacto y mapa.",
};

export default async function MiSitioPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? null;
  const profile = getSessionProfile(token);
  if (!profile) redirect("/admin/login");
  if (!canAdmin(profile.role)) {
    return (
      <div className="mx-auto w-full max-w-3xl rounded-(--radius-card) border border-terracotta/40 bg-terracotta/10 px-5 py-4 text-sm text-ink">
        <div className="flex items-start gap-3">
          <Icon name="shield" className="mt-0.5 h-5 w-5 shrink-0 text-terracotta-dark" />
          <p>Solo el administrador puede editar la presentación visual del sitio.</p>
        </div>
      </div>
    );
  }

  const sp = await searchParams;
  const visual = getSiteVisualConfig();
  const settings = getSiteSettings();
  const theme = getThemeTokens();

  return (
    <div className="mx-auto w-full max-w-5xl">
      <div className="mb-6">
        <h1 className="text-3xl font-semibold text-ink">Mi sitio</h1>
        <p className="mt-1.5 text-ink-soft">
          Controla qué secciones se ven, edita textos y fotos, elige tu paleta y actualiza los datos de tu clínica sin tocar código.
        </p>
      </div>
      <SiteVisualEditor
        initialVisual={visual}
        initialSettings={settings}
        initialThemePrimary={theme.primary_color}
        initialTab={asString(sp.tab) || "secciones"}
      />
    </div>
  );
}

import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { listAllContent, listCategories } from "@/lib/content";
import { getSiteProfile } from "@/lib/profile";
import { ContentAdmin } from "@/components/admin/ContentAdmin";

export const dynamic = "force-dynamic";

export default async function AdminContentPage() {
  const user = await getCurrentAdmin();
  if (!user) {
    redirect("/admin/login?next=/admin/contenido");
  }

  const categories = listCategories();
  const items = listAllContent();
  const profile = getSiteProfile();

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-medium text-ink sm:text-3xl">Contenido gratuito</h1>
        <p className="text-sm text-ink-soft">
          Gestiona videos de actividades gratuitas, biblioteca preventiva y sus categorías
        </p>
      </header>

      <ContentAdmin
        categories={categories}
        items={items}
        directAccessSlug={profile.directAccessSlug}
      />
    </div>
  );
}

import { listCategories, listPublicContent } from "@/lib/content";
import { getSiteProfile } from "@/lib/profile";
import { listVisibleServices } from "@/lib/services";
import { HomeExperience } from "@/components/home/HomeExperience";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const profile = getSiteProfile();
  const services = listVisibleServices();
  const activityItems = listPublicContent("actividad", { limit: 3 });
  const preventiveItems = listPublicContent("preventivo", { limit: 3 });
  const activityCategories = listCategories("actividad", { onlyVisible: true });
  const preventiveCategories = listCategories("preventivo", { onlyVisible: true });

  return (
    <HomeExperience
      profile={profile}
      services={services}
      activityItems={activityItems}
      preventiveItems={preventiveItems}
      activityCategories={activityCategories}
      preventiveCategories={preventiveCategories}
    />
  );
}

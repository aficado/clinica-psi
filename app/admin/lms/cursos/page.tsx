import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { listAllCourses } from "@/lib/lms";
import { LmsCoursesList } from "@/components/admin/LmsCoursesList";

export const dynamic = "force-dynamic";

export default async function AdminLmsCoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ nuevo?: string }>;
}) {
  const user = await getCurrentAdmin();
  if (!user) {
    redirect("/admin/login?next=/admin/lms/cursos");
  }

  const sp = await searchParams;
  const courses = listAllCourses();

  return (
    <LmsCoursesList
      courses={courses}
      openNewOnMount={sp.nuevo === "1"}
    />
  );
}

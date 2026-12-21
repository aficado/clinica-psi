import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { countLmsStats, listAllCourses, listEnrollments } from "@/lib/lms";
import { LmsEnrollmentsAdmin } from "@/components/admin/LmsEnrollmentsAdmin";

export const dynamic = "force-dynamic";

export default async function AdminLmsEnrollmentsPage() {
  const user = await getCurrentAdmin();
  if (!user) {
    redirect("/admin/login?next=/admin/lms/inscripciones");
  }

  const enrollments = listEnrollments();
  const courses = listAllCourses();
  const stats = countLmsStats();

  return (
    <LmsEnrollmentsAdmin
      enrollments={enrollments}
      courses={courses}
      stats={stats}
    />
  );
}

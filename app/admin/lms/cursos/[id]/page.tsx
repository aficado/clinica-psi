import { notFound, redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { getCourseDetailById } from "@/lib/lms";
import { LmsCourseEditor } from "@/components/admin/LmsCourseEditor";

export const dynamic = "force-dynamic";

export default async function AdminLmsCourseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentAdmin();
  if (!user) {
    redirect("/admin/login?next=/admin/lms/cursos");
  }

  const { id } = await params;
  const courseId = Number(id);
  if (!Number.isInteger(courseId) || courseId <= 0) {
    notFound();
  }

  const course = getCourseDetailById(courseId);
  if (!course) {
    notFound();
  }

  return <LmsCourseEditor initialCourse={course} />;
}

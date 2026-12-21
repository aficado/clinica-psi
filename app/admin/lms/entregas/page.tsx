import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import {
  getCourseExamById,
  listExamAttemptsForAdmin,
  type CourseExamItem,
} from "@/lib/lms";
import { LmsSubmissionsAdmin } from "@/components/admin/LmsSubmissionsAdmin";

export const dynamic = "force-dynamic";

export default async function AdminLmsSubmissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ intento?: string }>;
}) {
  const user = await getCurrentAdmin();
  if (!user) {
    redirect("/admin/login?next=/admin/lms/entregas");
  }

  const sp = await searchParams;
  const attempts = listExamAttemptsForAdmin({ status: "todos" });

  const examIds = Array.from(new Set(attempts.map((a) => a.examId)));
  const examsById: Record<number, CourseExamItem> = {};
  for (const examId of examIds) {
    const exam = getCourseExamById(examId);
    if (exam) {
      examsById[examId] = exam;
    }
  }

  const parsedInitialId = sp.intento ? Number(sp.intento) : null;
  const initialExpandedId =
    parsedInitialId && Number.isInteger(parsedInitialId) && parsedInitialId > 0
      ? parsedInitialId
      : null;

  return (
    <LmsSubmissionsAdmin
      initialAttempts={attempts}
      examsById={examsById}
      initialExpandedId={initialExpandedId}
    />
  );
}

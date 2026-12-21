import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import {
  computeCourseProgress,
  getCourseDetailBySlugForUser,
  listUserExamAttemptsForCourse,
} from "@/lib/lms";
import { getSiteProfile } from "@/lib/profile";
import { AulaHeader } from "@/components/lms/AulaHeader";
import { CoursePlayer } from "@/components/lms/CoursePlayer";
import { Button, Card, Container } from "@/components/ui";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ courseSlug: string }>;
}): Promise<Metadata> {
  const { courseSlug } = await params;
  const user = await getCurrentUser();
  if (!user) {
    return { title: "Aula" };
  }
  const data = getCourseDetailBySlugForUser(courseSlug, user);
  return {
    title: data ? data.course.title : "Acceso al curso",
  };
}

export default async function AulaCoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ courseSlug: string }>;
  searchParams: Promise<{ leccion?: string; examen?: string }>;
}) {
  const { courseSlug } = await params;
  const { leccion, examen } = await searchParams;
  const requestedLessonSlug = typeof leccion === "string" ? leccion.trim() : "";
  const requestedExamRaw = typeof examen === "string" ? examen.trim() : "";
  const requestedExamId =
    /^\d+$/.test(requestedExamRaw) && Number.isSafeInteger(Number(requestedExamRaw))
      ? Number(requestedExamRaw)
      : null;

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/aula/login?next=${encodeURIComponent(`/aula/${courseSlug}`)}`);
  }

  const profile = getSiteProfile();
  const data = getCourseDetailBySlugForUser(courseSlug, user);

  if (!data) {
    return (
      <>
        <AulaHeader
          brandName={profile.brandName}
          user={{ fullName: user.fullName, email: user.email, role: user.role }}
        />
        <main>
          <Container className="py-16">
            <Card className="mx-auto max-w-xl p-8">
              <p className="text-sm font-medium text-sage">Acceso restringido</p>
              <h1 className="mt-1 text-2xl font-medium text-ink sm:text-3xl">
                No tienes inscripción activa en este curso
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft sm:text-base">
                El acceso se habilita cuando tu inscripción queda confirmada. Si ya la solicitaste, vuelve a revisar en unos momentos.
              </p>
              <div className="mt-6">
                <Button href="/aula" variant="primary">
                  Volver a mis cursos
                </Button>
              </div>
            </Card>
          </Container>
        </main>
      </>
    );
  }

  const initialAttempts = listUserExamAttemptsForCourse(user.id, data.course.id);
  const completedSet = new Set(data.completedLessonIds);
  const approvedExamIds = new Set<number>();
  const rawPendingExamIds = new Set<number>();
  for (const attempt of initialAttempts) {
    if (attempt.status === "aprobado") approvedExamIds.add(attempt.examId);
    else if (attempt.status === "pendiente_revision") rawPendingExamIds.add(attempt.examId);
  }
  const pendingExamIds = new Set<number>();
  for (const id of rawPendingExamIds) {
    if (!approvedExamIds.has(id)) pendingExamIds.add(id);
  }

  const initialProgress = computeCourseProgress(
    data.course,
    completedSet,
    approvedExamIds,
    pendingExamIds,
  );

  const allLessons = data.course.modules.flatMap((m) => m.lessons);
  const allExams = data.course.modules.flatMap((m) => m.exams);

  let initialExamId: number | null = null;
  let initialLessonSlug: string | null = null;

  if (requestedExamId && allExams.some((e) => e.id === requestedExamId)) {
    initialExamId = requestedExamId;
  } else if (requestedLessonSlug && allLessons.some((l) => l.slug === requestedLessonSlug)) {
    initialLessonSlug = requestedLessonSlug;
  } else if (data.enrollment?.lastLessonId) {
    const byLast = allLessons.find((l) => l.id === data.enrollment?.lastLessonId);
    if (byLast) initialLessonSlug = byLast.slug;
  }

  if (!initialExamId && !initialLessonSlug) {
    const firstPendingLesson = allLessons.find((l) => !completedSet.has(l.id));
    if (firstPendingLesson) {
      initialLessonSlug = firstPendingLesson.slug;
    } else if (allLessons[0]) {
      initialLessonSlug = allLessons[0].slug;
    } else if (allExams[0]) {
      initialExamId = allExams[0].id;
    }
  }

  return (
    <CoursePlayer
      course={data.course}
      completedLessonIds={data.completedLessonIds}
      initialAttempts={initialAttempts}
      initialProgress={initialProgress}
      initialLessonSlug={initialLessonSlug}
      initialExamId={initialExamId}
      brandName={profile.brandName}
      isAdmin={data.isAdminPreview}
    />
  );
}

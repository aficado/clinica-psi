import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getCourseDetailBySlugForUser } from "@/lib/lms";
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
  searchParams: Promise<{ leccion?: string }>;
}) {
  const { courseSlug } = await params;
  const { leccion } = await searchParams;
  const requestedLessonSlug = typeof leccion === "string" ? leccion.trim() : "";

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
                Si ya enviaste tu solicitud, espera la confirmación de activación. También puedes revisar los detalles del curso o volver a tu aula.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button href={`/cursos/${courseSlug}`} variant="primary">
                  Ver ficha del curso
                </Button>
                <Button href="/aula" variant="ghost">
                  Volver a mis cursos
                </Button>
              </div>
            </Card>
          </Container>
        </main>
      </>
    );
  }

  const orderedLessons = data.course.modules.flatMap((m) => m.lessons);
  const completedSet = new Set(data.completedLessonIds);

  let initialLessonId: number | null = null;
  if (requestedLessonSlug) {
    const bySlug = orderedLessons.find((l) => l.slug === requestedLessonSlug);
    if (bySlug) initialLessonId = bySlug.id;
  }
  if (!initialLessonId && data.enrollment?.lastLessonId) {
    const byLast = orderedLessons.find((l) => l.id === data.enrollment?.lastLessonId);
    if (byLast) initialLessonId = byLast.id;
  }
  if (!initialLessonId) {
    const firstPending = orderedLessons.find((l) => !completedSet.has(l.id));
    initialLessonId = firstPending?.id ?? orderedLessons[0]?.id ?? null;
  }

  return (
    <CoursePlayer
      course={data.course}
      initialCompletedIds={data.completedLessonIds}
      initialLessonId={initialLessonId}
      isAdminPreview={data.isAdminPreview}
      brandName={profile.brandName}
    />
  );
}

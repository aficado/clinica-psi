import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { listAllCourses, listStudentCourses, type CourseLevel } from "@/lib/lms";
import { getSiteProfile } from "@/lib/profile";
import { AulaHeader } from "@/components/lms/AulaHeader";
import { Button, Card, Container, Icon } from "@/components/ui";
import { formatDurationSummary } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mis cursos",
};

const LEVEL_LABELS: Record<CourseLevel, string> = {
  principiante: "Principiante",
  intermedio: "Intermedio",
  avanzado: "Avanzado",
  todos: "Todos los niveles",
};

function CourseCover({
  src,
  alt,
  compact = false,
}: {
  src: string;
  alt: string;
  compact?: boolean;
}) {
  if (src) {
    return (
      <img
        src={src}
        alt={alt}
        className="h-full w-full object-cover"
      />
    );
  }
  return (
    <div className="flex h-full w-full items-center justify-center bg-mist/60 text-sage">
      <Icon name="leaf" className={compact ? "h-6 w-6 opacity-80" : "h-8 w-8 opacity-80"} />
    </div>
  );
}

export default async function AulaDashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/aula/login?next=/aula");
  }

  const profile = getSiteProfile();

  if (user.role === "admin") {
    const allCourses = listAllCourses();

    return (
      <>
        <AulaHeader
          brandName={profile.brandName}
          user={{ fullName: user.fullName, email: user.email, role: "admin" }}
        />
        <main>
          <Container className="py-10 sm:py-12">
            <div className="mb-8 flex flex-col gap-4 rounded-(--radius-card) border border-sage/25 bg-mist/60 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-medium text-sage-dark">
                  Vista previa de cursos
                </p>
                <p className="mt-1 text-sm text-ink-soft">
                  Puedes abrir cualquier curso, incluidos borradores, para revisar sus segmentos, videos y exámenes.
                </p>
              </div>
              <Button href="/admin/lms" variant="ghost" className="shrink-0">
                Ir a administración
              </Button>
            </div>

            <div className="border-b border-ink/10 pb-6">
              <h1 className="text-3xl font-medium text-ink sm:text-4xl">
                Todos los cursos
              </h1>
              <p className="mt-1 text-sm text-ink-soft tabular-nums">
                {allCourses.length === 1
                  ? "1 curso registrado"
                  : `${allCourses.length} cursos registrados`}
              </p>
            </div>

            {allCourses.length === 0 ? (
              <Card className="mt-8 p-8">
                <h2 className="text-xl font-medium text-ink">Aún no hay cursos creados</h2>
                <p className="mt-2 text-sm text-ink-soft">
                  Crea un curso desde el panel de administración para revisarlo aquí.
                </p>
                <div className="mt-6">
                  <Button href="/admin/lms" variant="primary">
                    Ir a administración
                  </Button>
                </div>
              </Card>
            ) : (
              <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {allCourses.map((course) => {
                  const durationLabel = formatDurationSummary(course.totalDurationSec);
                  return (
                    <Card
                      key={course.id}
                      as="article"
                      className="flex min-w-0 flex-col overflow-hidden"
                    >
                      <Link
                        href={`/aula/${course.slug}`}
                        className="no-underline block aspect-[16/10] w-full overflow-hidden border-b border-ink/10 bg-mist/50"
                      >
                        <CourseCover src={course.coverImageUrl} alt={course.title} />
                      </Link>

                      <div className="flex flex-1 flex-col p-6">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span
                            className={
                              course.status === "publicado"
                                ? "font-medium text-sage-dark"
                                : "font-medium text-ink-soft"
                            }
                          >
                            {course.status === "publicado" ? "Publicado" : "Borrador"}
                          </span>
                          <span className="text-ink-soft tabular-nums">
                            {course.moduleCount}{" "}
                            {course.moduleCount === 1 ? "segmento" : "segmentos"} ·{" "}
                            {course.lessonCount}{" "}
                            {course.lessonCount === 1 ? "lección" : "lecciones"}
                            {durationLabel ? ` · ${durationLabel}` : ""}
                          </span>
                        </div>

                        <h2 className="mt-2 text-lg font-medium leading-snug text-ink">
                          <Link
                            href={`/aula/${course.slug}`}
                            className="no-underline text-ink transition-colors hover:text-sage"
                          >
                            {course.title}
                          </Link>
                        </h2>
                        {course.subtitle || course.description ? (
                          <p className="mt-2 line-clamp-2 flex-1 text-sm text-ink-soft">
                            {course.subtitle || course.description}
                          </p>
                        ) : (
                          <div className="flex-1" />
                        )}

                        <div className="mt-6 border-t border-ink/10 pt-4">
                          <Button href={`/aula/${course.slug}`} variant="primary" className="w-full">
                            Abrir vista previa
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </Container>
        </main>
      </>
    );
  }

  const studentCourses = listStudentCourses(user.id);
  const activeCourses = studentCourses.filter((c) => c.enrollmentStatus === "activa");
  const pendingCourses = studentCourses.filter((c) => c.enrollmentStatus === "pendiente");
  const isSingleActive = activeCourses.length === 1;

  return (
    <>
      <AulaHeader
        brandName={profile.brandName}
        user={{ fullName: user.fullName, email: user.email, role: "student" }}
      />
      <main>
        <Container className="py-10 sm:py-12">
          <div className="border-b border-ink/10 pb-6">
            <h1 className="text-3xl font-medium text-ink sm:text-4xl">Mis cursos</h1>
            <p className="mt-1 text-sm text-ink-soft">
              Tu avance consolidado en {profile.brandName}
            </p>
          </div>

          {activeCourses.length === 0 && pendingCourses.length === 0 ? (
            <Card className="mt-8 max-w-2xl p-8 sm:p-10">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-mist text-sage">
                <Icon name="leaf" className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-medium text-ink">
                Aún no tienes cursos activos
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft sm:text-base">
                El acceso a cada curso se habilita cuando tu inscripción queda confirmada. Una vez activo, aquí verás tus segmentos, videos, materiales y exámenes.
              </p>
            </Card>
          ) : (
            <div className="mt-8 space-y-12">
              {activeCourses.length > 0 ? (
                <section aria-labelledby="activos-heading">
                  <div className="mb-4 flex items-baseline justify-between gap-4">
                    <h2 id="activos-heading" className="text-xl font-medium text-ink">
                      {activeCourses.length === 1 ? "Curso activo" : "Cursos activos"}
                    </h2>
                    <span className="text-xs text-ink-soft tabular-nums">
                      {activeCourses.length === 1
                        ? "1 curso"
                        : `${activeCourses.length} cursos`}
                    </span>
                  </div>

                  {isSingleActive ? (
                    (() => {
                      const course = activeCourses[0];
                      const href = `/aula/${course.courseSlug}`;
                      const durationLabel = formatDurationSummary(course.totalDurationSec);
                      return (
                        <Card as="article" className="overflow-hidden">
                          <div className="grid md:grid-cols-[360px_minmax(0,1fr)]">
                            <Link
                              href={href}
                              className="no-underline block aspect-[16/10] w-full overflow-hidden border-b border-ink/10 bg-mist/60 md:border-b-0 md:border-r"
                            >
                              <CourseCover src={course.coverImageUrl} alt={course.courseTitle} />
                            </Link>

                            <div className="flex min-w-0 flex-col justify-between p-6 sm:p-8">
                              <div>
                                <div className="flex flex-wrap items-center gap-3 text-xs text-ink-soft">
                                  <span className="font-medium text-sage-dark">
                                    {LEVEL_LABELS[course.level]}
                                  </span>
                                  {durationLabel ? (
                                    <span className="tabular-nums">{durationLabel}</span>
                                  ) : null}
                                </div>

                                <h3 className="mt-2 text-2xl font-medium leading-snug text-ink">
                                  <Link
                                    href={href}
                                    className="no-underline text-ink transition-colors hover:text-sage"
                                  >
                                    {course.courseTitle}
                                  </Link>
                                </h3>

                                {course.progressPercent >= 100 ? (
                                  <p className="mt-2 text-sm font-medium text-sage-dark">
                                    Curso completado
                                  </p>
                                ) : course.nextLessonTitle ? (
                                  <p className="mt-2 text-sm text-ink-soft">
                                    Siguiente paso:{" "}
                                    <span className="font-medium text-ink">
                                      {course.nextLessonTitle}
                                    </span>
                                  </p>
                                ) : null}

                                <div className="mt-6 max-w-md">
                                  <div className="mb-2 flex items-center justify-between gap-4 text-xs text-ink-soft tabular-nums">
                                    <span>
                                      {course.progressPercent}% consolidado ·{" "}
                                      {course.completedLessons} de {course.totalLessons} lecciones
                                    </span>
                                  </div>
                                  <div
                                    role="progressbar"
                                    aria-valuenow={course.progressPercent}
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-label={`Progreso consolidado de ${course.courseTitle}`}
                                    className="h-2 w-full overflow-hidden rounded-full bg-mist"
                                  >
                                    <div
                                      className="h-full rounded-full bg-sage"
                                      style={{ width: `${course.progressPercent}%` }}
                                    />
                                  </div>
                                </div>
                              </div>

                              <div className="mt-6">
                                <Button href={href} variant="primary">
                                  <span>
                                    {course.progressPercent >= 100
                                      ? "Repasar curso"
                                      : "Continuar curso"}
                                  </span>
                                  <Icon name="arrow" className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        </Card>
                      );
                    })()
                  ) : (
                    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                      {activeCourses.map((course) => {
                        const durationLabel = formatDurationSummary(course.totalDurationSec);
                        const href = `/aula/${course.courseSlug}`;
                        return (
                          <Card
                            key={course.enrollmentId}
                            as="article"
                            className="flex min-w-0 flex-col overflow-hidden"
                          >
                            <Link
                              href={href}
                              className="no-underline block aspect-[16/10] w-full overflow-hidden border-b border-ink/10 bg-mist/60"
                            >
                              <CourseCover
                                src={course.coverImageUrl}
                                alt={course.courseTitle}
                                compact
                              />
                            </Link>

                            <div className="flex flex-1 flex-col p-6">
                              <div className="flex items-center justify-between gap-2 text-xs text-ink-soft">
                                <span className="font-medium text-sage-dark">
                                  {LEVEL_LABELS[course.level]}
                                </span>
                                {durationLabel ? (
                                  <span className="tabular-nums">{durationLabel}</span>
                                ) : null}
                              </div>

                              <h3 className="mt-2 text-lg font-medium leading-snug text-ink">
                                <Link
                                  href={href}
                                  className="no-underline text-ink transition-colors hover:text-sage"
                                >
                                  {course.courseTitle}
                                </Link>
                              </h3>

                              {course.progressPercent >= 100 ? (
                                <p className="mt-2 text-xs font-medium leading-relaxed text-sage-dark">
                                  Curso completado
                                </p>
                              ) : course.nextLessonTitle ? (
                                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-soft">
                                  Siguiente: <span className="text-ink">{course.nextLessonTitle}</span>
                                </p>
                              ) : null}

                              <div className="mt-4 flex-1">
                                <div className="mb-2 text-xs text-ink-soft tabular-nums">
                                  <span className="font-medium text-ink">
                                    {course.progressPercent}% consolidado
                                  </span>{" "}
                                  · {course.completedLessons} de {course.totalLessons} lecciones
                                </div>
                                <div
                                  role="progressbar"
                                  aria-valuenow={course.progressPercent}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  aria-label={`Progreso consolidado de ${course.courseTitle}`}
                                  className="h-2 w-full overflow-hidden rounded-full bg-mist"
                                >
                                  <div
                                    className="h-full rounded-full bg-sage"
                                    style={{ width: `${course.progressPercent}%` }}
                                  />
                                </div>
                              </div>

                              <div className="mt-6 border-t border-ink/10 pt-4">
                                <Button href={href} variant="primary" className="w-full">
                                  <span>
                                    {course.progressPercent >= 100
                                      ? "Repasar curso"
                                      : "Continuar curso"}
                                  </span>
                                  <Icon name="arrow" className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  )}
                </section>
              ) : null}

              {pendingCourses.length > 0 ? (
                <section aria-labelledby="pendientes-heading" className="border-t border-ink/10 pt-8">
                  <h2 id="pendientes-heading" className="mb-4 text-lg font-medium text-ink">
                    Inscripciones pendientes
                  </h2>
                  <div className="space-y-4">
                    {pendingCourses.map((course) => (
                      <Card
                        key={course.enrollmentId}
                        className="flex flex-col gap-2 bg-sand/60 p-6 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <h3 className="text-base font-medium text-ink">
                            {course.courseTitle}
                          </h3>
                          <p className="mt-1 text-sm text-ink-soft">
                            Tu acceso se activará en cuanto se confirme tu inscripción.
                          </p>
                        </div>
                        <span className="inline-flex w-fit shrink-0 items-center gap-2 rounded-lg bg-mist px-3 py-1.5 text-xs font-medium text-ink-soft">
                          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-terracotta" />
                          <span>En espera</span>
                        </span>
                      </Card>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          )}
        </Container>
      </main>
    </>
  );
}

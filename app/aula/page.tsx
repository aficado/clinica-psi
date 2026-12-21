import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { listAllCourses, listStudentCourses, type CourseLevel } from "@/lib/lms";
import { getSiteProfile } from "@/lib/profile";
import { AulaHeader } from "@/components/lms/AulaHeader";
import { Button, Card, Container, Icon } from "@/components/ui";
import { cleanDigits, formatDurationSummary, waLink } from "@/lib/utils";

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

export default async function AulaDashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/aula/login?next=/aula");
  }

  const profile = getSiteProfile();
  const hasWa = cleanDigits(profile.whatsappNumber).length > 0;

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
            <div className="mb-8 flex flex-col gap-4 rounded-(--radius-card) border border-sage/30 bg-mist/60 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div className="min-w-0">
                <p className="text-sm font-medium text-sage-dark">
                  Modo vista previa de administrador
                </p>
                <p className="mt-1 text-sm text-ink-soft">
                  Ves todos los cursos (incluidos borradores) para probar el reproductor y el temario sin cambiar de cuenta.
                </p>
              </div>
              <Button href="/admin/lms" variant="ghost" className="shrink-0">
                Ir a Admin LMS
              </Button>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/10 pb-6">
              <div>
                <h1 className="text-3xl font-medium text-ink sm:text-4xl">
                  Todos los cursos
                </h1>
                <p className="mt-1 text-sm text-ink-soft tabular-nums">
                  {allCourses.length === 1
                    ? "1 curso registrado"
                    : `${allCourses.length} cursos registrados`}
                </p>
              </div>
              <Button href="/cursos" variant="ghost">
                Ver catálogo público
              </Button>
            </div>

            {allCourses.length === 0 ? (
              <Card className="mt-8 p-8">
                <h2 className="text-xl font-medium text-ink">Aún no hay cursos creados</h2>
                <p className="mt-2 text-sm text-ink-soft">
                  Crea tu primer curso desde el panel de administración para previsualizarlo aquí.
                </p>
                <div className="mt-5">
                  <Button href="/admin/lms" variant="primary">
                    Ir a Admin LMS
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
                      <div className="aspect-[16/10] w-full overflow-hidden border-b border-ink/10 bg-mist/50">
                        {course.coverImageUrl ? (
                          <img
                            src={course.coverImageUrl}
                            alt={course.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-mist/60 text-sage">
                            <Icon name="leaf" className="h-7 w-7 opacity-80" />
                          </div>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col p-5">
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
                            {course.moduleCount} mód · {course.lessonCount} lec
                            {durationLabel ? ` · ${durationLabel}` : ""}
                          </span>
                        </div>

                        <h2 className="mt-2 text-lg font-medium leading-snug text-ink">
                          {course.title}
                        </h2>
                        <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-ink-soft">
                          {course.subtitle || course.description}
                        </p>

                        <div className="mt-5 flex items-center gap-2 border-t border-ink/10 pt-4">
                          <Button href={`/aula/${course.slug}`} variant="primary" className="flex-1">
                            Previsualizar aula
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
  const featured = activeCourses[0] ?? null;

  return (
    <>
      <AulaHeader
        brandName={profile.brandName}
        user={{ fullName: user.fullName, email: user.email, role: "student" }}
      />
      <main>
        <Container className="py-10 sm:py-12">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/10 pb-6">
            <div>
              <h1 className="text-3xl font-medium text-ink sm:text-4xl">Mis cursos</h1>
              <p className="mt-1 text-sm text-ink-soft">
                Tu espacio de estudio en {profile.brandName}
              </p>
            </div>
            <Link
              href="/cursos"
              className="no-underline inline-flex min-h-10 items-center gap-1.5 rounded-(--radius-btn) border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-sage hover:text-sage"
            >
              <span>Explorar catálogo</span>
              <Icon name="arrow" className="h-4 w-4 text-sage" />
            </Link>
          </div>

          {activeCourses.length === 0 && pendingCourses.length === 0 ? (
            <Card className="mt-8 p-8 sm:p-10">
              <h2 className="text-2xl font-medium text-ink">Aún no tienes cursos inscritos</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft sm:text-base">
                Explora el catálogo para ver los programas disponibles, consultar su temario y ver las clases muestra gratuitas.
              </p>
              <div className="mt-6">
                <Button href="/cursos" variant="primary">
                  Ver catálogo de cursos
                </Button>
              </div>
            </Card>
          ) : (
            <div className="mt-8 space-y-12">
              {featured ? (
                <section aria-labelledby="continuar-heading">
                  <h2 id="continuar-heading" className="mb-4 text-xl font-medium text-ink">
                    Continuar aprendiendo
                  </h2>
                  <Card className="overflow-hidden">
                    <div className="grid md:grid-cols-[320px_minmax(0,1fr)]">
                      <div className="aspect-[16/10] w-full overflow-hidden border-b border-ink/10 bg-mist/60 md:aspect-auto md:border-b-0 md:border-r">
                        {featured.coverImageUrl ? (
                          <img
                            src={featured.coverImageUrl}
                            alt={featured.courseTitle}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full min-h-44 w-full items-center justify-center bg-mist/70 text-sage">
                            <Icon name="leaf" className="h-8 w-8 opacity-80" />
                          </div>
                        )}
                      </div>

                      <div className="flex min-w-0 flex-col justify-between p-6 sm:p-8">
                        <div>
                          <p className="text-xs font-medium text-sage-dark">
                            {LEVEL_LABELS[featured.level]}
                          </p>
                          <h3 className="mt-1.5 text-2xl font-medium leading-snug text-ink">
                            {featured.courseTitle}
                          </h3>
                          {featured.nextLessonTitle ? (
                            <p className="mt-2 text-sm text-ink-soft">
                              Siguiente lección:{" "}
                              <span className="font-medium text-ink">{featured.nextLessonTitle}</span>
                            </p>
                          ) : null}

                          <div className="mt-6">
                            <div className="mb-2 flex items-center justify-between gap-4 text-xs text-ink-soft tabular-nums">
                              <span>
                                {featured.completedLessons} de {featured.totalLessons} lecciones
                              </span>
                              <span className="font-medium text-ink">
                                {featured.progressPercent}%
                              </span>
                            </div>
                            <div
                              role="progressbar"
                              aria-valuenow={featured.progressPercent}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-label={`Progreso de ${featured.courseTitle}`}
                              className="h-2 w-full overflow-hidden rounded-full bg-mist"
                            >
                              <div
                                className="h-full rounded-full bg-sage"
                                style={{ width: `${featured.progressPercent}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="mt-6 flex flex-wrap items-center gap-3">
                          <Button
                            href={`/aula/${featured.courseSlug}${
                              featured.nextLessonSlug
                                ? `?leccion=${encodeURIComponent(featured.nextLessonSlug)}`
                                : ""
                            }`}
                            variant="primary"
                          >
                            <span>
                              {featured.completedLessons > 0 ? "Continuar clase" : "Comenzar curso"}
                            </span>
                            <Icon name="arrow" className="h-4 w-4" />
                          </Button>
                          <Link
                            href={`/cursos/${featured.courseSlug}`}
                            className="no-underline text-sm font-medium text-ink-soft hover:text-sage"
                          >
                            Ver ficha del curso
                          </Link>
                        </div>
                      </div>
                    </div>
                  </Card>
                </section>
              ) : null}

              {activeCourses.length > 0 ? (
                <section aria-labelledby="activos-heading">
                  <h2 id="activos-heading" className="mb-4 text-xl font-medium text-ink">
                    Mis cursos activos
                  </h2>
                  <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {activeCourses.map((course) => {
                      const durationLabel = formatDurationSummary(course.totalDurationSec);
                      const href = `/aula/${course.courseSlug}${
                        course.nextLessonSlug
                          ? `?leccion=${encodeURIComponent(course.nextLessonSlug)}`
                          : ""
                      }`;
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
                            {course.coverImageUrl ? (
                              <img
                                src={course.coverImageUrl}
                                alt={course.courseTitle}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-mist/70 text-sage">
                                <Icon name="leaf" className="h-7 w-7 opacity-80" />
                              </div>
                            )}
                          </Link>

                          <div className="flex flex-1 flex-col p-5">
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

                            <div className="mt-4 flex-1">
                              <div className="mb-1.5 flex items-center justify-between text-xs text-ink-soft tabular-nums">
                                <span>
                                  {course.completedLessons} de {course.totalLessons} lecciones
                                </span>
                                <span className="font-medium text-ink">
                                  {course.progressPercent}%
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-mist">
                                <div
                                  className="h-full rounded-full bg-sage"
                                  style={{ width: `${course.progressPercent}%` }}
                                />
                              </div>
                            </div>

                            <div className="mt-5 border-t border-ink/10 pt-4">
                              <Button href={href} variant="primary" className="w-full">
                                {course.progressPercent === 100
                                  ? "Repasar curso"
                                  : course.completedLessons > 0
                                    ? "Continuar"
                                    : "Entrar al aula"}
                              </Button>
                            </div>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </section>
              ) : null}

              {pendingCourses.length > 0 ? (
                <section aria-labelledby="pendientes-heading">
                  <h2 id="pendientes-heading" className="mb-4 text-xl font-medium text-ink">
                    Solicitudes pendientes de activación
                  </h2>
                  <div className="space-y-4">
                    {pendingCourses.map((course) => {
                      const waHref = hasWa
                        ? waLink(
                            profile.whatsappNumber,
                            `Hola, tengo una solicitud pendiente para el curso "${course.courseTitle}" en ${profile.brandName} y quiero confirmar mi pago.`,
                          )
                        : "/contacto";
                      return (
                        <Card
                          key={course.enrollmentId}
                          className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-ink-soft">
                              Pendiente de activación
                            </p>
                            <h3 className="mt-1 text-lg font-medium text-ink">
                              {course.courseTitle}
                            </h3>
                            <p className="mt-1 text-sm text-ink-soft">
                              Envía tu comprobante o mensaje para activar tu acceso al curso.
                            </p>
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <Button href={waHref} external={hasWa} variant="primary">
                              {hasWa ? (
                                <>
                                  <Icon name="whatsapp" className="h-4 w-4" />
                                  <span>Confirmar por WhatsApp</span>
                                </>
                              ) : (
                                <span>Ir a contacto</span>
                              )}
                            </Button>
                            <Button href={`/cursos/${course.courseSlug}`} variant="ghost">
                              Ver curso
                            </Button>
                          </div>
                        </Card>
                      );
                    })}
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

import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import {
  countLmsStats,
  listAllCourses,
  listEnrollments,
  listExamAttemptsForAdmin,
} from "@/lib/lms";
import { LmsOverviewPending } from "@/components/admin/LmsOverviewPending";

export const dynamic = "force-dynamic";

function formatShortDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat("es-MX", {
      day: "numeric",
      month: "short",
    }).format(new Date(ts));
  } catch {
    return "—";
  }
}

export default async function AdminLmsPage() {
  const user = await getCurrentAdmin();
  if (!user) {
    redirect("/admin/login?next=/admin/lms");
  }

  const courses = listAllCourses();
  const pendingEnrollments = listEnrollments({ status: "pendiente" });
  const pendingAttempts = listExamAttemptsForAdmin({ status: "pendiente_revision" });
  const stats = countLmsStats();

  const totalCourses = stats.cursosPublicados + stats.cursosBorrador;
  const publishedLabel = `${stats.cursosPublicados} ${
    stats.cursosPublicados === 1 ? "publicado" : "publicados"
  }`;
  const draftNote =
    stats.cursosBorrador === 0
      ? publishedLabel
      : `${publishedLabel} · ${stats.cursosBorrador} en borrador`;

  const studentsNote =
    stats.inscripcionesActivas === 1
      ? "1 inscripción activa"
      : `${stats.inscripcionesActivas} inscripciones activas`;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-medium text-ink sm:text-[28px]">
          Resumen
        </h1>
        <Link
          href="/admin/lms/cursos?nuevo=1"
          className="no-underline inline-flex h-10 items-center rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark"
        >
          Agregar curso
        </Link>
      </header>

      {/* Fila compacta de métricas */}
      <section
        aria-label="Indicadores"
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        <Link
          href="/admin/lms/cursos"
          className="no-underline rounded-xl border border-ink/10 bg-white p-5 transition-colors hover:bg-mist/40"
        >
          <p className="text-xs text-ink-soft">Cursos</p>
          <p className="mt-2 font-display text-3xl font-medium tabular-nums text-ink">
            {totalCourses}
          </p>
          <p className="mt-1 text-xs tabular-nums text-ink-soft">{draftNote}</p>
        </Link>

        <Link
          href="/admin/lms/entregas"
          className="no-underline rounded-xl border border-ink/10 bg-white p-5 transition-colors hover:bg-mist/40"
        >
          <p className="text-xs text-ink-soft">Entregas pendientes</p>
          <p
            className={
              stats.entregasPendientes > 0
                ? "mt-2 font-display text-3xl font-medium tabular-nums text-terracotta-dark"
                : "mt-2 font-display text-3xl font-medium tabular-nums text-ink"
            }
          >
            {stats.entregasPendientes}
          </p>
          <p className="mt-1 text-xs text-ink-soft">
            {stats.entregasPendientes === 0 ? "Al día" : "Por revisar"}
          </p>
        </Link>

        <Link
          href="/admin/lms/inscripciones"
          className="no-underline rounded-xl border border-ink/10 bg-white p-5 transition-colors hover:bg-mist/40"
        >
          <p className="text-xs text-ink-soft">Inscripciones pendientes</p>
          <p
            className={
              stats.inscripcionesPendientes > 0
                ? "mt-2 font-display text-3xl font-medium tabular-nums text-terracotta-dark"
                : "mt-2 font-display text-3xl font-medium tabular-nums text-ink"
            }
          >
            {stats.inscripcionesPendientes}
          </p>
          <p className="mt-1 text-xs text-ink-soft">
            {stats.inscripcionesPendientes === 0 ? "Al día" : "Por activar"}
          </p>
        </Link>

        <Link
          href="/admin/lms/alumnos"
          className="no-underline rounded-xl border border-ink/10 bg-white p-5 transition-colors hover:bg-mist/40"
        >
          <p className="text-xs text-ink-soft">Alumnos activos</p>
          <p className="mt-2 font-display text-3xl font-medium tabular-nums text-ink">
            {stats.totalAlumnos}
          </p>
          <p className="mt-1 text-xs tabular-nums text-ink-soft">{studentsNote}</p>
        </Link>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Cursos */}
        <section
          aria-label="Cursos"
          className="overflow-hidden rounded-xl border border-ink/10 bg-white lg:col-span-7"
        >
          <div className="flex items-center justify-between border-b border-ink/10 px-6 py-4">
            <h2 className="font-sans text-sm font-medium text-ink">Cursos</h2>
            <Link
              href="/admin/lms/cursos"
              className="no-underline text-xs text-ink-soft transition-colors hover:text-ink"
            >
              Ver todos
            </Link>
          </div>

          {courses.length === 0 ? (
            <div className="px-6 py-8 text-sm text-ink-soft">
              Sin cursos creados
            </div>
          ) : (
            <ul className="divide-y divide-ink/10">
              {courses.map((course) => {
                const isPublished = course.status === "publicado";
                const goal = course.plannedLessonsCount || course.lessonCount;
                return (
                  <li key={course.id}>
                    <Link
                      href={`/admin/lms/cursos/${course.id}`}
                      className="no-underline flex items-start gap-4 px-6 py-3.5 transition-colors hover:bg-sand/50 sm:items-center"
                    >
                      <div className="flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-ink/10 bg-sand">
                        {course.coverImageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={course.coverImageUrl}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={1.5}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="h-4 w-4 text-ink-soft"
                            aria-hidden="true"
                          >
                            <path d="M12 21c-5 0-8-4-8-8 0-5 4-8 8-8 4 0 7 3 7 7 0 4-3 7-7 7zm0 0c0-6 2-9 6-11" />
                          </svg>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm font-medium leading-snug text-ink">
                          {course.title}
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs tabular-nums text-ink-soft">
                          <span>
                            {course.moduleCount}{" "}
                            {course.moduleCount === 1 ? "segmento" : "segmentos"}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {course.countableLessonCount} de {goal} lecciones para %
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {course.examCount}{" "}
                            {course.examCount === 1 ? "examen" : "exámenes"}
                          </span>
                        </p>
                      </div>

                      <div className="hidden shrink-0 items-center gap-4 sm:flex">
                        <span className="inline-flex items-center gap-1.5 text-xs text-ink-soft">
                          <span
                            className={
                              isPublished
                                ? "h-2 w-2 shrink-0 rounded-full bg-sage"
                                : "h-2 w-2 shrink-0 rounded-full bg-ink/25"
                            }
                            aria-hidden="true"
                          />
                          {isPublished ? "Publicado" : "Borrador"}
                        </span>
                        <span className="w-16 text-right text-xs tabular-nums text-ink-soft">
                          {course.activeEnrollments}{" "}
                          {course.activeEnrollments === 1 ? "alumno" : "alumnos"}
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Columna derecha: entregas por revisar e inscripciones pendientes */}
        <div className="space-y-6 lg:col-span-5">
          <section
            aria-label="Entregas por revisar"
            className="overflow-hidden rounded-xl border border-ink/10 bg-white"
          >
            <div className="flex items-center justify-between border-b border-ink/10 px-6 py-4">
              <h2 className="font-sans text-sm font-medium text-ink">
                Entregas por revisar
              </h2>
              <Link
                href="/admin/lms/entregas"
                className="no-underline text-xs text-ink-soft transition-colors hover:text-ink"
              >
                Revisar
              </Link>
            </div>

            {pendingAttempts.length === 0 ? (
              <div className="px-6 py-8 text-sm text-ink-soft">
                Sin entregas pendientes
              </div>
            ) : (
              <ul className="divide-y divide-ink/10">
                {pendingAttempts.slice(0, 5).map((attempt) => (
                  <li key={attempt.id}>
                    <Link
                      href={`/admin/lms/entregas?intento=${attempt.id}`}
                      className="no-underline flex items-center justify-between gap-4 px-6 py-3.5 transition-colors hover:bg-sand/50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">
                          {attempt.studentName || "Alumno"}
                        </p>
                        <p className="truncate text-xs text-ink-soft">
                          {attempt.examTitle} · {attempt.segmentTitle}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs tabular-nums text-ink-soft">
                        {formatShortDate(attempt.submittedAt)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            aria-label="Inscripciones pendientes"
            className="overflow-hidden rounded-xl border border-ink/10 bg-white"
          >
            <div className="flex items-center justify-between border-b border-ink/10 px-6 py-4">
              <h2 className="font-sans text-sm font-medium text-ink">
                Inscripciones pendientes
              </h2>
              <Link
                href="/admin/lms/inscripciones"
                className="no-underline text-xs text-ink-soft transition-colors hover:text-ink"
              >
                Ver todas
              </Link>
            </div>
            <LmsOverviewPending items={pendingEnrollments.slice(0, 5)} />
          </section>
        </div>
      </div>
    </div>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { countLmsStats, listAllCourses, listEnrollments } from "@/lib/lms";
import { LmsOverviewPending } from "@/components/admin/LmsOverviewPending";

export const dynamic = "force-dynamic";

export default async function AdminLmsPage() {
  const user = await getCurrentAdmin();
  if (!user) {
    redirect("/admin/login?next=/admin/lms");
  }

  const courses = listAllCourses();
  const pending = listEnrollments({ status: "pendiente" });
  const stats = countLmsStats();

  const draftComparison =
    stats.cursosBorrador === 0
      ? "Sin borradores"
      : stats.cursosBorrador === 1
        ? "1 borrador"
        : `${stats.cursosBorrador} borradores`;

  const studentsComparison =
    stats.totalAlumnos === 1 ? "1 alumno" : `${stats.totalAlumnos} alumnos`;

  const pendingComparison =
    stats.inscripcionesPendientes === 0 ? "Al día" : "Requieren revisión";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-medium text-ink sm:text-[28px]">
          Resumen
        </h1>
        <Link
          href="/admin/lms/cursos?nuevo=1"
          className="no-underline inline-flex h-9 items-center rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark"
        >
          Nuevo curso
        </Link>
      </header>

      <section
        aria-label="Indicadores"
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <div className="rounded-xl border border-ink/10 bg-white p-5">
          <p className="text-xs text-ink-soft">Cursos publicados</p>
          <p className="mt-2 font-display text-3xl font-medium tabular-nums text-ink">
            {stats.cursosPublicados}
          </p>
          <p className="mt-1 text-xs tabular-nums text-ink-soft/75">
            {draftComparison}
          </p>
        </div>

        <div className="rounded-xl border border-ink/10 bg-white p-5">
          <p className="text-xs text-ink-soft">Inscripciones activas</p>
          <p className="mt-2 font-display text-3xl font-medium tabular-nums text-ink">
            {stats.inscripcionesActivas}
          </p>
          <p className="mt-1 text-xs tabular-nums text-ink-soft/75">
            {studentsComparison}
          </p>
        </div>

        <div className="rounded-xl border border-ink/10 bg-white p-5">
          <p className="text-xs text-ink-soft">Por activar</p>
          <p className="mt-2 font-display text-3xl font-medium tabular-nums text-ink">
            {stats.inscripcionesPendientes}
          </p>
          <p className="mt-1 text-xs text-ink-soft/75">{pendingComparison}</p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <section
          aria-label="Cursos"
          className="overflow-hidden rounded-xl border border-ink/10 bg-white lg:col-span-3"
        >
          <div className="flex items-center justify-between border-b border-ink/10 px-5 py-3.5">
            <h2 className="font-sans text-sm font-medium text-ink">Cursos</h2>
            <Link
              href="/admin/lms/cursos"
              className="no-underline text-xs text-ink-soft transition-colors hover:text-ink"
            >
              Ver todos
            </Link>
          </div>

          {courses.length === 0 ? (
            <div className="px-5 py-8 text-sm text-ink-soft/75">
              Sin cursos creados
            </div>
          ) : (
            <ul className="divide-y divide-ink/10">
              {courses.map((course) => {
                const isPublished = course.status === "publicado";
                return (
                  <li key={course.id}>
                    <Link
                      href={`/admin/lms/cursos/${course.id}`}
                      className="no-underline flex items-center gap-4 px-5 py-3 transition-colors hover:bg-sand/50"
                    >
                      <div className="h-10 w-16 shrink-0 overflow-hidden rounded-md border border-ink/10 bg-sand">
                        {course.coverImageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={course.coverImageUrl}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : null}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">
                          {course.title}
                        </p>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-soft">
                          <span
                            className={
                              isPublished
                                ? "h-2 w-2 shrink-0 rounded-full bg-sage"
                                : "h-2 w-2 shrink-0 rounded-full bg-ink/25"
                            }
                            aria-hidden="true"
                          />
                          <span>{isPublished ? "Publicado" : "Borrador"}</span>
                        </div>
                      </div>

                      <div className="hidden shrink-0 text-right text-xs tabular-nums text-ink-soft sm:block">
                        <p>
                          {course.lessonCount}{" "}
                          {course.lessonCount === 1 ? "lección" : "lecciones"}
                        </p>
                        <p className="mt-0.5 text-ink-soft/75">
                          {course.activeEnrollments}{" "}
                          {course.activeEnrollments === 1 ? "activo" : "activos"}
                        </p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section
          aria-label="Solicitudes pendientes"
          className="overflow-hidden rounded-xl border border-ink/10 bg-white lg:col-span-2"
        >
          <div className="flex items-center justify-between border-b border-ink/10 px-5 py-3.5">
            <h2 className="font-sans text-sm font-medium text-ink">
              Solicitudes pendientes
            </h2>
            <Link
              href="/admin/lms/inscripciones"
              className="no-underline text-xs text-ink-soft transition-colors hover:text-ink"
            >
              Ver todas
            </Link>
          </div>
          <LmsOverviewPending items={pending.slice(0, 6)} />
        </section>
      </div>
    </div>
  );
}

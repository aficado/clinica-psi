import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import {
  countLmsStats,
  getCourseDetailById,
  listAllCourses,
  type CourseDetail,
} from "@/lib/lms";
import { LmsCoursesAdmin } from "@/components/admin/LmsCoursesAdmin";

export const dynamic = "force-dynamic";

export default async function AdminLmsPage() {
  const user = await getCurrentAdmin();
  if (!user) {
    redirect("/admin/login?next=/admin/lms");
  }

  const summaries = listAllCourses();
  const courses: CourseDetail[] = summaries
    .map((c) => getCourseDetailById(c.id))
    .filter((c): c is CourseDetail => c !== null);
  const stats = countLmsStats();

  return (
    <div className="space-y-6">
      <header className="space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-sage">
            Academia · LMS
          </p>
          <h1 className="font-display text-2xl font-medium text-ink sm:text-3xl">
            Cursos y temario
          </h1>
          <p className="text-sm text-ink-soft">
            Crea cursos, organiza módulos y lecciones con video y define qué clases son muestra
            gratuita.
          </p>
        </div>

        <nav
          aria-label="Secciones de la academia"
          className="flex flex-wrap items-center gap-2 border-b border-ink/10 pb-3"
        >
          <Link
            href="/admin/lms"
            aria-current="page"
            className="no-underline inline-flex min-h-9 items-center gap-2 rounded-lg bg-sage px-3.5 py-2 text-sm font-medium text-white"
          >
            Cursos y temario
          </Link>
          <Link
            href="/admin/lms/inscripciones"
            className="no-underline inline-flex min-h-9 items-center gap-2 rounded-lg border border-ink/15 bg-white px-3.5 py-2 text-sm text-ink-soft transition-colors hover:bg-mist hover:text-ink"
          >
            <span>Inscripciones</span>
            {stats.inscripcionesPendientes > 0 ? (
              <span className="rounded-full border border-terracotta/40 bg-terracotta/15 px-1.5 py-0.5 text-xs font-medium tabular-nums leading-none text-ink">
                {stats.inscripcionesPendientes}
              </span>
            ) : null}
          </Link>
          <a
            href="/aula"
            target="_blank"
            rel="noopener noreferrer"
            className="no-underline inline-flex min-h-9 items-center gap-2 rounded-lg border border-ink/15 bg-white px-3.5 py-2 text-sm text-ink-soft transition-colors hover:bg-mist hover:text-ink"
          >
            Previsualizar Aula
          </a>
        </nav>
      </header>

      <LmsCoursesAdmin initialCourses={courses} stats={stats} />
    </div>
  );
}

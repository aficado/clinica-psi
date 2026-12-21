import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getPublicCourseBySlug, listStudentCourses, type CourseLevel } from "@/lib/lms";
import { getSiteProfile } from "@/lib/profile";
import { CourseCurriculumPreview } from "@/components/lms/CourseCurriculumPreview";
import { CourseEnrollBox } from "@/components/lms/CourseEnrollBox";
import { MedicalDisclaimer } from "@/components/MedicalDisclaimer";
import { Container, Icon } from "@/components/ui";
import { formatDurationSummary } from "@/lib/utils";

export const dynamic = "force-dynamic";

const LEVEL_LABELS: Record<CourseLevel, string> = {
  principiante: "Principiante",
  intermedio: "Intermedio",
  avanzado: "Avanzado",
  todos: "Todos los niveles",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const course = getPublicCourseBySlug(slug);
  if (!course) {
    return { title: "Curso no encontrado" };
  }
  return {
    title: course.title,
    description: course.subtitle || course.description.slice(0, 160),
  };
}

export default async function CursoDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const course = getPublicCourseBySlug(slug);
  if (!course) {
    notFound();
  }

  const profile = getSiteProfile();
  const user = await getCurrentUser();

  let enrollmentStatus: "activa" | "pendiente" | null = null;
  if (user && user.role === "student") {
    const mine = listStudentCourses(user.id).find((c) => c.courseId === course.id);
    if (mine?.enrollmentStatus === "activa" || mine?.enrollmentStatus === "pendiente") {
      enrollmentStatus = mine.enrollmentStatus;
    }
  }

  const totalDurationLabel = formatDurationSummary(course.totalDurationSec) || null;
  const descriptionParagraphs = course.description
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <Container className="py-10 sm:py-14">
      <nav aria-label="Ruta de navegación" className="mb-6 flex items-center gap-2 text-sm text-ink-soft">
        <Link href="/cursos" className="no-underline hover:text-sage">
          Cursos
        </Link>
        <Icon name="chevronRight" className="h-3.5 w-3.5 opacity-60" />
        <span className="truncate text-ink">{course.title}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="min-w-0 space-y-10">
          <header>
            <p className="text-sm font-medium text-sage">
              {LEVEL_LABELS[course.level]} · {profile.professionalName}
            </p>
            <h1 className="mt-2 text-3xl font-medium leading-tight text-ink sm:text-5xl">
              {course.title}
            </h1>
            {course.subtitle ? (
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-soft sm:text-lg">
                {course.subtitle}
              </p>
            ) : null}

            <div className="mt-7 overflow-hidden rounded-(--radius-card) border border-ink/10 bg-mist/50">
              {course.coverImageUrl ? (
                <div className="aspect-[16/10] w-full">
                  <img
                    src={course.coverImageUrl}
                    alt={course.title}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-3 bg-mist/60 text-sage">
                  <Icon name="leaf" className="h-10 w-10 opacity-80" />
                  <p className="text-sm font-medium text-sage-dark">{profile.brandName}</p>
                </div>
              )}
            </div>
          </header>

          {/* En móvil la caja de inscripción aparece cerca del hero */}
          <div className="lg:hidden">
            <CourseEnrollBox
              courseId={course.id}
              courseSlug={course.slug}
              courseTitle={course.title}
              priceMxn={course.priceMxn}
              moduleCount={course.moduleCount}
              lessonCount={course.lessonCount}
              totalDurationLabel={totalDurationLabel}
              userRole={user?.role ?? null}
              enrollmentStatus={enrollmentStatus}
              whatsappNumber={profile.whatsappNumber}
              brandName={profile.brandName}
            />
          </div>

          {course.outcomes.length > 0 ? (
            <section
              aria-labelledby="outcomes-heading"
              className="rounded-(--radius-card) border border-ink/10 bg-white p-6 sm:p-8"
            >
              <h2 id="outcomes-heading" className="text-2xl font-medium text-ink">
                Qué aprenderás
              </h2>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {course.outcomes.map((item, idx) => (
                  <li key={`${idx}-${item}`} className="flex items-start gap-2.5 text-sm leading-relaxed text-ink">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-mist text-sage-dark">
                      <Icon name="check" className="h-3.5 w-3.5" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section aria-labelledby="about-course-heading" className="space-y-4">
            <h2 id="about-course-heading" className="text-2xl font-medium text-ink">
              Acerca del curso
            </h2>
            <div className="space-y-4 text-base leading-relaxed text-ink-soft">
              {descriptionParagraphs.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
          </section>

          <section aria-labelledby="curriculum-heading" className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="curriculum-heading" className="text-2xl font-medium text-ink">
                Temario del curso
              </h2>
              <p className="text-sm text-ink-soft tabular-nums">
                {course.moduleCount === 1 ? "1 módulo" : `${course.moduleCount} módulos`} ·{" "}
                {course.lessonCount === 1 ? "1 lección" : `${course.lessonCount} lecciones`}
                {totalDurationLabel ? ` · ${totalDurationLabel}` : ""}
              </p>
            </div>
            <CourseCurriculumPreview modules={course.modules} />
          </section>

          <section
            aria-labelledby="instructor-heading"
            className="flex flex-col gap-5 rounded-(--radius-card) border border-ink/10 bg-white p-6 sm:flex-row sm:items-center sm:p-8"
          >
            {profile.aboutImageUrl ? (
              <img
                src={profile.aboutImageUrl}
                alt={profile.professionalName}
                className="h-20 w-20 shrink-0 rounded-full border border-ink/10 object-cover"
              />
            ) : null}
            <div className="min-w-0">
              <p id="instructor-heading" className="text-xs text-ink-soft">
                Imparte
              </p>
              <h3 className="mt-0.5 text-xl font-medium text-ink">
                {profile.professionalName}
              </h3>
              <p className="mt-1 text-sm text-sage">{profile.professionalRole}</p>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{profile.aboutBio}</p>
            </div>
          </section>

          <MedicalDisclaimer context="curso" />
        </div>

        <div className="hidden lg:sticky lg:top-24 lg:block">
          <CourseEnrollBox
            courseId={course.id}
            courseSlug={course.slug}
            courseTitle={course.title}
            priceMxn={course.priceMxn}
            moduleCount={course.moduleCount}
            lessonCount={course.lessonCount}
            totalDurationLabel={totalDurationLabel}
            userRole={user?.role ?? null}
            enrollmentStatus={enrollmentStatus}
            whatsappNumber={profile.whatsappNumber}
            brandName={profile.brandName}
          />
        </div>
      </div>
    </Container>
  );
}

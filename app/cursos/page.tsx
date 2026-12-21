import type { Metadata } from "next";
import Link from "next/link";
import { listPublicCourses, type CourseLevel } from "@/lib/lms";
import { getSiteProfile } from "@/lib/profile";
import { formatDurationSummary, formatPriceMxn } from "@/lib/utils";
import { Button, Card, Container, Icon } from "@/components/ui";

export const dynamic = "force-dynamic";

const LEVEL_LABELS: Record<CourseLevel, string> = {
  principiante: "Principiante",
  intermedio: "Intermedio",
  avanzado: "Avanzado",
  todos: "Todos los niveles",
};

export async function generateMetadata(): Promise<Metadata> {
  const profile = getSiteProfile();
  return {
    title: "Cursos en línea",
    description: `Programas y talleres grabados de ${profile.brandName} para estudiar a tu ritmo.`,
  };
}

export default async function CursosPage() {
  const profile = getSiteProfile();
  const courses = listPublicCourses();

  return (
    <Container className="py-12 sm:py-16">
      <div className="flex flex-col gap-6 border-b border-ink/10 pb-8 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-medium leading-tight text-ink sm:text-5xl">
            Cursos en línea
          </h1>
          <p className="mt-4 text-base leading-relaxed text-ink-soft sm:text-lg">
            Talleres estructurados en video y guía práctica, impartidos por {profile.professionalName} para avanzar a tu propio ritmo.
          </p>
        </div>

        <Link
          href="/aula"
          className="no-underline inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-(--radius-btn) border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-sage hover:text-sage md:self-auto"
        >
          <span>Ya soy alumno · Ir a mi aula</span>
          <Icon name="arrow" className="h-4 w-4 text-sage" />
        </Link>
      </div>

      {courses.length === 0 ? (
        <Card className="mt-10 p-8 sm:p-10">
          <h2 className="text-2xl font-medium text-ink">
            Próximamente abriremos inscripciones
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft sm:text-base">
            Estamos terminando de grabar y organizar los primeros programas. Mientras tanto, puedes explorar los videos gratuitos o agendar una consulta individual.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button href="/actividades" variant="primary">
              Ver actividades gratuitas
            </Button>
            <Button href="/servicios" variant="ghost">
              Conocer servicios
            </Button>
          </div>
        </Card>
      ) : (
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => {
            const priceLabel = formatPriceMxn(course.priceMxn);
            const durationLabel = formatDurationSummary(course.totalDurationSec);
            const moduleLabel =
              course.moduleCount === 1 ? "1 módulo" : `${course.moduleCount} módulos`;
            const lessonLabel =
              course.lessonCount === 1 ? "1 lección" : `${course.lessonCount} lecciones`;

            return (
              <Card
                key={course.id}
                as="article"
                className="flex min-w-0 flex-col overflow-hidden"
              >
                <Link
                  href={`/cursos/${course.slug}`}
                  className="no-underline block aspect-[16/10] w-full overflow-hidden border-b border-ink/10 bg-mist/60"
                >
                  {course.coverImageUrl ? (
                    <img
                      src={course.coverImageUrl}
                      alt={course.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-mist/70 px-6 text-center text-sage">
                      <Icon name="leaf" className="h-7 w-7 opacity-80" />
                      <span className="text-xs font-medium text-sage-dark">
                        {LEVEL_LABELS[course.level]}
                      </span>
                    </div>
                  )}
                </Link>

                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-center justify-between gap-3 text-xs text-ink-soft">
                    <span className="font-medium text-sage-dark">
                      {LEVEL_LABELS[course.level]}
                    </span>
                    <span className="tabular-nums">
                      {moduleLabel} · {lessonLabel}
                    </span>
                  </div>

                  <h2 className="mt-2.5 text-xl font-medium leading-snug text-ink">
                    <Link
                      href={`/cursos/${course.slug}`}
                      className="no-underline text-ink transition-colors hover:text-sage"
                    >
                      {course.title}
                    </Link>
                  </h2>

                  <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-ink-soft">
                    {course.subtitle || course.description}
                  </p>

                  {durationLabel ? (
                    <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-ink-soft tabular-nums">
                      <Icon name="clock" className="h-3.5 w-3.5 text-sage" />
                      <span>{durationLabel} de contenido</span>
                    </p>
                  ) : null}

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-ink/10 pt-4">
                    <p className="text-base font-medium text-ink tabular-nums">
                      {priceLabel ?? "Consultar acceso"}
                    </p>
                    <Link
                      href={`/cursos/${course.slug}`}
                      className="no-underline inline-flex min-h-10 items-center gap-1.5 rounded-(--radius-btn) bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark"
                    >
                      <span>Ver temario</span>
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </Container>
  );
}

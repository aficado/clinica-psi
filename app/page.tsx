import Link from "next/link";
import { listCategories, listPublicContent } from "@/lib/content";
import { listPublicCourses, type CourseLevel } from "@/lib/lms";
import { getSiteProfile } from "@/lib/profile";
import { listVisibleServices, type ServiceItem } from "@/lib/services";
import { cleanDigits, formatDurationSummary, formatPriceMxn, modalityLabel, waLink } from "@/lib/utils";
import { formatVideoDuration } from "@/components/VideoPlayer";
import { Button, Card, Container, Icon, SectionTitle } from "@/components/ui";
import { MapBlock } from "@/components/MapBlock";

export const dynamic = "force-dynamic";

const COURSE_LEVEL_LABELS: Record<CourseLevel, string> = {
  principiante: "Principiante",
  intermedio: "Intermedio",
  avanzado: "Avanzado",
  todos: "Todos los niveles",
};

function groupByCategory(services: ServiceItem[]): Array<{ category: string; items: ServiceItem[] }> {
  const map = new Map<string, ServiceItem[]>();
  for (const s of services) {
    const key = s.category.trim() || "Servicios";
    const list = map.get(key) ?? [];
    list.push(s);
    map.set(key, list);
  }
  return Array.from(map.entries()).map(([category, items]) => ({ category, items }));
}

export default function HomePage() {
  const profile = getSiteProfile();
  const services = listVisibleServices();
  const groups = groupByCategory(services);
  const showCategoryHeadings = groups.length > 1;

  const courses = listPublicCourses().slice(0, 3);
  const activityItems = listPublicContent("actividad", { limit: 3 });
  const preventiveItems = listPublicContent("preventivo", { limit: 3 });
  const activityCategories = listCategories("actividad", { onlyVisible: true });
  const preventiveCategories = listCategories("preventivo", { onlyVisible: true });

  const hasWa = cleanDigits(profile.whatsappNumber).length > 0;
  const primaryCtaHref = profile.bookingEnabled
    ? "/agendar"
    : hasWa
      ? waLink(
          profile.whatsappNumber,
          `Hola, me gustaría agendar una sesión en ${profile.brandName}.`,
        )
      : "/contacto";
  const primaryCtaExternal = !profile.bookingEnabled && hasWa;
  const primaryCtaLabel = profile.bookingEnabled
    ? "Agendar cita"
    : hasWa
      ? "Escribir por WhatsApp"
      : "Contactar";

  return (
    <>
      <section className="py-12 sm:py-16 lg:py-20">
        <Container>
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16">
            <div className="max-w-xl">
              {profile.professionalRole ? (
                <p className="mb-3 text-sm font-medium text-sage">{profile.professionalRole}</p>
              ) : null}
              <h1 className="text-4xl font-medium leading-[1.12] text-ink sm:text-5xl">
                {profile.heroTitle}
              </h1>
              <p className="mt-5 text-base leading-relaxed text-ink-soft sm:text-lg">
                {profile.heroSubtitle}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button href={primaryCtaHref} external={primaryCtaExternal} variant="primary">
                  {primaryCtaLabel}
                </Button>
                <Button href="#servicios" variant="ghost">
                  Ver servicios
                </Button>
              </div>
              <div className="mt-8 flex flex-col gap-2 border-t border-ink/10 pt-5 text-sm text-ink-soft sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 sm:gap-y-2">
                {profile.hoursText ? (
                  <p className="flex items-center gap-2">
                    <Icon name="clock" className="h-4 w-4 text-sage" />
                    <span>{profile.hoursText}</span>
                  </p>
                ) : null}
                <p>
                  También incluye{" "}
                  <Link href="#recursos" className="font-medium text-sage hover:text-sage-dark">
                    prácticas gratuitas y guías preventivas
                  </Link>
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-ink/10 bg-mist p-2">
              <div className="aspect-4/3 overflow-hidden rounded-lg bg-mist-deep">
                <img
                  src={profile.heroImageUrl || "/images/hero.svg"}
                  alt={`Espacio de atención de ${profile.brandName}`}
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section id="servicios" className="scroll-mt-20 border-t border-ink/10 py-16 sm:py-20">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionTitle
              title="Servicios y terapias"
              description="Consulta la duración, modalidad e inversión de cada sesión antes de agendar."
            />
            {services.length > 0 ? (
              <Link
                href="/servicios"
                className="text-sm font-medium text-sage hover:text-sage-dark"
              >
                Ver catálogo completo
              </Link>
            ) : null}
          </div>

          {services.length === 0 ? (
            <Card className="mt-8 p-6 sm:p-8">
              <p className="text-base font-medium text-ink">Servicios en actualización</p>
              <p className="mt-1.5 text-sm text-ink-soft">
                Estamos actualizando la lista de sesiones disponibles. Escríbenos para recibir información directa.
              </p>
            </Card>
          ) : (
            <div className="mt-10 space-y-12">
              {groups.map((group) => (
                <div key={group.category}>
                  {showCategoryHeadings ? (
                    <h3 className="mb-5 border-b border-ink/10 pb-2 font-display text-xl font-medium text-ink">
                      {group.category}
                    </h3>
                  ) : null}
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {group.items.map((svc) => {
                      const price = formatPriceMxn(svc.priceMxn);
                      const HeadingTag = showCategoryHeadings ? "h4" : "h3";
                      return (
                        <Card
                          as="article"
                          key={svc.id}
                          className="flex h-full flex-col overflow-hidden transition-colors hover:border-sage/50"
                        >
                          {svc.imageUrl ? (
                            <div className="aspect-16/10 overflow-hidden bg-mist/60">
                              <img
                                src={svc.imageUrl}
                                alt={svc.name}
                                className="h-full w-full object-cover"
                              />
                            </div>
                          ) : null}
                          <div className="flex flex-1 flex-col p-6">
                            {!showCategoryHeadings && svc.category ? (
                              <p className="mb-2 text-xs font-medium text-sage">{svc.category}</p>
                            ) : null}
                            <HeadingTag className="font-display text-xl font-medium leading-snug text-ink">
                              <Link
                                href={`/servicios/${svc.slug}`}
                                className="no-underline hover:text-sage"
                              >
                                {svc.name}
                              </Link>
                            </HeadingTag>
                            {svc.summary ? (
                              <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">
                                {svc.summary}
                              </p>
                            ) : null}

                            <div className="mt-auto pt-6">
                              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-4 text-xs text-ink-soft tabular-nums">
                                <span>
                                  {svc.durationMin} min ·{" "}
                                  {svc.modalities.map(modalityLabel).join(" / ")}
                                </span>
                                {price ? (
                                  <span className="font-medium text-ink">{price}</span>
                                ) : null}
                              </div>
                              <div className="mt-4 flex items-center gap-4 text-sm font-medium">
                                <Link
                                  href={`/servicios/${svc.slug}`}
                                  className="text-sage hover:text-sage-dark"
                                >
                                  Ver detalles
                                </Link>
                                {profile.bookingEnabled ? (
                                  <Link
                                    href={`/agendar?servicio=${svc.slug}`}
                                    className="text-ink-soft hover:text-ink"
                                  >
                                    Agendar
                                  </Link>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Container>
      </section>

      <section
        id="cursos"
        className="scroll-mt-20 border-t border-ink/10 bg-mist/40 py-16 sm:py-20"
      >
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionTitle
              title="Cursos y formación"
              description="Clases grabadas paso a paso para practicar y profundizar a tu ritmo desde casa."
            />
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              <Link
                href="/cursos"
                className="font-medium text-sage hover:text-sage-dark"
              >
                Ver cursos
              </Link>
              <Link
                href="/aula"
                className="text-ink-soft hover:text-ink"
              >
                ¿Ya eres alumno? Ir al aula
              </Link>
            </div>
          </div>

          {courses.length === 0 ? (
            <Card className="mt-8 p-6 sm:p-8">
              <p className="font-display text-xl font-medium text-ink">
                Próximos cursos en preparación
              </p>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
                Aún no hay cursos publicados en el catálogo. Publicaremos aquí cada programa con su
                temario, duración e inversión. Si ya tienes una cuenta activa, puedes ingresar
                directo al aula.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button href="/cursos" variant="ghost">
                  Ir al catálogo de cursos
                </Button>
                <Button href="/aula" variant="primary">
                  Ir al aula de alumnos
                </Button>
              </div>
            </Card>
          ) : (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {courses.map((course) => {
                const price =
                  course.priceMxn === 0 ? "Gratuito" : formatPriceMxn(course.priceMxn);
                const duration = formatDurationSummary(course.totalDurationSec);
                const lessonsLabel =
                  course.lessonCount === 1
                    ? "1 lección"
                    : `${course.lessonCount} lecciones`;
                const summary = course.subtitle || course.description;

                return (
                  <Card
                    as="article"
                    key={course.id}
                    className="flex h-full flex-col overflow-hidden transition-colors hover:border-sage/50"
                  >
                    {course.coverImageUrl ? (
                      <div className="aspect-16/10 overflow-hidden bg-mist/60">
                        <img
                          src={course.coverImageUrl}
                          alt={course.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : null}
                    <div className="flex flex-1 flex-col p-6">
                      <p className="mb-2 text-xs font-medium text-sage">
                        {COURSE_LEVEL_LABELS[course.level]}
                      </p>
                      <h3 className="font-display text-xl font-medium leading-snug text-ink">
                        <Link
                          href={`/cursos/${course.slug}`}
                          className="no-underline hover:text-sage"
                        >
                          {course.title}
                        </Link>
                      </h3>
                      {summary ? (
                        <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-ink-soft">
                          {summary}
                        </p>
                      ) : null}

                      <div className="mt-auto pt-6">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-4 text-xs text-ink-soft tabular-nums">
                          <span>
                            {duration ? `${lessonsLabel} · ${duration}` : lessonsLabel}
                          </span>
                          {price ? (
                            <span className="font-medium text-ink">{price}</span>
                          ) : null}
                        </div>
                        <div className="mt-4 flex items-center justify-between gap-4 text-sm font-medium">
                          <Link
                            href={`/cursos/${course.slug}`}
                            className="text-sage hover:text-sage-dark"
                          >
                            Ver curso
                          </Link>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </Container>
      </section>

      <section
        id="recursos"
        className="scroll-mt-20 border-t border-ink/10 py-16 sm:py-20"
      >
        <Container>
          <SectionTitle
            title="Recursos gratuitos y prevención"
            description="Prácticas en video para hacer en casa y guías de cuidado cotidiano organizadas por disciplina."
          />

          <div className="mt-10 grid gap-12 lg:grid-cols-2 lg:gap-16">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h3 className="font-display text-2xl font-medium text-ink">
                  Actividades guiadas en video
                </h3>
                <Link
                  href="/actividades"
                  className="shrink-0 text-sm font-medium text-sage hover:text-sage-dark"
                >
                  Ver actividades
                </Link>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                {activityItems.length > 0
                  ? "Sesiones grabadas para respirar mejor, soltar tensión y moverte a tu ritmo."
                  : "Aún no hay videos publicados. Aquí aparecerán las prácticas organizadas por categoría."}
              </p>

              {activityItems.length > 0 ? (
                <ul className="mt-6 divide-y divide-ink/10 border-t border-b border-ink/10">
                  {activityItems.map((item) => {
                    const duration = formatVideoDuration(item.videoDurationSec);
                    return (
                      <li key={item.id}>
                        <Link
                          href={`/actividades/${item.slug}`}
                          className="no-underline group flex items-start gap-4 py-4 transition-colors hover:bg-mist/60 sm:px-2"
                        >
                          <div className="aspect-video w-24 shrink-0 overflow-hidden rounded-lg border border-ink/10 bg-mist sm:w-28">
                            {item.coverImageUrl ? (
                              <img
                                src={item.coverImageUrl}
                                alt={item.title}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-white text-sage">
                                <svg
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth={1.5}
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  className="h-5 w-5"
                                  aria-hidden="true"
                                >
                                  <path d="M8 6l10 6-10 6V6z" />
                                </svg>
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-display text-lg font-medium leading-snug text-ink transition-colors group-hover:text-sage">
                              {item.title}
                            </p>
                            {item.summary ? (
                              <p className="mt-1 line-clamp-2 text-sm text-ink-soft">
                                {item.summary}
                              </p>
                            ) : null}
                            <p className="mt-2 text-xs text-ink-soft tabular-nums">
                              <span className="font-medium text-sage">{item.categoryName}</span>
                              {duration ? ` · ${duration}` : ""}
                            </p>
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : activityCategories.length > 0 ? (
                <ul className="mt-6 divide-y divide-ink/10 border-t border-b border-ink/10">
                  {activityCategories.map((category) => (
                    <li key={category.id}>
                      <Link
                        href={`/actividades?cat=${encodeURIComponent(category.slug)}`}
                        className="no-underline group flex items-start justify-between gap-4 py-4 transition-colors hover:bg-mist/60 sm:px-2"
                      >
                        <div className="min-w-0">
                          <p className="font-display text-lg font-medium leading-snug text-ink transition-colors group-hover:text-sage">
                            {category.name}
                          </p>
                          {category.description ? (
                            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                              {category.description}
                            </p>
                          ) : null}
                        </div>
                        <span className="mt-1 shrink-0 text-xs font-medium text-sage">
                          Explorar
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-6 border-t border-ink/10 pt-4 text-sm text-ink-soft">
                  Próximamente estarán disponibles las categorías de práctica guiada.
                </p>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h3 className="font-display text-2xl font-medium text-ink">
                  Información preventiva
                </h3>
                <Link
                  href="/bienestar"
                  className="shrink-0 text-sm font-medium text-sage hover:text-sage-dark"
                >
                  Ver biblioteca
                </Link>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                {preventiveItems.length > 0
                  ? "Artículos y videos educativos para entender el estrés, el descanso y el cuidado corporal."
                  : "Aún no hay piezas publicadas. La biblioteca cubrirá estas disciplinas activas."}
              </p>

              {preventiveItems.length > 0 ? (
                <ul className="mt-6 divide-y divide-ink/10 border-t border-b border-ink/10">
                  {preventiveItems.map((item) => {
                    const kindLabel = item.kind === "video" ? "Video" : "Artículo";
                    const duration =
                      item.kind === "video" ? formatVideoDuration(item.videoDurationSec) : null;
                    return (
                      <li key={item.id}>
                        <Link
                          href={`/bienestar/${item.slug}`}
                          className="no-underline group flex items-start gap-4 py-4 transition-colors hover:bg-mist/60 sm:px-2"
                        >
                          {item.coverImageUrl ? (
                            <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg border border-ink/10 bg-mist">
                              <img
                                src={item.coverImageUrl}
                                alt={item.title}
                                className="h-full w-full object-cover"
                              />
                            </div>
                          ) : null}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                              <span className="text-xs font-medium text-sage">
                                {item.categoryName}
                              </span>
                              <span className="text-xs text-ink-soft tabular-nums">
                                {duration ? `${kindLabel} · ${duration}` : kindLabel}
                              </span>
                            </div>
                            <p className="mt-1 font-display text-lg font-medium leading-snug text-ink transition-colors group-hover:text-sage">
                              {item.title}
                            </p>
                            {item.summary ? (
                              <p className="mt-1 line-clamp-2 text-sm text-ink-soft">
                                {item.summary}
                              </p>
                            ) : null}
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : preventiveCategories.length > 0 ? (
                <ul className="mt-6 divide-y divide-ink/10 border-t border-b border-ink/10">
                  {preventiveCategories.map((category) => (
                    <li key={category.id}>
                      <Link
                        href={`/bienestar?cat=${encodeURIComponent(category.slug)}`}
                        className="no-underline group flex items-start justify-between gap-4 py-4 transition-colors hover:bg-mist/60 sm:px-2"
                      >
                        <div className="min-w-0">
                          <p className="font-display text-lg font-medium leading-snug text-ink transition-colors group-hover:text-sage">
                            {category.name}
                          </p>
                          {category.description ? (
                            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                              {category.description}
                            </p>
                          ) : null}
                        </div>
                        <span className="mt-1 shrink-0 text-xs font-medium text-sage">
                          Explorar
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-6 border-t border-ink/10 pt-4 text-sm text-ink-soft">
                  Próximamente estarán disponibles las disciplinas preventivas.
                </p>
              )}
            </div>
          </div>

          <p className="mt-8 text-xs text-ink-soft">
            El contenido gratuito y preventivo es informativo y no sustituye la atención médica ni psicológica individual.
          </p>
        </Container>
      </section>

      <section className="border-t border-ink/10 bg-mist/40 py-16 sm:py-20">
        <Container>
          <div className="grid items-center gap-10 md:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:gap-16">
            <div className="mx-auto w-full max-w-xs overflow-hidden rounded-2xl border border-ink/10 bg-white p-2 md:mx-0 md:max-w-none">
              <div className="aspect-square overflow-hidden rounded-lg bg-mist">
                <img
                  src={profile.aboutImageUrl || "/images/avatar.svg"}
                  alt={profile.professionalName}
                  className="h-full w-full object-cover"
                />
              </div>
            </div>

            <div className="max-w-2xl">
              <SectionTitle
                eyebrow={profile.professionalRole || undefined}
                title={profile.professionalName}
              />
              <p className="mt-4 text-base leading-relaxed text-ink-soft">{profile.aboutBio}</p>

              {profile.credentials.length > 0 ? (
                <ul className="mt-6 space-y-2.5 text-sm text-ink">
                  {profile.credentials.map((cred, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <Icon name="check" className="mt-0.5 h-4 w-4 text-sage" />
                      <span>{cred}</span>
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="mt-8 flex flex-wrap gap-3">
                <Button href="/nosotros" variant="ghost">
                  Conocer más sobre mi enfoque
                </Button>
                <Button href={primaryCtaHref} external={primaryCtaExternal} variant="primary">
                  {primaryCtaLabel}
                </Button>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="border-t border-ink/10 py-16 sm:py-20">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start lg:gap-14">
            <div>
              <SectionTitle
                title="Ubicación y contacto"
                description="Atención presencial con cita previa y sesiones por videollamada."
              />

              <dl className="mt-8 space-y-5 text-sm">
                {profile.address ? (
                  <div className="flex items-start gap-3">
                    <Icon name="pin" className="mt-0.5 h-4 w-4 text-sage" />
                    <div>
                      <dt className="font-medium text-ink">Dirección</dt>
                      <dd className="mt-0.5 text-ink-soft">
                        {profile.address}
                        {profile.city &&
                        !profile.address.toLowerCase().includes(profile.city.toLowerCase())
                          ? `, ${profile.city}`
                          : ""}
                      </dd>
                    </div>
                  </div>
                ) : null}

                {profile.hoursText ? (
                  <div className="flex items-start gap-3">
                    <Icon name="clock" className="mt-0.5 h-4 w-4 text-sage" />
                    <div>
                      <dt className="font-medium text-ink">Horarios</dt>
                      <dd className="mt-0.5 text-ink-soft">{profile.hoursText}</dd>
                    </div>
                  </div>
                ) : null}

                {hasWa ? (
                  <div className="flex items-start gap-3">
                    <Icon name="phone" className="mt-0.5 h-4 w-4 text-sage" />
                    <div>
                      <dt className="font-medium text-ink">WhatsApp</dt>
                      <dd className="mt-0.5">
                        <a
                          href={waLink(
                            profile.whatsappNumber,
                            `Hola, me gustaría información sobre las consultas en ${profile.brandName}.`,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sage hover:text-sage-dark"
                        >
                          {profile.whatsappDisplay || `+${cleanDigits(profile.whatsappNumber)}`}
                        </a>
                      </dd>
                    </div>
                  </div>
                ) : null}

                {profile.contactEmail ? (
                  <div className="flex items-start gap-3">
                    <Icon name="mail" className="mt-0.5 h-4 w-4 text-sage" />
                    <div>
                      <dt className="font-medium text-ink">Correo electrónico</dt>
                      <dd className="mt-0.5">
                        <a
                          href={`mailto:${profile.contactEmail}`}
                          className="break-all text-sage hover:text-sage-dark"
                        >
                          {profile.contactEmail}
                        </a>
                      </dd>
                    </div>
                  </div>
                ) : null}
              </dl>

              <div className="mt-8 flex flex-wrap gap-3">
                <Button href={primaryCtaHref} external={primaryCtaExternal} variant="primary">
                  {primaryCtaLabel}
                </Button>
                <Button href="/contacto" variant="ghost">
                  Ir a contacto
                </Button>
              </div>
            </div>

            <MapBlock
              brandName={profile.brandName}
              address={profile.address}
              city={profile.city}
              mapQuery={profile.mapQuery}
              mapEmbedUrl={profile.mapEmbedUrl}
            />
          </div>
        </Container>
      </section>
    </>
  );
}

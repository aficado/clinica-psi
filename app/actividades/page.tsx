import type { Metadata } from "next";
import Link from "next/link";
import { listCategories, listPublicContent } from "@/lib/content";
import { getSiteProfile } from "@/lib/profile";
import { cleanDigits, cn, waLink } from "@/lib/utils";
import { MedicalDisclaimer } from "@/components/MedicalDisclaimer";
import { formatVideoDuration } from "@/components/VideoPlayer";
import { Button, Card, Container, Icon } from "@/components/ui";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const profile = getSiteProfile();
  return {
    title: "Actividades gratuitas",
    description: `Videos guiados de respiración, movilidad y movimiento gratuito en ${profile.brandName}.`,
  };
}

export default async function ActividadesPage({
  searchParams,
}: {
  searchParams: Promise<{ cat?: string }>;
}) {
  const { cat } = await searchParams;
  const rawCat = typeof cat === "string" ? cat.trim() : "";

  const profile = getSiteProfile();
  const categories = listCategories("actividad", { onlyVisible: true });
  const items = listPublicContent("actividad", {
    categorySlug: rawCat || undefined,
  });
  const activeCategory = categories.find((c) => c.slug === rawCat);
  const hasWa = cleanDigits(profile.whatsappNumber).length > 0;
  const primaryBookingHref = profile.bookingEnabled
    ? "/agendar"
    : hasWa
      ? waLink(profile.whatsappNumber, `Hola, me gustaría agendar una consulta en ${profile.brandName}.`)
      : "/contacto";

  return (
    <Container className="py-12 sm:py-16">
      <div className="max-w-2xl">
        <p className="mb-2 text-sm font-medium text-sage">Recursos gratuitos</p>
        <h1 className="text-4xl font-medium leading-tight text-ink sm:text-5xl">
          Actividades en video
        </h1>
        <p className="mt-4 text-base leading-relaxed text-ink-soft sm:text-lg">
          Prácticas guiadas de respiración, movilidad y movimiento para hacer a tu ritmo desde casa.
        </p>
      </div>

      {categories.length > 0 ? (
        <nav
          aria-label="Filtrar actividades por categoría"
          className="mt-8 flex flex-wrap gap-2 border-b border-ink/10 pb-6"
        >
          <Link
            href="/actividades"
            className={cn(
              "no-underline inline-flex min-h-10 items-center rounded-(--radius-btn) px-4 text-sm font-medium transition-colors",
              !rawCat
                ? "bg-sage text-white"
                : "border border-ink/15 bg-white text-ink hover:border-sage hover:text-sage",
            )}
            aria-current={!rawCat ? "page" : undefined}
          >
            Todas
          </Link>
          {categories.map((category) => {
            const active = category.slug === rawCat;
            return (
              <Link
                key={category.id}
                href={`/actividades?cat=${encodeURIComponent(category.slug)}`}
                className={cn(
                  "no-underline inline-flex min-h-10 items-center rounded-(--radius-btn) px-4 text-sm font-medium transition-colors",
                  active
                    ? "bg-sage text-white"
                    : "border border-ink/15 bg-white text-ink hover:border-sage hover:text-sage",
                )}
                aria-current={active ? "page" : undefined}
              >
                {category.name}
              </Link>
            );
          })}
        </nav>
      ) : null}

      {activeCategory?.description ? (
        <p className="mt-6 max-w-2xl text-sm leading-relaxed text-ink-soft">
          {activeCategory.description}
        </p>
      ) : null}

      {items.length === 0 ? (
        <Card className="mt-8 p-6 sm:p-8">
          <h2 className="text-xl font-medium text-ink">
            {rawCat
              ? "No hay videos publicados en esta categoría por ahora"
              : "Aún no hay actividades en video publicadas"}
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
            {rawCat
              ? "Puedes explorar el resto de las categorías o conocer las sesiones disponibles en consultorio."
              : "Estamos preparando nuevas prácticas guiadas. Mientras tanto, puedes consultar los servicios o agendar una sesión individual."}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {rawCat ? (
              <Button href="/actividades" variant="primary">
                Ver todas las actividades
              </Button>
            ) : (
              <Button
                href={primaryBookingHref}
                external={!profile.bookingEnabled && hasWa}
                variant="primary"
              >
                {profile.bookingEnabled ? "Agendar consulta" : hasWa ? "Escribir por WhatsApp" : "Ir a contacto"}
              </Button>
            )}
            <Button href="/servicios" variant="ghost">
              Ver servicios
            </Button>
          </div>
        </Card>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const duration = formatVideoDuration(item.videoDurationSec);
            return (
              <Card as="article" key={item.id} className="flex h-full flex-col overflow-hidden">
                <Link
                  href={`/actividades/${item.slug}`}
                  className="no-underline block aspect-video overflow-hidden bg-mist"
                  aria-label={`Ver video: ${item.title}`}
                >
                  {item.coverImageUrl ? (
                    <img
                      src={item.coverImageUrl}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-mist text-sage">
                      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-sage/25 bg-white">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.6}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="ml-0.5 h-5 w-5"
                          aria-hidden="true"
                        >
                          <path d="M8 6l10 6-10 6V6z" />
                        </svg>
                      </span>
                    </div>
                  )}
                </Link>

                <div className="flex flex-1 flex-col p-6">
                  <div className="mb-2 flex items-center justify-between gap-3 text-xs text-ink-soft">
                    <span className="font-medium text-sage">{item.categoryName}</span>
                    {duration ? (
                      <span className="inline-flex shrink-0 items-center gap-1 tabular-nums">
                        <Icon name="clock" className="h-3.5 w-3.5" />
                        {duration}
                      </span>
                    ) : null}
                  </div>
                  <h2 className="font-display text-xl font-medium leading-snug text-ink">
                    <Link
                      href={`/actividades/${item.slug}`}
                      className="no-underline hover:text-sage"
                    >
                      {item.title}
                    </Link>
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">{item.summary}</p>
                  <div className="mt-auto pt-5">
                    <Link
                      href={`/actividades/${item.slug}`}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-sage hover:text-sage-dark"
                    >
                      Ver video
                      <Icon name="arrow" className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <MedicalDisclaimer className="mt-12" />
    </Container>
  );
}

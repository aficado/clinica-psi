import type { Metadata } from "next";
import Link from "next/link";
import { listCategories, listPublicContent, type ContentKind } from "@/lib/content";
import { getSiteProfile } from "@/lib/profile";
import { cleanDigits, cn, waLink } from "@/lib/utils";
import { MedicalDisclaimer } from "@/components/MedicalDisclaimer";
import { formatVideoDuration } from "@/components/VideoPlayer";
import { Button, Card, Container, Icon } from "@/components/ui";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const profile = getSiteProfile();
  return {
    title: "Bienestar preventivo",
    description: `Artículos y videos educativos sobre psicología, medicina china, cuerpo y nutrición en ${profile.brandName}.`,
  };
}

function buildBienestarHref(cat?: string, tipo?: string): string {
  const params = new URLSearchParams();
  if (cat) params.set("cat", cat);
  if (tipo && (tipo === "articulo" || tipo === "video")) params.set("tipo", tipo);
  const qs = params.toString();
  return qs ? `/bienestar?${qs}` : "/bienestar";
}

export default async function BienestarPage({
  searchParams,
}: {
  searchParams: Promise<{ cat?: string; tipo?: string }>;
}) {
  const { cat, tipo } = await searchParams;
  const rawCat = typeof cat === "string" ? cat.trim() : "";
  const rawTipo = typeof tipo === "string" ? tipo.trim() : "";
  const selectedKind: ContentKind | undefined =
    rawTipo === "articulo" ? "articulo" : rawTipo === "video" ? "video" : undefined;

  const profile = getSiteProfile();
  const categories = listCategories("preventivo", { onlyVisible: true });
  const items = listPublicContent("preventivo", {
    categorySlug: rawCat || undefined,
    kind: selectedKind,
  });
  const activeCategory = categories.find((c) => c.slug === rawCat);
  const hasFilters = Boolean(rawCat || selectedKind);
  const hasWa = cleanDigits(profile.whatsappNumber).length > 0;
  const bookingHref = profile.bookingEnabled
    ? "/agendar"
    : hasWa
      ? waLink(profile.whatsappNumber, `Hola, me gustaría agendar una consulta en ${profile.brandName}.`)
      : "/contacto";

  const typeOptions: Array<{ value: string; label: string }> = [
    { value: "", label: "Todos" },
    { value: "articulo", label: "Artículos" },
    { value: "video", label: "Videos" },
  ];

  return (
    <Container className="py-12 sm:py-16">
      <div className="max-w-2xl">
        <p className="mb-2 text-sm font-medium text-sage">Biblioteca preventiva</p>
        <h1 className="text-4xl font-medium leading-tight text-ink sm:text-5xl">
          Bienestar y prevención
        </h1>
        <p className="mt-4 text-base leading-relaxed text-ink-soft sm:text-lg">
          Guías claras sobre salud emocional, medicina tradicional china, cuidado corporal y hábitos diarios.
        </p>
      </div>

      <div className="mt-8 flex flex-col gap-4 border-b border-ink/10 pb-6 lg:flex-row lg:items-center lg:justify-between">
        {categories.length > 0 ? (
          <nav
            aria-label="Filtrar por disciplina"
            className="flex flex-wrap gap-2"
          >
            <Link
              href={buildBienestarHref(undefined, selectedKind)}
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
                  href={buildBienestarHref(category.slug, selectedKind)}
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

        <nav
          aria-label="Filtrar por formato"
          className="inline-flex w-fit shrink-0 items-center gap-1 rounded-(--radius-btn) border border-ink/10 bg-white p-1"
        >
          {typeOptions.map((opt) => {
            const active = (selectedKind ?? "") === opt.value;
            return (
              <Link
                key={opt.value || "todos"}
                href={buildBienestarHref(rawCat || undefined, opt.value || undefined)}
                className={cn(
                  "no-underline inline-flex min-h-9 items-center whitespace-nowrap rounded-lg px-3.5 text-sm font-medium transition-colors",
                  active ? "bg-mist text-sage-dark" : "text-ink-soft hover:text-ink",
                )}
                aria-current={active ? "page" : undefined}
              >
                {opt.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {activeCategory?.description ? (
        <p className="mt-6 max-w-2xl text-sm leading-relaxed text-ink-soft">
          {activeCategory.description}
        </p>
      ) : null}

      {items.length === 0 ? (
        <Card className="mt-8 p-6 sm:p-8">
          <h2 className="text-xl font-medium text-ink">
            {hasFilters
              ? "No hay publicaciones con estos filtros por ahora"
              : "Aún no hay contenido preventivo publicado"}
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
            {hasFilters
              ? "Prueba cambiando la disciplina o el formato para ver otras piezas disponibles."
              : "Estamos preparando artículos y videos educativos. Si tienes una consulta puntual, puedes agendar una sesión o revisar los servicios."}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {hasFilters ? (
              <Button href="/bienestar" variant="primary">
                Limpiar filtros
              </Button>
            ) : (
              <Button
                href={bookingHref}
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
            const duration = item.kind === "video" ? formatVideoDuration(item.videoDurationSec) : null;
            return (
              <Card as="article" key={item.id} className="flex h-full flex-col overflow-hidden">
                {item.coverImageUrl ? (
                  <Link
                    href={`/bienestar/${item.slug}`}
                    className="no-underline block aspect-16/10 overflow-hidden bg-mist"
                    aria-label={item.title}
                  >
                    <img
                      src={item.coverImageUrl}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  </Link>
                ) : item.kind === "video" ? (
                  <Link
                    href={`/bienestar/${item.slug}`}
                    className="no-underline flex aspect-16/10 items-center justify-center bg-mist text-sage"
                    aria-label={`Ver video: ${item.title}`}
                  >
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
                  </Link>
                ) : null}

                <div className="flex flex-1 flex-col p-6">
                  <div className="mb-2 flex items-center justify-between gap-2 text-xs text-ink-soft">
                    <span className="font-medium text-sage">
                      {item.categoryName} · {item.kind === "video" ? "Video" : "Artículo"}
                    </span>
                    {duration ? <span className="tabular-nums">{duration}</span> : null}
                  </div>
                  <h2 className="font-display text-xl font-medium leading-snug text-ink">
                    <Link
                      href={`/bienestar/${item.slug}`}
                      className="no-underline hover:text-sage"
                    >
                      {item.title}
                    </Link>
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">{item.summary}</p>
                  <div className="mt-auto pt-5">
                    <Link
                      href={`/bienestar/${item.slug}`}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-sage hover:text-sage-dark"
                    >
                      {item.kind === "video" ? "Ver video" : "Leer artículo"}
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

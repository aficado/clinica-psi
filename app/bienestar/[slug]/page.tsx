import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicContentBySlug, listPublicContent } from "@/lib/content";
import { getSiteProfile } from "@/lib/profile";
import { cleanDigits, waLink } from "@/lib/utils";
import { MedicalDisclaimer } from "@/components/MedicalDisclaimer";
import { VideoPlayer, formatVideoDuration } from "@/components/VideoPlayer";
import { Button, Card, Container, Icon } from "@/components/ui";

export const dynamic = "force-dynamic";

function formatPublishedDate(ts: number | null): string | null {
  if (!ts) return null;
  try {
    return new Intl.DateTimeFormat("es-MX", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(ts));
  } catch {
    return null;
  }
}

function renderSafeMarkdown(markdown: string) {
  const blocks = markdown
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks.map((block, idx) => {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 1 && lines[0].startsWith("## ")) {
      return (
        <h2 key={idx} className="pt-4 font-display text-2xl font-medium text-ink">
          {lines[0].slice(3).trim()}
        </h2>
      );
    }

    if (lines.length === 1 && lines[0].startsWith("### ")) {
      return (
        <h3 key={idx} className="pt-2 font-display text-xl font-medium text-ink">
          {lines[0].slice(4).trim()}
        </h3>
      );
    }

    if (lines.every((l) => l.startsWith("- "))) {
      return (
        <ul key={idx} className="list-disc space-y-2 pl-5 text-base leading-relaxed text-ink-soft">
          {lines.map((line, i) => (
            <li key={i}>{line.slice(2).trim()}</li>
          ))}
        </ul>
      );
    }

    return (
      <p key={idx} className="whitespace-pre-line text-base leading-relaxed text-ink-soft">
        {lines.join("\n")}
      </p>
    );
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = getPublicContentBySlug("preventivo", slug);
  if (!item) return {};

  const profile = getSiteProfile();
  return {
    title: item.title,
    description: item.summary || `Información preventiva en ${profile.brandName}.`,
    openGraph: {
      type: item.kind === "articulo" ? "article" : "website",
      title: `${item.title} · ${profile.brandName}`,
      description: item.summary,
    },
  };
}

export default async function BienestarDetallePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = getPublicContentBySlug("preventivo", slug);
  if (!item) notFound();

  const profile = getSiteProfile();
  const publishedLabel = formatPublishedDate(item.publishedAt);
  const duration = item.kind === "video" ? formatVideoDuration(item.videoDurationSec) : null;
  const allOthers = listPublicContent("preventivo").filter((other) => other.id !== item.id);
  const related = [
    ...allOthers.filter((other) => other.categoryId === item.categoryId),
    ...allOthers.filter((other) => other.categoryId !== item.categoryId),
  ].slice(0, 3);

  const hasWa = cleanDigits(profile.whatsappNumber).length > 0;
  const bookingHref = profile.bookingEnabled
    ? "/agendar"
    : hasWa
      ? waLink(
          profile.whatsappNumber,
          `Hola, leí "${item.title}" y me gustaría agendar una consulta en ${profile.brandName}.`,
        )
      : "/contacto";

  return (
    <Container className="py-10 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <nav aria-label="Ruta de navegación" className="mb-8 text-sm text-ink-soft">
          <Link href="/bienestar" className="hover:text-sage">
            Bienestar
          </Link>
          <span className="mx-2 text-ink-soft/60">/</span>
          <Link
            href={`/bienestar?cat=${encodeURIComponent(item.categorySlug)}`}
            className="hover:text-sage"
          >
            {item.categoryName}
          </Link>
          <span className="mx-2 text-ink-soft/60">/</span>
          <span className="text-ink">{item.title}</span>
        </nav>

        <article className="space-y-8">
          <header>
            <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
              <span className="font-medium text-sage">
                {item.categoryName} · {item.kind === "video" ? "Video" : "Artículo"}
              </span>
              {publishedLabel ? <span>{publishedLabel}</span> : null}
              {duration ? (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Icon name="clock" className="h-3.5 w-3.5" />
                  {duration}
                </span>
              ) : null}
            </div>
            <h1 className="text-3xl font-medium leading-tight text-ink sm:text-4xl lg:text-[2.75rem]">
              {item.title}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-ink-soft sm:text-lg">
              {item.summary}
            </p>
          </header>

          {item.kind === "video" && item.videoFile ? (
            <VideoPlayer
              videoFile={item.videoFile}
              title={item.title}
              posterUrl={item.coverImageUrl || undefined}
              durationSec={item.videoDurationSec}
            />
          ) : item.coverImageUrl ? (
            <div className="overflow-hidden rounded-(--radius-card) border border-ink/10 bg-mist">
              <img
                src={item.coverImageUrl}
                alt={item.title}
                className="aspect-video w-full object-cover"
              />
            </div>
          ) : null}

          {item.bodyMarkdown ? (
            <div className="space-y-4 border-t border-ink/10 pt-8">
              {renderSafeMarkdown(item.bodyMarkdown)}
            </div>
          ) : null}

          <MedicalDisclaimer />

          <Card className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <h2 className="font-display text-xl font-medium text-ink">
                ¿Necesitas orientación individual?
              </h2>
              <p className="text-sm text-ink-soft">
                Agenda una sesión presencial o en línea para revisar tu caso.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button
                href={bookingHref}
                external={!profile.bookingEnabled && hasWa}
                variant="primary"
              >
                {profile.bookingEnabled
                  ? "Agendar consulta"
                  : hasWa
                    ? "WhatsApp"
                    : "Contacto"}
              </Button>
            </div>
          </Card>
        </article>
      </div>

      {related.length > 0 ? (
        <section className="mt-16 border-t border-ink/10 pt-12">
          <h2 className="text-2xl font-medium text-ink">Lecturas y videos relacionados</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((other) => (
              <Card key={other.id} className="flex flex-col p-5">
                <p className="mb-2 text-xs font-medium text-sage">
                  {other.categoryName} · {other.kind === "video" ? "Video" : "Artículo"}
                </p>
                <h3 className="font-display text-lg font-medium text-ink">
                  <Link
                    href={`/bienestar/${other.slug}`}
                    className="no-underline hover:text-sage"
                  >
                    {other.title}
                  </Link>
                </h3>
                <p className="mt-2 text-sm text-ink-soft">{other.summary}</p>
                <Link
                  href={`/bienestar/${other.slug}`}
                  className="mt-auto pt-4 text-sm font-medium text-sage hover:text-sage-dark"
                >
                  {other.kind === "video" ? "Ver video" : "Leer artículo"}
                </Link>
              </Card>
            ))}
          </div>
        </section>
      ) : null}
    </Container>
  );
}

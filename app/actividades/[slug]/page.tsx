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

function renderStructuredText(markdown: string) {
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
        <h2 key={idx} className="pt-2 font-display text-2xl font-medium text-ink">
          {lines[0].slice(3).trim()}
        </h2>
      );
    }

    if (lines.length === 1 && lines[0].startsWith("### ")) {
      return (
        <h3 key={idx} className="pt-1 font-display text-xl font-medium text-ink">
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
  const item = getPublicContentBySlug("actividad", slug);
  if (!item) return {};

  const profile = getSiteProfile();
  return {
    title: item.title,
    description: item.summary || `Actividad guiada en video en ${profile.brandName}.`,
    openGraph: {
      title: `${item.title} · ${profile.brandName}`,
      description: item.summary,
    },
  };
}

export default async function ActividadDetallePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = getPublicContentBySlug("actividad", slug);
  if (!item) notFound();

  const profile = getSiteProfile();
  const duration = formatVideoDuration(item.videoDurationSec);
  const allOthers = listPublicContent("actividad").filter((other) => other.id !== item.id);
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
          `Hola, vi la actividad "${item.title}" y me gustaría información sobre una sesión.`,
        )
      : "/contacto";

  return (
    <Container className="py-10 sm:py-16">
      <nav aria-label="Ruta de navegación" className="mb-8 text-sm text-ink-soft">
        <Link href="/actividades" className="hover:text-sage">
          Actividades
        </Link>
        <span className="mx-2 text-ink-soft/60">/</span>
        <Link
          href={`/actividades?cat=${encodeURIComponent(item.categorySlug)}`}
          className="hover:text-sage"
        >
          {item.categoryName}
        </Link>
        <span className="mx-2 text-ink-soft/60">/</span>
        <span className="text-ink">{item.title}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,0.75fr)] lg:items-start">
        <article className="space-y-8">
          <header>
            <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
              <span className="font-medium text-sage">{item.categoryName}</span>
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
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-soft sm:text-lg">
              {item.summary}
            </p>
          </header>

          {item.videoFile ? (
            <VideoPlayer
              videoFile={item.videoFile}
              title={item.title}
              posterUrl={item.coverImageUrl || undefined}
              durationSec={item.videoDurationSec}
            />
          ) : null}

          {item.bodyMarkdown ? (
            <div className="max-w-2xl space-y-4">
              {renderStructuredText(item.bodyMarkdown)}
            </div>
          ) : null}

          <MedicalDisclaimer />
        </article>

        <aside className="lg:sticky lg:top-24">
          <Card className="p-6">
            <h2 className="font-display text-xl font-medium text-ink">
              Acompañamiento personalizado
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">
              Si buscas adaptar esta práctica a tu situación o trabajar un malestar persistente, puedes agendar una sesión individual presencial o en línea.
            </p>
            <div className="mt-5 space-y-2.5">
              <Button
                href={bookingHref}
                external={!profile.bookingEnabled && hasWa}
                variant="primary"
                className="w-full"
              >
                {profile.bookingEnabled
                  ? "Agendar consulta"
                  : hasWa
                    ? "Agendar por WhatsApp"
                    : "Ir a contacto"}
                <Icon name="arrow" className="h-4 w-4" />
              </Button>
              <Button href="/servicios" variant="ghost" className="w-full">
                Ver servicios
              </Button>
            </div>
          </Card>
        </aside>
      </div>

      {related.length > 0 ? (
        <section className="mt-16 border-t border-ink/10 pt-12">
          <h2 className="text-2xl font-medium text-ink">Más actividades en video</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((other) => {
              const otherDur = formatVideoDuration(other.videoDurationSec);
              return (
                <Card key={other.id} className="flex flex-col p-5">
                  <div className="mb-2 flex items-center justify-between gap-2 text-xs text-ink-soft">
                    <span className="font-medium text-sage">{other.categoryName}</span>
                    {otherDur ? <span className="tabular-nums">{otherDur}</span> : null}
                  </div>
                  <h3 className="font-display text-lg font-medium text-ink">
                    <Link
                      href={`/actividades/${other.slug}`}
                      className="no-underline hover:text-sage"
                    >
                      {other.title}
                    </Link>
                  </h3>
                  <p className="mt-2 text-sm text-ink-soft">{other.summary}</p>
                  <Link
                    href={`/actividades/${other.slug}`}
                    className="mt-auto pt-4 text-sm font-medium text-sage hover:text-sage-dark"
                  >
                    Ver video
                  </Link>
                </Card>
              );
            })}
          </div>
        </section>
      ) : null}
    </Container>
  );
}

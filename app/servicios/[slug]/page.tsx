import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSiteProfile } from "@/lib/profile";
import { getVisibleServiceBySlug, listVisibleServices } from "@/lib/services";
import { cleanDigits, formatPriceMxn, modalityLabel, safeJsonLd, waLink } from "@/lib/utils";
import { Button, Card, Container, Icon } from "@/components/ui";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const service = getVisibleServiceBySlug(slug);
  if (!service) return {};

  const profile = getSiteProfile();
  return {
    title: service.name,
    description: service.summary || service.description || `${service.name} en ${profile.brandName}.`,
    openGraph: {
      title: `${service.name} · ${profile.brandName}`,
      description: service.summary || service.description,
    },
  };
}

export default async function ServicioDetallePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const service = getVisibleServiceBySlug(slug);
  if (!service) notFound();

  const profile = getSiteProfile();
  const others = listVisibleServices()
    .filter((s) => s.id !== service.id)
    .slice(0, 3);
  const price = formatPriceMxn(service.priceMxn);
  const hasWa = cleanDigits(profile.whatsappNumber).length > 0;
  const waHref = waLink(
    profile.whatsappNumber,
    `Hola, me gustaría agendar o recibir información sobre ${service.name} en ${profile.brandName}.`,
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.name,
    description: service.summary || service.description,
    serviceType: service.category,
    provider: {
      "@type": "Person",
      name: profile.professionalName,
    },
    ...(service.priceMxn
      ? {
          offers: {
            "@type": "Offer",
            price: service.priceMxn,
            priceCurrency: "MXN",
          },
        }
      : {}),
  };

  return (
    <Container className="py-10 sm:py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />

      <nav aria-label="Ruta de navegación" className="mb-8 text-sm text-ink-soft">
        <Link href="/servicios" className="hover:text-sage">
          Servicios
        </Link>
        <span className="mx-2 text-ink-soft/60">/</span>
        <span className="text-ink">{service.name}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)] lg:items-start">
        <div className="space-y-8">
          <div>
            {service.category ? (
              <p className="mb-2 text-sm font-medium text-sage">{service.category}</p>
            ) : null}
            <h1 className="text-4xl font-medium leading-tight text-ink sm:text-5xl">
              {service.name}
            </h1>
            {service.summary ? (
              <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-soft">
                {service.summary}
              </p>
            ) : null}
          </div>

          {service.imageUrl ? (
            <div className="overflow-hidden rounded-[1.25rem] border border-ink/10 bg-mist/50">
              <img
                src={service.imageUrl}
                alt={service.name}
                className="aspect-16/10 w-full object-cover"
              />
            </div>
          ) : null}

          {service.description ? (
            <div className="max-w-2xl space-y-4">
              <h2 className="text-2xl font-medium text-ink">En qué consiste</h2>
              <p className="whitespace-pre-line text-base leading-relaxed text-ink-soft">
                {service.description}
              </p>
            </div>
          ) : null}

          {service.benefits.length > 0 ? (
            <div className="max-w-2xl">
              <h2 className="text-2xl font-medium text-ink">Qué incluye el acompañamiento</h2>
              <ul className="mt-4 space-y-3 text-base text-ink">
                {service.benefits.map((b, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <Icon name="check" className="mt-1 h-4 w-4 text-sage" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {service.faq.length > 0 ? (
            <div className="max-w-2xl">
              <h2 className="text-2xl font-medium text-ink">Preguntas frecuentes</h2>
              <div className="mt-4 divide-y divide-ink/10 rounded-(--radius-card) border border-ink/10 bg-white">
                {service.faq.map((item, i) => (
                  <details key={i} className="faq group px-5 py-4">
                    <summary className="flex items-center justify-between gap-4 text-base font-medium text-ink">
                      <span>{item.q}</span>
                      <Icon
                        name="plus"
                        className="h-4 w-4 text-sage transition-transform duration-150 group-open:rotate-45"
                      />
                    </summary>
                    <p className="mt-3 text-sm leading-relaxed text-ink-soft">{item.a}</p>
                  </details>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <aside className="lg:sticky lg:top-24">
          <Card className="p-6">
            <h2 className="font-display text-xl font-medium text-ink">Detalles de la sesión</h2>
            <dl className="mt-4 space-y-3 border-t border-ink/10 pt-4 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-ink-soft">Duración</dt>
                <dd className="font-medium tabular-nums text-ink">{service.durationMin} min</dd>
              </div>
              {price ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-soft">Inversión</dt>
                  <dd className="font-medium tabular-nums text-ink">{price}</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4">
                <dt className="text-ink-soft">Modalidad</dt>
                <dd className="text-right font-medium text-ink">
                  {service.modalities.map(modalityLabel).join(" / ")}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-soft">Profesional</dt>
                <dd className="text-right font-medium text-ink">{profile.professionalName}</dd>
              </div>
            </dl>

            <div className="mt-6 space-y-3 border-t border-ink/10 pt-5">
              {profile.bookingEnabled ? (
                <>
                  <Button
                    href={`/agendar?servicio=${service.slug}`}
                    variant="primary"
                    className="w-full"
                  >
                    Agendar este servicio
                    <Icon name="arrow" className="h-4 w-4" />
                  </Button>
                  {hasWa ? (
                    <Button href={waHref} external variant="ghost" className="w-full">
                      <Icon name="whatsapp" className="h-4 w-4" />
                      Preguntar por WhatsApp
                    </Button>
                  ) : null}
                </>
              ) : (
                <>
                  <p className="rounded-(--radius-input) bg-sand/70 p-3 text-xs leading-relaxed text-ink-soft">
                    La agenda en línea está desactivada temporalmente. Escríbenos para coordinar tu cita.
                  </p>
                  {hasWa ? (
                    <Button href={waHref} external variant="primary" className="w-full">
                      <Icon name="whatsapp" className="h-4 w-4" />
                      Agendar por WhatsApp
                    </Button>
                  ) : (
                    <Button href="/contacto" variant="primary" className="w-full">
                      Ir a contacto
                    </Button>
                  )}
                </>
              )}
            </div>

            <p className="mt-4 text-xs text-ink-soft">
              Reprogramaciones y cancelaciones disponibles con al menos {profile.cancelCutoffHours} horas de anticipación.
            </p>
          </Card>
        </aside>
      </div>

      {others.length > 0 ? (
        <section className="mt-16 border-t border-ink/10 pt-12">
          <h2 className="text-2xl font-medium text-ink">Otros servicios</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((item) => (
              <Card key={item.id} className="flex flex-col p-5">
                <h3 className="font-display text-lg font-medium text-ink">
                  <Link href={`/servicios/${item.slug}`} className="no-underline hover:text-sage">
                    {item.name}
                  </Link>
                </h3>
                <p className="mt-2 text-sm text-ink-soft">{item.summary}</p>
                <Link
                  href={`/servicios/${item.slug}`}
                  className="mt-auto pt-4 text-sm font-medium text-sage hover:text-sage-dark"
                >
                  Ver detalles
                </Link>
              </Card>
            ))}
          </div>
        </section>
      ) : null}
    </Container>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { getSiteProfile } from "@/lib/profile";
import { listVisibleServices, type ServiceItem } from "@/lib/services";
import { cleanDigits, formatPriceMxn, modalityLabel, waLink } from "@/lib/utils";
import { Button, Card, Container, Icon } from "@/components/ui";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const profile = getSiteProfile();
  return {
    title: "Servicios",
    description: `Conoce las sesiones y servicios disponibles en ${profile.brandName}.`,
  };
}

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

export default function ServiciosPage() {
  const profile = getSiteProfile();
  const services = listVisibleServices();
  const groups = groupByCategory(services);
  const showCategoryHeadings = groups.length > 1;
  const hasWa = cleanDigits(profile.whatsappNumber).length > 0;

  return (
    <Container className="py-12 sm:py-16">
      <div className="max-w-2xl">
        <p className="mb-2 text-sm font-medium text-sage">{profile.brandName}</p>
        <h1 className="text-4xl font-medium leading-tight text-ink sm:text-5xl">Servicios</h1>
        <p className="mt-4 text-base text-ink-soft sm:text-lg">
          Cada sesión está diseñada para ofrecerte acompañamiento claro, confidencial y adaptado a tus objetivos.
        </p>
      </div>

      {services.length === 0 ? (
        <Card className="mt-10 p-6 sm:p-8">
          <h2 className="text-xl font-medium text-ink">No hay servicios publicados por ahora</h2>
          <p className="mt-2 text-sm text-ink-soft">
            Escríbenos directamente para conocer la disponibilidad y el tipo de acompañamiento adecuado para ti.
          </p>
          <div className="mt-5">
            <Button
              href={
                hasWa
                  ? waLink(profile.whatsappNumber, `Hola, quisiera información sobre los servicios en ${profile.brandName}.`)
                  : "/contacto"
              }
              external={hasWa}
              variant="primary"
            >
              {hasWa ? "Escribir por WhatsApp" : "Ir a contacto"}
            </Button>
          </div>
        </Card>
      ) : (
        <div className="mt-12 space-y-12">
          {groups.map((group) => (
            <section key={group.category}>
              {showCategoryHeadings ? (
                <h2 className="mb-6 border-b border-ink/10 pb-2 font-display text-2xl font-medium text-ink">
                  {group.category}
                </h2>
              ) : null}

              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {group.items.map((svc) => {
                  const price = formatPriceMxn(svc.priceMxn);
                  return (
                    <Card as="article" key={svc.id} className="flex h-full flex-col overflow-hidden">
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
                        <h3 className="font-display text-xl font-medium leading-snug text-ink">
                          <Link
                            href={`/servicios/${svc.slug}`}
                            className="no-underline hover:text-sage"
                          >
                            {svc.name}
                          </Link>
                        </h3>
                        {svc.summary ? (
                          <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">{svc.summary}</p>
                        ) : null}

                        <div className="mt-auto pt-5">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-4 text-xs text-ink-soft tabular-nums">
                            <span>
                              {svc.durationMin} min · {svc.modalities.map(modalityLabel).join(" / ")}
                            </span>
                            {price ? <span className="font-medium text-ink">{price}</span> : null}
                          </div>
                          <div className="mt-4 flex flex-wrap gap-2">
                            <Button href={`/servicios/${svc.slug}`} variant="ghost" className="flex-1">
                              Ver detalles
                            </Button>
                            {profile.bookingEnabled ? (
                              <Button href={`/agendar?servicio=${svc.slug}`} variant="primary" className="flex-1">
                                Agendar
                              </Button>
                            ) : hasWa ? (
                              <Button
                                href={waLink(
                                  profile.whatsappNumber,
                                  `Hola, me gustaría información sobre ${svc.name}.`,
                                )}
                                external
                                variant="primary"
                                className="flex-1"
                              >
                                <Icon name="whatsapp" className="h-4 w-4" />
                                Consultar
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </Container>
  );
}

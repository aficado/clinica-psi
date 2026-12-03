import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { serviceCategories } from "@/lib/data";
import { getProfessionals } from "@/lib/professionals";
import { getFreeResource, getService, getSiteVisualConfig } from "@/lib/content";
import { getSessionProfile } from "@/lib/admin/session";
import { canEditContent } from "@/lib/rbac";
import { categoryLabel, posterSrc } from "@/components/cards";
import { Button, Card, Chip, Icon } from "@/components/ui";
import { ShareButtons } from "@/components/ShareButtons";
import { Reveal } from "@/components/Reveal";
import { asString, waLink } from "@/lib/utils";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const dynamic = "force-dynamic";

const DAY_NAMES = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

function formatDays(days: number[]): string {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.join(",") === "1,2,3,4,5") return "Lunes a viernes";
  if (sorted.join(",") === "1,2,3,4,5,6") return "Lunes a sábado";
  return sorted.map((d) => DAY_NAMES[d] ?? "").filter(Boolean).join(", ");
}

async function canPreview(): Promise<boolean> {
  const token = (await cookies()).get("rv_admin_session")?.value ?? null;
  const profile = getSessionProfile(token);
  return profile ? canEditContent(profile.role) : false;
}

const modLabel = (m: string) =>
  m === "enlinea" ? "En línea" : m === "grabado" ? "Grabado" : "Presencial";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const s = getService(slug);
  if (!s) return { title: "Servicio no encontrado" };
  return { title: `${s.name} · Servicios`, description: s.description };
}

export default async function ServiceDetailPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;

  const s = getService(slug);
  if (!s) notFound();

  let preview = false;
  if (!s.visible) {
    if (!(asString(sp.preview) === "1" && (await canPreview()))) notFound();
    preview = true;
  }

  const visual = getSiteVisualConfig();
  const pros = getProfessionals().filter((p) => p.services.includes(s.slug));
  const rel = visual.sections.gratis && s.relatedResource ? getFreeResource(s.relatedResource) : undefined;
  const waHref = waLink(visual.whatsappNumber, `Hola, quiero más información sobre ${s.name}.`);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Service",
            name: s.name,
            description: s.description,
            serviceType: s.name,
            provider: {
              "@type": "Organization",
              name: visual.clinicName,
              address: visual.address,
            },
          }),
        }}
      />
      <Reveal>
        <section className="bg-mist/70" aria-labelledby="service-title">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <nav aria-label="Ruta de navegación" className="mb-5 text-sm text-ink-soft">
                <Link href="/" className="no-underline hover:text-sage">
                  Inicio
                </Link>
                <span aria-hidden="true"> / </span>
                <Link href="/servicios" className="no-underline hover:text-sage">
                  Servicios
                </Link>
                <span aria-hidden="true"> / </span>
                <span aria-current="page">{s.name}</span>
              </nav>
              {preview ? (
                <div
                  role="status"
                  className="mb-5 rounded-(--radius-card) border border-terracotta/40 bg-terracotta/10 p-4 text-sm text-ink"
                >
                  <strong>Vista previa.</strong> Este servicio está oculto al público.
                </div>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Chip>{categoryLabel(serviceCategories, s.category)}</Chip>
                <Chip>{s.duration} minutos</Chip>
                {s.modalities.map((m) => (
                  <Chip key={m}>{modLabel(m)}</Chip>
                ))}
                {s.price ? <Chip className="bg-white font-semibold text-sage-dark">{s.price}</Chip> : null}
              </div>
              <h1 id="service-title" className="mt-4 text-3xl leading-tight sm:text-4xl">
                {s.name}
              </h1>
              <p className="mt-4 max-w-2xl text-ink-soft">{s.description}</p>
            </div>
            {s.image ? (
              <div className="overflow-hidden rounded-[1.75rem] border border-ink/10 bg-white shadow-[0_12px_32px_rgba(31,42,39,0.1)]">
                <img
                  src={s.image}
                  alt={s.name}
                  width={640}
                  height={420}
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
            ) : null}
          </div>
        </section>
      </Reveal>

      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <article>
          {s.forWho ? (
            <Reveal delay={80}>
              <section aria-labelledby="forwho-h" className="mb-8">
                <h2 id="forwho-h" className="text-2xl">
                  ¿Para quién es?
                </h2>
                <p className="mt-3 text-ink-soft">{s.forWho}</p>
              </section>
            </Reveal>
          ) : null}

          {s.whatToExpect ? (
            <Reveal delay={80}>
              <section aria-labelledby="expect-h" className="mb-8">
                <h2 id="expect-h" className="text-2xl">
                  ¿Qué puedes esperar?
                </h2>
                <p className="mt-3 text-ink-soft">{s.whatToExpect}</p>
              </section>
            </Reveal>
          ) : null}

          <Reveal delay={80}>
            <section
              aria-labelledby="price-h"
              className="mb-8 rounded-(--radius-card) border border-ink/10 bg-white p-6"
            >
              <h2 id="price-h" className="text-xl">
                Inversión
              </h2>
              {s.price ? (
                <p className="mt-2 font-display text-2xl font-semibold text-sage-dark">{s.price}</p>
              ) : (
                <p className="mt-2 text-ink-soft">
                  Pregúntanos por WhatsApp sin compromiso y te confirmamos el costo y disponibilidad de inmediato.
                </p>
              )}
              {visual.whatsappNumber ? (
                <div className="mt-4">
                  <a
                    href={waLink(
                      visual.whatsappNumber,
                      `Hola, me gustaría consultar información sobre ${s.name}.`,
                    )}
                    target="_blank"
                    rel="noopener"
                    className="btn inline-flex min-h-11 items-center gap-2 rounded-(--radius-btn) bg-terracotta px-5 py-2.5 font-semibold text-ink no-underline hover:bg-terracotta-dark"
                  >
                    <Icon name="whatsapp" className="h-4 w-4" />
                    Consultar por WhatsApp
                  </a>
                </div>
              ) : null}
            </section>
          </Reveal>

          {s.faq.length > 0 ? (
            <Reveal delay={80}>
              <section aria-labelledby="faq-h" className="mb-8">
                <h2 id="faq-h" className="text-2xl">
                  Preguntas frecuentes
                </h2>
                <div className="mt-4 space-y-3">
                  {s.faq.map((f) => (
                    <details
                      key={f.q}
                      className="faq rounded-(--radius-card) border border-ink/10 bg-white p-5"
                    >
                      <summary className="flex items-center justify-between gap-3 font-semibold">
                        {f.q}
                        <Icon name="arrow" className="h-4 w-4 text-sage" />
                      </summary>
                      <p className="mt-3 text-ink-soft">{f.a}</p>
                    </details>
                  ))}
                </div>
              </section>
            </Reveal>
          ) : null}

          <Reveal delay={80}>
            <ShareButtons title={s.name} path={`/servicios/${s.slug}`} />
          </Reveal>
        </article>

        <Reveal delay={80}>
          <aside aria-label="Resumen para agendar" className="space-y-6">
            <Card className="p-5">
              <h2 className="text-lg">Atienden este servicio</h2>
              {pros.length > 0 ? (
                <ul className="mt-3 space-y-3">
                  {pros.map((p) => (
                    <li key={p.id} className="text-sm">
                      <span className="font-semibold text-ink">{p.name}</span>
                      <p className="mt-0.5 text-ink-soft">
                        {formatDays(p.days)} · {String(p.open).padStart(2, "0")}:00–{String(p.close).padStart(2, "0")}:00
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-ink-soft">Consulta disponibilidad directa con la clínica.</p>
              )}
              <div className="mt-5 flex flex-col gap-2">
                {visual.sections.booking ? (
                  <Button href={`/agendar?service=${s.slug}`} variant="primary" className="w-full">
                    Agendar una sesión
                  </Button>
                ) : null}
                {visual.whatsappNumber ? (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener"
                    className="btn inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-(--radius-btn) border-2 border-sage/40 px-5 py-2.5 font-semibold text-sage no-underline hover:border-sage hover:bg-sage/10"
                  >
                    <Icon name="whatsapp" className="h-4 w-4" />
                    {visual.sections.booking ? "O por WhatsApp" : "Solicitar cita por WhatsApp"}
                  </a>
                ) : null}
              </div>
            </Card>

            {rel ? (
              <Card className="overflow-hidden">
                <Link
                  href={`/gratis/${rel.slug}`}
                  className="block"
                  aria-label={`Ver recurso gratis: ${rel.title}`}
                >
                  <img
                    src={rel.poster || posterSrc(rel.category)}
                    alt=""
                    width={640}
                    height={360}
                    loading="lazy"
                    className="aspect-video w-full object-cover"
                  />
                </Link>
                <div className="p-5">
                  <p className="text-xs font-semibold text-sage">Practica en casa</p>
                  <h3 className="mt-1 text-lg">
                    <Link href={`/gratis/${rel.slug}`} className="no-underline hover:text-sage">
                      {rel.title}
                    </Link>
                  </h3>
                  <p className="mt-1 text-sm text-ink-soft">{rel.minutes} minutos · gratis</p>
                </div>
              </Card>
            ) : null}
          </aside>
        </Reveal>
      </div>
    </>
  );
}

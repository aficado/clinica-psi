import type { Metadata } from "next";
import { getSiteVisualConfig } from "@/lib/content";
import { getProfessionals } from "@/lib/professionals";
import { waLink } from "@/lib/utils";
import { Button, Card, Icon } from "@/components/ui";
import { Reveal } from "@/components/Reveal";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Nosotros",
  description: "Conoce al equipo y el enfoque profesional de nuestra clínica.",
};

const values = [
  { icon: "shield" as const, title: "Confidencialidad", text: "Tu información es privada y se maneja bajo ética profesional y ley de protección de datos." },
  { icon: "book" as const, title: "Evidencia", text: "Intervenciones respaldadas en evaluación real de cada persona." },
  { icon: "heart" as const, title: "Respeto", text: "Sin juicios ni promesas mágicas: acompañamiento honesto y expectativas claras." },
  { icon: "calendar" as const, title: "Continuidad", text: "Un mismo equipo te acompaña en evaluación, plan y seguimiento." },
];

export default function NosotrosPage() {
  const visual = getSiteVisualConfig();
  const pros = getProfessionals();
  const ctaHref = visual.sections.booking
    ? "/agendar"
    : waLink(visual.whatsappNumber, `Hola, me gustaría platicar sobre los servicios de ${visual.clinicName}.`);

  return (
    <>
      <section className="bg-mist/70" aria-labelledby="nosotros-title">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
          <Reveal>
            <h1 id="nosotros-title" className="text-3xl leading-tight sm:text-4xl">
              {visual.aboutTitle}
            </h1>
            <p className="mt-3 max-w-2xl text-lg text-ink-soft">
              {visual.tagline}
            </p>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6" aria-labelledby="equipo-title">
        <h2 id="equipo-title" className="text-2xl sm:text-3xl">Nuestro equipo</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <Reveal variant="card">
            <Card className="flex h-full flex-col gap-4 p-6">
              <img
                src={visual.aboutImageUrl || "/images/avatar.svg"}
                alt={visual.aboutName || visual.clinicName}
                width={240}
                height={240}
                className="h-48 w-48 rounded-(--radius-card) object-cover"
              />
              <div>
                <h3 className="text-2xl">{visual.aboutName}</h3>
                <p className="mt-1 text-sage-dark">{visual.aboutRole}</p>
                <p className="mt-3 text-ink-soft">{visual.aboutBio}</p>
                {visual.aboutEducation.length > 0 ? (
                  <ul className="mt-4 space-y-1.5 text-sm text-ink-soft">
                    {visual.aboutEducation.map((e) => (
                      <li key={e} className="flex items-start gap-2">
                        <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-sage" />
                        <span>{e}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              <Button href={ctaHref} variant="primary" className="mt-auto">
                {visual.sections.booking ? "Agendar una cita" : "Escribir por WhatsApp"}
              </Button>
            </Card>
          </Reveal>

          {pros.length > 1 ? (
            <Reveal variant="card" delay={80}>
              <Card className="flex h-full flex-col gap-4 p-6">
                <h3 className="text-2xl">Especialistas en agenda</h3>
                <ul className="space-y-4">
                  {pros.map((p) => (
                    <li key={p.id} className="rounded-xl bg-sand/60 p-4">
                      <p className="font-semibold text-ink">{p.name}</p>
                      <p className="text-sm text-sage-dark">{p.role}</p>
                    </li>
                  ))}
                </ul>
                <Button href="/servicios" variant="ghost" className="mt-auto">
                  Ver todos los servicios
                </Button>
              </Card>
            </Reveal>
          ) : null}
        </div>
      </section>

      <section className="bg-mist/50" aria-labelledby="valores-title">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
          <Reveal>
            <h2 id="valores-title" className="text-2xl sm:text-3xl">Cómo trabajamos</h2>
          </Reveal>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((v, i) => (
              <Reveal key={v.title} variant="card" delay={i * 60}>
                <Card className="flex h-full flex-col gap-3 p-5">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sand text-sage">
                    <Icon name={v.icon} className="h-6 w-6" />
                  </span>
                  <h3 className="text-lg">{v.title}</h3>
                  <p className="text-sm text-ink-soft">{v.text}</p>
                </Card>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

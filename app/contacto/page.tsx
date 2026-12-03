import type { Metadata } from "next";
import { getSiteSettings, getSiteVisualConfig } from "@/lib/content";
import { waLink } from "@/lib/utils";
import { ContactForm } from "@/components/ContactForm";
import { Button, Card, Icon } from "@/components/ui";
import { MapBlock } from "@/components/MapBlock";
import { Reveal } from "@/components/Reveal";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contacto",
  description: "Ubicación, horarios y formas de contactar a la clínica: WhatsApp, correo y mapa.",
};

export default function ContactoPage() {
  const visual = getSiteVisualConfig();
  const settings = getSiteSettings();

  return (
    <>
      <section className="bg-mist/70" aria-labelledby="contacto-title">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
          <Reveal>
            <h1 id="contacto-title" className="text-3xl leading-tight sm:text-4xl">
              Estamos a un mensaje de distancia
            </h1>
            <p className="mt-3 max-w-2xl text-lg text-ink-soft">
              Escríbenos, llámanos o visítanos. Con gusto te orientamos sobre el servicio ideal para ti.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-2">
          <Reveal>
            <div className="space-y-4">
              {visual.address ? (
                <Card className="flex items-start gap-3 p-5">
                  <Icon name="pin" className="mt-1 h-6 w-6 shrink-0 text-sage" />
                  <div>
                    <h2 className="text-lg">Dirección</h2>
                    <p className="text-ink-soft">
                      {visual.address}
                      {visual.city ? ` · ${visual.city}` : ""}
                    </p>
                  </div>
                </Card>
              ) : null}
              {visual.whatsappDisplay ? (
                <Card className="flex items-start gap-3 p-5">
                  <Icon name="whatsapp" className="mt-1 h-6 w-6 shrink-0 text-sage" />
                  <div>
                    <h2 className="text-lg">WhatsApp / Teléfono</h2>
                    <a
                      href={waLink(visual.whatsappNumber, `Hola, me gustaría información sobre ${visual.clinicName}.`)}
                      target="_blank"
                      rel="noopener"
                      className="no-underline hover:text-sage"
                    >
                      {visual.whatsappDisplay}
                    </a>
                  </div>
                </Card>
              ) : null}
              {visual.email ? (
                <Card className="flex items-start gap-3 p-5">
                  <Icon name="mail" className="mt-1 h-6 w-6 shrink-0 text-sage" />
                  <div>
                    <h2 className="text-lg">Correo</h2>
                    <a href={`mailto:${visual.email}`} className="no-underline hover:text-sage">
                      {visual.email}
                    </a>
                  </div>
                </Card>
              ) : null}
              {visual.hours ? (
                <Card className="flex items-start gap-3 p-5">
                  <Icon name="clock" className="mt-1 h-6 w-6 shrink-0 text-sage" />
                  <div>
                    <h2 className="text-lg">Horarios</h2>
                    <p className="text-ink-soft">{visual.hours}</p>
                  </div>
                </Card>
              ) : null}
            </div>
          </Reveal>

          <Reveal delay={80}>
            <Card className="p-6">
              <h2 className="text-2xl">Escríbenos</h2>
              <p className="mt-2 mb-6 text-ink-soft">
                Cuéntanos qué necesitas y te orientamos con el servicio adecuado.
              </p>
              <ContactForm />
            </Card>
          </Reveal>
        </div>
      </section>

      <section id="mapa" className="mx-auto w-full max-w-6xl px-4 pb-14 sm:px-6" aria-labelledby="mapa-title">
        <Reveal>
          <h2 id="mapa-title" className="text-2xl sm:text-3xl">Mapa de la clínica</h2>
        </Reveal>
        <Reveal delay={80}>
          <div className="mt-5">
            <MapBlock settings={settings} className="h-96 w-full" />
          </div>
        </Reveal>
        <Reveal delay={120}>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            {visual.sections.booking ? (
              <Button href="/agendar" variant="primary">
                Agendar una cita
              </Button>
            ) : null}
            <Button href="/servicios" variant="ghost">
              Ver servicios
            </Button>
          </div>
        </Reveal>
      </section>
    </>
  );
}

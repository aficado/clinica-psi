import type { Metadata } from "next";
import { getSiteProfile } from "@/lib/profile";
import { cleanDigits, waLink } from "@/lib/utils";
import { Card, Container, Icon } from "@/components/ui";
import { ContactForm } from "@/components/ContactForm";
import { MapBlock } from "@/components/MapBlock";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const profile = getSiteProfile();
  return {
    title: "Contacto",
    description: `Ubicación, horarios y canales de contacto de ${profile.brandName}.`,
  };
}

export default function ContactoPage() {
  const profile = getSiteProfile();
  const hasWa = cleanDigits(profile.whatsappNumber).length > 0;

  return (
    <Container className="py-12 sm:py-16">
      <div className="max-w-2xl">
        <p className="mb-2 text-sm font-medium text-sage">{profile.brandName}</p>
        <h1 className="text-4xl font-medium leading-tight text-ink sm:text-5xl">Contacto</h1>
        <p className="mt-4 text-base text-ink-soft sm:text-lg">
          Resuelve dudas sobre horarios, modalidades o tu próxima consulta por el canal que prefieras.
        </p>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start">
        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="font-display text-xl font-medium text-ink">Datos de atención</h2>
            <dl className="mt-5 space-y-5 text-sm">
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

              {profile.address ? (
                <div className="flex items-start gap-3">
                  <Icon name="pin" className="mt-0.5 h-4 w-4 text-sage" />
                  <div>
                    <dt className="font-medium text-ink">Dirección</dt>
                    <dd className="mt-0.5 text-ink-soft">
                      {profile.address}
                      {profile.city && !profile.address.toLowerCase().includes(profile.city.toLowerCase())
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
            </dl>
          </Card>

          <MapBlock
            brandName={profile.brandName}
            address={profile.address}
            city={profile.city}
            mapQuery={profile.mapQuery}
            mapEmbedUrl={profile.mapEmbedUrl}
          />
        </div>

        <ContactForm
          brandName={profile.brandName}
          whatsappNumber={profile.whatsappNumber}
          contactEmail={profile.contactEmail}
        />
      </div>
    </Container>
  );
}

import type { Metadata } from "next";
import { getSiteProfile } from "@/lib/profile";
import { cleanDigits, waLink } from "@/lib/utils";
import { Button, Card, Container, Icon } from "@/components/ui";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const profile = getSiteProfile();
  return {
    title: "Sobre mí",
    description: `Conoce la formación y el enfoque terapéutico de ${profile.professionalName} en ${profile.brandName}.`,
  };
}

export default function NosotrosPage() {
  const profile = getSiteProfile();
  const hasWa = cleanDigits(profile.whatsappNumber).length > 0;
  const primaryHref = profile.bookingEnabled
    ? "/agendar"
    : hasWa
      ? waLink(profile.whatsappNumber, `Hola, me gustaría agendar una sesión en ${profile.brandName}.`)
      : "/contacto";
  const primaryExternal = !profile.bookingEnabled && hasWa;

  return (
    <Container className="py-12 sm:py-16">
      <div className="grid items-start gap-10 md:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:gap-16">
        <div className="mx-auto w-full max-w-xs overflow-hidden rounded-[1.5rem] border border-ink/10 bg-white p-3 md:mx-0 md:max-w-none">
          <div className="aspect-square overflow-hidden rounded-[1rem] bg-mist">
            <img
              src={profile.aboutImageUrl || "/images/avatar.svg"}
              alt={profile.professionalName}
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        <div className="max-w-2xl">
          {profile.professionalRole ? (
            <p className="mb-2 text-sm font-medium text-sage">{profile.professionalRole}</p>
          ) : null}
          <h1 className="text-4xl font-medium leading-tight text-ink sm:text-5xl">
            {profile.professionalName}
          </h1>
          <p className="mt-5 whitespace-pre-line text-base leading-relaxed text-ink-soft sm:text-lg">
            {profile.aboutBio}
          </p>

          {profile.credentials.length > 0 ? (
            <Card className="mt-8 p-6">
              <h2 className="font-display text-xl font-medium text-ink">Formación y práctica</h2>
              <ul className="mt-4 space-y-3 text-sm text-ink">
                {profile.credentials.map((cred, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <Icon name="check" className="mt-0.5 h-4 w-4 text-sage" />
                    <span>{cred}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <Card className="p-5">
              <div className="flex items-center gap-2 text-sm font-medium text-ink">
                <Icon name="shield" className="h-4 w-4 text-sage" />
                Confidencialidad
              </div>
              <p className="mt-2 text-sm text-ink-soft">
                Cada sesión se desarrolla en un espacio privado y respetuoso, tanto en consultorio como por videollamada.
              </p>
            </Card>
            <Card className="p-5">
              <div className="flex items-center gap-2 text-sm font-medium text-ink">
                <Icon name="calendar" className="h-4 w-4 text-sage" />
                Flexibilidad
              </div>
              <p className="mt-2 text-sm text-ink-soft">
                Puedes reprogramar o cancelar con al menos {profile.cancelCutoffHours} horas de anticipación.
              </p>
            </Card>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button href={primaryHref} external={primaryExternal} variant="primary">
              {profile.bookingEnabled ? "Agendar cita" : hasWa ? "Escribir por WhatsApp" : "Contacto"}
              <Icon name="arrow" className="h-4 w-4" />
            </Button>
            <Button href="/servicios" variant="ghost">
              Ver servicios
            </Button>
          </div>
        </div>
      </div>
    </Container>
  );
}

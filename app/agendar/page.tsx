import type { Metadata } from "next";
import { getSiteProfile } from "@/lib/profile";
import { listVisibleServices } from "@/lib/services";
import { addDaysIso, todayIsoInTz } from "@/lib/tz";
import { cleanDigits, waLink } from "@/lib/utils";
import { Button, Card, Container, Icon } from "@/components/ui";
import { BookingFlow } from "@/components/BookingFlow";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const profile = getSiteProfile();
  return {
    title: "Agendar cita",
    description: `Reserva tu sesión presencial o en línea con ${profile.professionalName} en ${profile.brandName}.`,
  };
}

export default async function AgendarPage({
  searchParams,
}: {
  searchParams: Promise<{ servicio?: string }>;
}) {
  const { servicio } = await searchParams;
  const profile = getSiteProfile();
  const services = listVisibleServices();
  const hasWa = cleanDigits(profile.whatsappNumber).length > 0;

  const firstBookableIso = addDaysIso(todayIsoInTz(profile.timeZone), 1);
  const [initialYear, initialMonth] = firstBookableIso.split("-").map(Number);

  return (
    <Container className="py-12 sm:py-16">
      <div className="mb-10 max-w-2xl">
        <p className="mb-2 text-sm font-medium text-sage">{profile.brandName}</p>
        <h1 className="text-4xl font-medium leading-tight text-ink sm:text-5xl">Agendar cita</h1>
        <p className="mt-3 text-base text-ink-soft">
          Selecciona el tipo de sesión, un horario disponible y tus datos para recibir tu enlace de gestión.
        </p>
      </div>

      {!profile.bookingEnabled ? (
        <Card className="max-w-2xl p-6 sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-mist text-sage">
            <Icon name="calendar" className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-2xl font-medium text-ink">
            Agenda en línea temporalmente desactivada
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            Por el momento las citas se coordinan de manera directa. Escríbenos y con gusto te compartimos los horarios disponibles.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {hasWa ? (
              <Button
                href={waLink(
                  profile.whatsappNumber,
                  `Hola, me gustaría agendar una consulta en ${profile.brandName}.`,
                )}
                external
                variant="primary"
              >
                <Icon name="whatsapp" className="h-4 w-4" />
                Agendar por WhatsApp
              </Button>
            ) : null}
            {profile.contactEmail ? (
              <Button href={`mailto:${profile.contactEmail}`} variant={hasWa ? "ghost" : "primary"}>
                <Icon name="mail" className="h-4 w-4" />
                Enviar correo
              </Button>
            ) : null}
            {!hasWa && !profile.contactEmail ? (
              <Button href="/contacto" variant="primary">
                Ir a contacto
              </Button>
            ) : null}
          </div>
          {profile.hoursText ? (
            <p className="mt-5 border-t border-ink/10 pt-4 text-xs text-ink-soft">
              Horario habitual: {profile.hoursText}
            </p>
          ) : null}
        </Card>
      ) : (
        <BookingFlow
          services={services}
          initialServiceSlug={servicio}
          initialYear={initialYear}
          initialMonth={initialMonth}
          profile={{
            brandName: profile.brandName,
            professionalName: profile.professionalName,
            timeZone: profile.timeZone,
            whatsappNumber: profile.whatsappNumber,
            cancelCutoffHours: profile.cancelCutoffHours,
            bookingWindowDays: profile.bookingWindowDays,
          }}
        />
      )}
    </Container>
  );
}

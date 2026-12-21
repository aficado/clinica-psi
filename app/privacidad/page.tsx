import type { Metadata } from "next";
import { getSiteProfile } from "@/lib/profile";
import { Card, Container } from "@/components/ui";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const profile = getSiteProfile();
  return {
    title: "Aviso de privacidad",
    description: `Aviso de privacidad y tratamiento de datos personales de ${profile.brandName}.`,
  };
}

export default function PrivacidadPage() {
  const profile = getSiteProfile();
  const fullAddress = [
    profile.address,
    profile.city && !profile.address.toLowerCase().includes(profile.city.toLowerCase())
      ? profile.city
      : "",
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <Container className="py-12 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <p className="mb-2 text-sm font-medium text-sage">{profile.brandName}</p>
        <h1 className="text-4xl font-medium leading-tight text-ink sm:text-5xl">
          Aviso de privacidad
        </h1>
        <p className="mt-4 text-sm text-ink-soft">
          En cumplimiento con la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP).
        </p>

        <Card className="mt-8 space-y-8 p-6 sm:p-8">
          <section className="space-y-2.5">
            <h2 className="text-xl font-medium text-ink">1. Identidad y domicilio del responsable</h2>
            <p className="text-sm leading-relaxed text-ink-soft">
              {profile.professionalName}, titular de {profile.brandName}
              {fullAddress ? `, con domicilio en ${fullAddress}` : ""}, es responsable del tratamiento y protección de los datos personales que proporcionas a través de este sitio web.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-medium text-ink">2. Datos personales que recabamos</h2>
            <p className="text-sm leading-relaxed text-ink-soft">
              Según la relación que tengas con {profile.brandName}, recabamos únicamente los datos necesarios para brindarte el servicio correspondiente:
            </p>
            <div className="space-y-3 pl-4 border-l-2 border-mist-deep">
              <div>
                <h3 className="font-sans text-sm font-medium text-ink">Pacientes de terapia</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                  Al agendar una cita en línea podemos solicitar tu nombre completo, correo electrónico, número telefónico opcional y una nota breve sobre el motivo de consulta o contacto. El formulario público no recaba expedientes médicos ni historial clínico detallado.
                </p>
              </div>
              <div>
                <h3 className="font-sans text-sm font-medium text-ink">Futuros alumnos de cursos</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                  En los programas y cursos en línea que se habiliten, podremos recabar datos de registro e inscripción (nombre completo, correo electrónico y teléfono opcional), así como información de acceso, módulos completados y progreso académico.
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-xl font-medium text-ink">3. Finalidades del tratamiento</h2>
            <p className="text-sm leading-relaxed text-ink-soft">
              Tus datos personales se utilizan exclusivamente para las siguientes finalidades primarias:
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-soft">
              <li>En pacientes: confirmar, reprogramar o cancelar citas solicitadas, enviar recordatorios junto con el enlace privado de gestión y atender dudas sobre disponibilidad, modalidad o ubicación.</li>
              <li>En alumnos: gestionar inscripciones, habilitar el acceso a contenidos educativos, registrar el avance académico y brindar seguimiento administrativo de los cursos.</li>
            </ul>
            <p className="text-sm leading-relaxed text-ink-soft">
              No comercializamos, vendemos, cedemos ni compartimos tus datos personales con terceros para fines publicitarios o promocionales.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-xl font-medium text-ink">4. Derechos ARCO y revocación</h2>
            <p className="text-sm leading-relaxed text-ink-soft">
              Puedes ejercer tus derechos de acceso, rectificación, cancelación u oposición (ARCO), así como revocar tu consentimiento para el tratamiento de tus datos personales, enviando una solicitud
              {profile.contactEmail ? (
                <>
                  {" "}al correo{" "}
                  <a
                    href={`mailto:${profile.contactEmail}`}
                    className="font-medium text-sage hover:text-sage-dark"
                  >
                    {profile.contactEmail}
                  </a>
                </>
              ) : (
                " a través de los canales de contacto publicados en este sitio"
              )}
              . Tu solicitud deberá incluir tu nombre completo, un medio para comunicarte la respuesta y una descripción clara del derecho que deseas ejercer.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-xl font-medium text-ink">5. Conservación y seguridad</h2>
            <p className="text-sm leading-relaxed text-ink-soft">
              Conservamos tus datos únicamente durante el tiempo necesario para atender las citas solicitadas, dar seguimiento a inscripciones o cursos activos y cumplir con las obligaciones legales aplicables. Implementamos medidas administrativas y técnicas razonables para resguardar tu información contra acceso no autorizado, pérdida o alteración. Los enlaces de gestión de cita utilizan códigos aleatorios no indexables por buscadores.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-xl font-medium text-ink">6. Cambios al aviso de privacidad</h2>
            <p className="text-sm leading-relaxed text-ink-soft">
              Cualquier modificación a este aviso será publicada directamente en esta página para que puedas consultarla en todo momento.
            </p>
          </section>
        </Card>
      </div>
    </Container>
  );
}

import Link from "next/link";
import { cleanDigits, waLink } from "@/lib/utils";
import { Container, Icon } from "@/components/ui";
import type { PublicChromeProfile } from "@/components/SiteChrome";

export function Footer({
  profile,
  hideStudentLogin = false,
}: {
  profile: PublicChromeProfile;
  hideStudentLogin?: boolean;
}) {
  const year = new Date().getFullYear();
  const hasWa = cleanDigits(profile.whatsappNumber).length > 0;
  const hasSocials = Boolean(profile.instagramUrl || profile.facebookUrl);

  return (
    <footer className="relative z-10 mt-16 border-t border-ink/10 bg-mist sm:mt-20">
      <Container className="pb-20 pt-12 sm:pb-20 sm:pt-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <Link
              href="/"
              className="no-underline inline-flex items-center gap-2.5 text-ink transition-colors hover:text-sage"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-mist text-sage">
                <Icon name="leaf" className="h-4 w-4" />
              </span>
              <span className="font-display text-lg font-medium">{profile.brandName}</span>
            </Link>
            {profile.tagline ? (
              <p className="mt-3 max-w-xs text-sm text-ink-soft">{profile.tagline}</p>
            ) : null}
            {profile.professionalName ? (
              <p className="mt-2 text-xs text-ink-soft">{profile.professionalName}</p>
            ) : null}
          </div>

          <div>
            <h3 className="font-sans text-sm font-medium text-ink">Secciones</h3>
            <ul className="mt-3 space-y-2 text-sm text-ink-soft">
              <li>
                <Link href="/servicios" className="hover:text-sage">
                  Servicios
                </Link>
              </li>
              <li>
                <Link href="/actividades" className="hover:text-sage">
                  Actividades gratuitas
                </Link>
              </li>
              <li>
                <Link href="/bienestar" className="hover:text-sage">
                  Contenido preventivo
                </Link>
              </li>
              <li>
                <Link href="/nosotros" className="hover:text-sage">
                  Sobre mí
                </Link>
              </li>
              {profile.bookingEnabled ? (
                <li>
                  <Link href="/agendar" className="hover:text-sage">
                    Agendar cita
                  </Link>
                </li>
              ) : null}
              <li>
                <Link href="/contacto" className="hover:text-sage">
                  Contacto
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-sans text-sm font-medium text-ink">Contacto</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-ink-soft">
              {hasWa ? (
                <li className="flex items-start gap-2">
                  <Icon name="phone" className="mt-0.5 h-4 w-4 text-sage" />
                  <a
                    href={waLink(
                      profile.whatsappNumber,
                      `Hola, me gustaría información sobre las sesiones en ${profile.brandName}.`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-sage"
                  >
                    {profile.whatsappDisplay || `+${cleanDigits(profile.whatsappNumber)}`}
                  </a>
                </li>
              ) : null}
              {profile.contactEmail ? (
                <li className="flex items-start gap-2">
                  <Icon name="mail" className="mt-0.5 h-4 w-4 text-sage" />
                  <a href={`mailto:${profile.contactEmail}`} className="break-all hover:text-sage">
                    {profile.contactEmail}
                  </a>
                </li>
              ) : null}
              {profile.address ? (
                <li className="flex items-start gap-2">
                  <Icon name="pin" className="mt-0.5 h-4 w-4 text-sage" />
                  <span>
                    {profile.address}
                    {profile.city &&
                    !profile.address.toLowerCase().includes(profile.city.toLowerCase())
                      ? `, ${profile.city}`
                      : ""}
                  </span>
                </li>
              ) : null}
              {profile.hoursText ? (
                <li className="flex items-start gap-2">
                  <Icon name="clock" className="mt-0.5 h-4 w-4 text-sage" />
                  <span>{profile.hoursText}</span>
                </li>
              ) : null}
            </ul>
          </div>

          <div>
            <h3 className="font-sans text-sm font-medium text-ink">Legal y redes</h3>
            <ul className="mt-3 space-y-2 text-sm text-ink-soft">
              <li>
                <Link href="/privacidad" className="hover:text-sage">
                  Aviso de privacidad
                </Link>
              </li>
              {profile.instagramUrl ? (
                <li>
                  <a
                    href={profile.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-sage"
                  >
                    Instagram
                  </a>
                </li>
              ) : null}
              {profile.facebookUrl ? (
                <li>
                  <a
                    href={profile.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-sage"
                  >
                    Facebook
                  </a>
                </li>
              ) : null}
              {!hasSocials ? (
                <li className="text-xs text-ink-soft">
                  <Link href="/contacto" className="hover:text-sage">
                    Ubicación y horarios
                  </Link>
                </li>
              ) : null}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-ink/10 pt-6 text-xs text-ink-soft sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {profile.brandName}. Atención confidencial con cita previa.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <p>Este sitio no ofrece atención de urgencias médicas ni psicológicas.</p>
            {!hideStudentLogin ? (
              <Link
                href="/aula/login"
                className="no-underline text-ink-soft/80 transition-colors hover:text-sage"
              >
                Acceso alumnos
              </Link>
            ) : null}
          </div>
        </div>
      </Container>
    </footer>
  );
}

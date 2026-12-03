import Link from "next/link";
import type { SiteSettings } from "@/lib/content";
import type { PublicNavLink, SiteVisualConfig } from "@/lib/site-visual-core";
import { waLink } from "@/lib/utils";
import { Icon } from "./ui";

export function Footer({
  nav,
  social,
  visual,
}: {
  nav: PublicNavLink[];
  social: SiteSettings;
  visual: SiteVisualConfig;
}) {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-16 bg-sage text-white">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <p className="flex items-center gap-2 font-display text-2xl">
            <Icon name="leaf" className="h-6 w-6 text-mist" />
            {visual.clinicName}
          </p>
          {visual.tagline ? <p className="mt-3 text-mist/90">{visual.tagline}</p> : null}
        </div>

        <nav aria-label="Enlaces del sitio">
          <p className="mb-3 text-sm font-semibold text-mist/80">Explora</p>
          <ul className="space-y-2">
            {nav.slice(1).map((item) => (
              <li key={item.id}>
                <Link href={item.href} className="no-underline text-mist/90 hover:text-white">
                  {item.label}
                </Link>
              </li>
            ))}
            {visual.sections.booking ? (
              <li>
                <Link href="/agendar" className="no-underline text-mist/90 hover:text-white">
                  Agendar cita
                </Link>
              </li>
            ) : null}
            <li>
              <Link href="/privacidad" className="no-underline text-mist/90 hover:text-white">
                Aviso de privacidad
              </Link>
            </li>
          </ul>
        </nav>

        <div>
          <p className="mb-3 text-sm font-semibold text-mist/80">Contacto</p>
          <ul className="space-y-3">
            {visual.address ? (
              <li className="flex gap-2">
                <Icon name="pin" className="mt-0.5 shrink-0 text-mist/80" />
                <span>{visual.address}</span>
              </li>
            ) : null}
            {visual.whatsappDisplay ? (
              <li className="flex gap-2">
                <Icon name="whatsapp" className="mt-0.5 shrink-0 text-mist/80" />
                <a
                  href={waLink(visual.whatsappNumber, `Hola, escribo desde ${visual.clinicName}`)}
                  target="_blank"
                  rel="noopener"
                  className="no-underline text-mist/90 hover:text-white"
                >
                  {visual.whatsappDisplay}
                </a>
              </li>
            ) : null}
            {visual.email ? (
              <li className="flex gap-2">
                <Icon name="mail" className="mt-0.5 shrink-0 text-mist/80" />
                <a href={`mailto:${visual.email}`} className="no-underline text-mist/90 hover:text-white">
                  {visual.email}
                </a>
              </li>
            ) : null}
            {visual.hours ? (
              <li className="flex gap-2">
                <Icon name="clock" className="mt-0.5 shrink-0 text-mist/80" />
                <span>{visual.hours}</span>
              </li>
            ) : null}
            {social.instagram || social.facebook ? (
              <li className="flex gap-4 pt-1 text-sm">
                {social.instagram ? (
                  <a
                    href={social.instagram}
                    target="_blank"
                    rel="noopener"
                    className="no-underline text-mist/90 hover:text-white"
                  >
                    Instagram
                  </a>
                ) : null}
                {social.facebook ? (
                  <a
                    href={social.facebook}
                    target="_blank"
                    rel="noopener"
                    className="no-underline text-mist/90 hover:text-white"
                  >
                    Facebook
                  </a>
                ) : null}
              </li>
            ) : null}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/15">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-sm text-mist/75 sm:px-6">
          <p>
            © {year} {visual.clinicFullName}
            {visual.city ? ` · ${visual.city}` : ""}
          </p>
          <p>Generada por vegttech</p>
          <p>
            <Link href="/admin" className="underline hover:text-white">
              Panel de control
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}

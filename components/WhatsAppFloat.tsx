import { cleanDigits, waLink } from "@/lib/utils";
import { Icon } from "@/components/ui";
import type { PublicChromeProfile } from "@/components/SiteChrome";

export function WhatsAppFloat({ profile }: { profile: PublicChromeProfile }) {
  const digits = cleanDigits(profile.whatsappNumber);
  if (!digits) return null;

  const href = waLink(
    digits,
    `Hola, me gustaría recibir información sobre las consultas en ${profile.brandName}.`,
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Escribir por WhatsApp a ${profile.brandName}`}
      className="no-underline fixed bottom-5 right-5 z-30 inline-flex h-12 items-center gap-2 rounded-full border border-ink/10 bg-sage px-4 text-sm font-medium text-white shadow-[0_2px_10px_rgba(31,42,39,0.18)] transition-colors hover:bg-sage-dark sm:bottom-6 sm:right-6"
    >
      <Icon name="whatsapp" className="h-5 w-5" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}

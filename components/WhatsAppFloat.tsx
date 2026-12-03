import type { SiteVisualConfig } from "@/lib/site-visual-core";
import { waLink } from "@/lib/utils";
import { Icon } from "./ui";

export function WhatsAppFloat({ visual }: { visual: SiteVisualConfig }) {
  if (!visual.whatsappNumber) return null;
  return (
    <a
      href={waLink(visual.whatsappNumber, `Hola, me gustaría saber más sobre ${visual.clinicName}.`)}
      target="_blank"
      rel="noopener"
      aria-label="Escribir por WhatsApp"
      className="fixed bottom-4 right-4 z-30 flex min-h-14 min-w-14 items-center justify-center rounded-full bg-sage p-3.5 text-white shadow-lg transition-transform duration-200 hover:scale-105"
    >
      <Icon name="whatsapp" className="h-7 w-7" />
    </a>
  );
}

import { buildGoogleMapsEmbed, sanitizeMapEmbedUrl } from "@/lib/utils";
import { Icon } from "@/components/ui";

export function MapBlock({
  brandName,
  address,
  city,
  mapQuery,
  mapEmbedUrl,
}: {
  brandName: string;
  address: string;
  city: string;
  mapQuery: string;
  mapEmbedUrl: string;
}) {
  const safeCustom = sanitizeMapEmbedUrl(mapEmbedUrl);
  const query = (mapQuery || [address, city].filter(Boolean).join(", ")).trim();
  const src = safeCustom || (query ? buildGoogleMapsEmbed(query) : "");
  const externalMapUrl = query
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
    : "";

  if (!src) {
    return (
      <div className="flex min-h-72 flex-col items-center justify-center rounded-(--radius-card) border border-ink/10 bg-mist/60 p-6 text-center">
        <Icon name="pin" className="mb-3 h-6 w-6 text-sage" />
        <p className="text-sm font-medium text-ink">Ubicación por confirmar</p>
        <p className="mt-1 max-w-xs text-sm text-ink-soft">
          Escríbenos para compartirte la dirección exacta y referencias de llegada.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-(--radius-card) border border-ink/10 bg-white">
      <div className="aspect-4/3 w-full bg-mist/50 sm:aspect-16/10">
        <iframe
          title={`Mapa de ubicación de ${brandName}`}
          src={src}
          className="h-full w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          sandbox="allow-scripts allow-same-origin"
          allowFullScreen
        />
      </div>
      {externalMapUrl ? (
        <div className="flex items-center justify-between gap-4 border-t border-ink/10 px-4 py-3 text-sm">
          <span className="truncate text-ink-soft">{address || city || brandName}</span>
          <a
            href={externalMapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 font-medium text-sage hover:text-sage-dark"
          >
            Abrir mapa
          </a>
        </div>
      ) : null}
    </div>
  );
}

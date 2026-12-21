import { Icon } from "@/components/ui";

export function formatVideoDuration(durationSec?: number): string | null {
  if (!durationSec || !Number.isFinite(durationSec) || durationSec <= 0) return null;
  const total = Math.round(durationSec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function VideoPlayer({
  videoFile,
  title,
  posterUrl,
  durationSec,
}: {
  videoFile: string;
  title: string;
  posterUrl?: string;
  durationSec?: number;
}) {
  const durationLabel = formatVideoDuration(durationSec);
  const src = `/api/media/video/${encodeURIComponent(videoFile)}`;

  return (
    <figure className="w-full overflow-hidden rounded-(--radius-card) border border-ink/10 bg-[#121917] shadow-[0_1px_2px_rgba(31,42,39,0.06)]">
      <div className="relative aspect-video w-full overflow-hidden bg-[#121917]">
        <video
          controls
          playsInline
          preload="metadata"
          controlsList="nodownload"
          poster={posterUrl || undefined}
          aria-label={title}
          className="block h-full w-full bg-[#121917] object-contain"
        >
          <source src={src} type="video/mp4" />
          Tu navegador no admite la reproducción de video MP4.
        </video>
      </div>
      {durationLabel ? (
        <figcaption className="flex items-center justify-between gap-4 border-t border-ink/10 bg-white px-4 py-2.5 text-xs text-ink-soft">
          <span className="truncate font-medium text-ink">{title}</span>
          <span className="inline-flex shrink-0 items-center gap-1.5 tabular-nums">
            <Icon name="clock" className="h-3.5 w-3.5 text-sage" />
            <span>{durationLabel}</span>
          </span>
        </figcaption>
      ) : null}
    </figure>
  );
}

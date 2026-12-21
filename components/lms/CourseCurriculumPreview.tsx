"use client";

import { useState } from "react";
import type { CourseModuleItem } from "@/lib/lms";
import { cn, formatDurationSummary } from "@/lib/utils";

function formatLessonTime(durationSec: number): string | null {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return null;
  const total = Math.round(durationSec);
  const hours = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function CourseCurriculumPreview({
  modules,
}: {
  modules: CourseModuleItem[];
}) {
  const [openModuleIds, setOpenModuleIds] = useState<number[]>(() =>
    modules.slice(0, 2).map((m) => m.id),
  );
  const [previewLessonId, setPreviewLessonId] = useState<number | null>(null);

  function toggleModule(id: number) {
    setOpenModuleIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function togglePreview(lessonId: number) {
    setPreviewLessonId((prev) => (prev === lessonId ? null : lessonId));
  }

  if (modules.length === 0) {
    return (
      <div className="rounded-(--radius-card) border border-ink/10 bg-white p-6 text-sm text-ink-soft">
        El temario detallado se está preparando.
      </div>
    );
  }

  return (
    <div className="divide-y divide-ink/10 overflow-hidden rounded-(--radius-card) border border-ink/10 bg-white">
      {modules.map((mod, idx) => {
        const isOpen = openModuleIds.includes(mod.id);
        const modDuration = mod.lessons.reduce((sum, l) => sum + l.videoDurationSec, 0);
        const modDurationLabel = formatDurationSummary(modDuration);
        const lessonLabel = mod.lessons.length === 1 ? "1 lección" : `${mod.lessons.length} lecciones`;

        return (
          <section key={mod.id} aria-labelledby={`mod-heading-${mod.id}`}>
            <button
              type="button"
              onClick={() => toggleModule(mod.id)}
              aria-expanded={isOpen}
              aria-controls={`mod-panel-${mod.id}`}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-mist/35 sm:px-6"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs text-ink-soft tabular-nums">
                  Módulo {idx + 1} · {lessonLabel}
                  {modDurationLabel ? ` · ${modDurationLabel}` : ""}
                </p>
                <h3
                  id={`mod-heading-${mod.id}`}
                  className="mt-1 text-base font-medium leading-snug text-ink sm:text-lg"
                >
                  {mod.title}
                </h3>
                {mod.description ? (
                  <p className="mt-1 text-sm text-ink-soft">{mod.description}</p>
                ) : null}
              </div>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className={cn(
                  "h-4 w-4 shrink-0 text-ink-soft transition-transform duration-150",
                  isOpen && "rotate-180",
                )}
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>

            {isOpen ? (
              <div
                id={`mod-panel-${mod.id}`}
                className="border-t border-ink/10 bg-sand/35"
              >
                {mod.lessons.length === 0 ? (
                  <p className="px-5 py-4 text-sm text-ink-soft sm:px-6">
                    Sin lecciones publicadas en este módulo.
                  </p>
                ) : (
                  <ul className="divide-y divide-ink/10">
                    {mod.lessons.map((lesson) => {
                      const timeLabel = formatLessonTime(lesson.videoDurationSec);
                      const isPreviewOpen = previewLessonId === lesson.id;
                      const canPlayPreview = lesson.isPreview && Boolean(lesson.videoFile);

                      return (
                        <li key={lesson.id} className="px-5 py-3.5 sm:px-6">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex min-w-0 items-start gap-3">
                              <span
                                className={cn(
                                  "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md",
                                  lesson.isPreview
                                    ? "bg-mist text-sage-dark"
                                    : "bg-ink/5 text-ink-soft",
                                )}
                                aria-hidden="true"
                              >
                                {lesson.videoFile ? (
                                  <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={1.6}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="h-3.5 w-3.5"
                                  >
                                    <path d="M7 4v16l13-8z" />
                                  </svg>
                                ) : lesson.isPreview ? (
                                  <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={1.6}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="h-3.5 w-3.5"
                                  >
                                    <path d="M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM8 8h8M8 12h8M8 16h5" />
                                  </svg>
                                ) : (
                                  <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={1.6}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="h-3.5 w-3.5"
                                  >
                                    <rect x={5} y={11} width={14} height={10} rx={2} />
                                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                                  </svg>
                                )}
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-ink">{lesson.title}</p>
                                {lesson.summary ? (
                                  <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                                    {lesson.summary}
                                  </p>
                                ) : null}
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-3 pl-9 sm:pl-0">
                              {canPlayPreview ? (
                                <button
                                  type="button"
                                  onClick={() => togglePreview(lesson.id)}
                                  aria-expanded={isPreviewOpen}
                                  className={cn(
                                    "inline-flex min-h-9 items-center gap-1.5 rounded-(--radius-btn) border px-3 text-xs font-medium transition-colors",
                                    isPreviewOpen
                                      ? "border-sage bg-sage text-white"
                                      : "border-sage/35 bg-white text-sage hover:border-sage hover:bg-mist/50",
                                  )}
                                >
                                  <span>{isPreviewOpen ? "Ocultar muestra" : "Ver clase muestra"}</span>
                                </button>
                              ) : lesson.isPreview ? (
                                <span className="text-xs font-medium text-sage">Muestra</span>
                              ) : null}

                              {timeLabel ? (
                                <span className="text-xs text-ink-soft tabular-nums">
                                  {timeLabel}
                                </span>
                              ) : null}
                            </div>
                          </div>

                          {canPlayPreview && isPreviewOpen ? (
                            <div className="mt-4 overflow-hidden rounded-(--radius-btn) border border-ink/10 bg-[#121917]">
                              <div className="relative aspect-video w-full">
                                <video
                                  key={lesson.id}
                                  controls
                                  playsInline
                                  preload="metadata"
                                  controlsList="nodownload"
                                  aria-label={`Clase muestra: ${lesson.title}`}
                                  className="block h-full w-full bg-[#121917] object-contain"
                                >
                                  <source
                                    src={`/api/lms/video/${lesson.id}`}
                                    type="video/mp4"
                                  />
                                  Tu navegador no admite la reproducción de video MP4.
                                </video>
                              </div>
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

"use client";

import { Fragment, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import type { CourseDetail, CourseLessonItem } from "@/lib/lms";
import { recordLessonVisitAction, toggleLessonCompletedAction } from "@/lib/actions-lms";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Icon } from "@/components/ui";
import { cn } from "@/lib/utils";

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2] as const;

interface FlatLesson {
  lesson: CourseLessonItem;
  moduleId: number;
  moduleIndex: number;
  moduleTitle: string;
}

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

function calcPercent(completed: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((completed / total) * 100));
}

function renderInlineMarkdown(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-medium text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-mist/70 px-1.5 py-0.5 font-mono text-[0.9em] text-ink"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function SafeMarkdownBody({ markdown }: { markdown: string }) {
  const blocks = useMemo(() => {
    const lines = markdown.replace(/\r\n/g, "\n").split("\n");
    const out: Array<
      | { type: "h2"; text: string }
      | { type: "h3"; text: string }
      | { type: "ul"; items: string[] }
      | { type: "ol"; items: string[] }
      | { type: "blockquote"; text: string }
      | { type: "p"; text: string }
    > = [];

    let listType: "ul" | "ol" | null = null;
    let listItems: string[] = [];
    let paragraphLines: string[] = [];

    function flushList() {
      if (listType && listItems.length > 0) {
        out.push({ type: listType, items: listItems });
      }
      listType = null;
      listItems = [];
    }

    function flushParagraph() {
      if (paragraphLines.length > 0) {
        out.push({ type: "p", text: paragraphLines.join(" ") });
        paragraphLines = [];
      }
    }

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        flushList();
        flushParagraph();
        continue;
      }

      if (line.startsWith("### ")) {
        flushList();
        flushParagraph();
        out.push({ type: "h3", text: line.slice(4).trim() });
        continue;
      }

      if (line.startsWith("## ") || line.startsWith("# ")) {
        flushList();
        flushParagraph();
        const headingText = line.startsWith("## ") ? line.slice(3).trim() : line.slice(2).trim();
        out.push({ type: "h2", text: headingText });
        continue;
      }

      if (line.startsWith("> ")) {
        flushList();
        flushParagraph();
        out.push({ type: "blockquote", text: line.slice(2).trim() });
        continue;
      }

      if (line.startsWith("- ") || line.startsWith("* ")) {
        flushParagraph();
        if (listType !== "ul") {
          flushList();
          listType = "ul";
        }
        listItems.push(line.slice(2).trim());
        continue;
      }

      const orderedMatch = line.match(/^\d+\.\s+(.*)$/);
      if (orderedMatch) {
        flushParagraph();
        if (listType !== "ol") {
          flushList();
          listType = "ol";
        }
        listItems.push(orderedMatch[1].trim());
        continue;
      }

      flushList();
      paragraphLines.push(line);
    }

    flushList();
    flushParagraph();
    return out;
  }, [markdown]);

  if (blocks.length === 0) return null;

  return (
    <div className="max-w-3xl space-y-4 text-base leading-relaxed text-ink-soft">
      {blocks.map((block, idx) => {
        if (block.type === "h2") {
          return (
            <h2 key={idx} className="pt-3 font-display text-2xl font-medium text-ink">
              {block.text}
            </h2>
          );
        }
        if (block.type === "h3") {
          return (
            <h3 key={idx} className="pt-2 font-display text-xl font-medium text-ink">
              {block.text}
            </h3>
          );
        }
        if (block.type === "blockquote") {
          return (
            <blockquote
              key={idx}
              className="rounded-r-(--radius-input) border-l-2 border-sage bg-mist/40 px-4 py-3 text-sm leading-relaxed text-ink"
            >
              {renderInlineMarkdown(block.text)}
            </blockquote>
          );
        }
        if (block.type === "ul") {
          return (
            <ul key={idx} className="list-disc space-y-1.5 pl-5 text-ink-soft">
              {block.items.map((item, i) => (
                <li key={i}>{renderInlineMarkdown(item)}</li>
              ))}
            </ul>
          );
        }
        if (block.type === "ol") {
          return (
            <ol key={idx} className="list-decimal space-y-1.5 pl-5 text-ink-soft">
              {block.items.map((item, i) => (
                <li key={i}>{renderInlineMarkdown(item)}</li>
              ))}
            </ol>
          );
        }
        return <p key={idx}>{renderInlineMarkdown(block.text)}</p>;
      })}
    </div>
  );
}

export function CoursePlayer({
  course,
  initialCompletedIds,
  initialLessonId,
  isAdminPreview,
  brandName,
}: {
  course: CourseDetail;
  initialCompletedIds: number[];
  initialLessonId: number | null;
  isAdminPreview: boolean;
  brandName: string;
}) {
  const flatLessons = useMemo<FlatLesson[]>(() => {
    const list: FlatLesson[] = [];
    course.modules.forEach((mod, modIdx) => {
      mod.lessons.forEach((lesson) => {
        list.push({
          lesson,
          moduleId: mod.id,
          moduleIndex: modIdx + 1,
          moduleTitle: mod.title,
        });
      });
    });
    return list;
  }, [course.modules]);

  const initialId = useMemo(() => {
    if (initialLessonId && flatLessons.some((f) => f.lesson.id === initialLessonId)) {
      return initialLessonId;
    }
    return flatLessons[0]?.lesson.id ?? null;
  }, [flatLessons, initialLessonId]);

  const [activeLessonId, setActiveLessonId] = useState<number | null>(initialId);
  const [completedIds, setCompletedIds] = useState<number[]>(initialCompletedIds);
  const [focusMode, setFocusMode] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [actionError, setActionError] = useState("");
  const [isPending, startTransition] = useTransition();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mainRef = useRef<HTMLDivElement | null>(null);
  const recordedIdsRef = useRef<Set<number>>(new Set());

  const activeIndex = useMemo(
    () => flatLessons.findIndex((f) => f.lesson.id === activeLessonId),
    [flatLessons, activeLessonId],
  );
  const activeEntry = activeIndex >= 0 ? flatLessons[activeIndex] : null;
  const prevEntry = activeIndex > 0 ? flatLessons[activeIndex - 1] : null;
  const nextEntry =
    activeIndex >= 0 && activeIndex < flatLessons.length - 1 ? flatLessons[activeIndex + 1] : null;

  const [openModuleIds, setOpenModuleIds] = useState<number[]>(() => {
    if (course.modules.length <= 4) {
      return course.modules.map((m) => m.id);
    }
    const activeMod = flatLessons.find((f) => f.lesson.id === initialId)?.moduleId;
    const initialOpen = new Set<number>();
    if (course.modules[0]) initialOpen.add(course.modules[0].id);
    if (activeMod) initialOpen.add(activeMod);
    return Array.from(initialOpen);
  });

  const completedSet = useMemo(() => new Set(completedIds), [completedIds]);
  const totalLessons = flatLessons.length;
  const completedCount = completedSet.size;
  const progressPercent = calcPercent(completedCount, totalLessons);
  const isActiveCompleted = activeEntry ? completedSet.has(activeEntry.lesson.id) : false;

  // Aplicar velocidad de reproducción al cambiar de lección o velocidad
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, activeLessonId]);

  // Asegurar que el módulo de la lección activa esté desplegado
  useEffect(() => {
    if (!activeEntry) return;
    setOpenModuleIds((prev) =>
      prev.includes(activeEntry.moduleId) ? prev : [...prev, activeEntry.moduleId],
    );
  }, [activeEntry]);

  // Registrar visita de lección en segundo plano para reanudación
  useEffect(() => {
    if (isAdminPreview || !activeEntry) return;
    if (recordedIdsRef.current.has(activeEntry.lesson.id)) return;
    recordedIdsRef.current.add(activeEntry.lesson.id);
    recordLessonVisitAction(course.id, activeEntry.lesson.id).catch(() => {
      /* Silenciar error de analítica no crítica */
    });
  }, [activeEntry, course.id, isAdminPreview]);

  // Cerrar drawer móvil con Escape
  useEffect(() => {
    if (!mobileDrawerOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileDrawerOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileDrawerOpen]);

  // Bloquear scroll del body cuando el drawer móvil está abierto
  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileDrawerOpen]);

  function toggleModule(moduleId: number) {
    setOpenModuleIds((prev) =>
      prev.includes(moduleId) ? prev.filter((id) => id !== moduleId) : [...prev, moduleId],
    );
  }

  function selectLesson(entry: FlatLesson) {
    setActionError("");
    setActiveLessonId(entry.lesson.id);
    setMobileDrawerOpen(false);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("leccion", entry.lesson.slug);
      window.history.replaceState(null, "", url.pathname + url.search);
    } catch {
      /* ignore */
    }
    if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function handleToggleCompleted(nextCompleted: boolean, advanceNext: boolean) {
    if (!activeEntry) return;
    setActionError("");

    const lessonId = activeEntry.lesson.id;
    const prevIds = completedIds;
    const optimisticIds = nextCompleted
      ? Array.from(new Set([...completedIds, lessonId]))
      : completedIds.filter((id) => id !== lessonId);

    setCompletedIds(optimisticIds);

    startTransition(async () => {
      try {
        const res = await toggleLessonCompletedAction(lessonId, nextCompleted);
        if (!res.ok) {
          setCompletedIds(prevIds);
          setActionError(res.error);
          return;
        }
        if (advanceNext && nextEntry) {
          selectLesson(nextEntry);
        }
      } catch {
        setCompletedIds(prevIds);
        setActionError("No se pudo actualizar tu progreso. Intenta de nuevo.");
      }
    });
  }

  function renderSyllabusContent() {
    return (
      <div className="flex h-full flex-col bg-sand">
        <div className="border-b border-ink/10 p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-ink-soft">{brandName}</p>
              <h2 className="mt-0.5 line-clamp-2 font-display text-base font-medium leading-snug text-ink">
                {course.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Cerrar temario"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-(--radius-btn) border border-ink/15 bg-white text-ink hover:border-sage hover:text-sage lg:hidden"
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-ink-soft tabular-nums">
              <span>
                {completedCount} de {totalLessons}{" "}
                {totalLessons === 1 ? "lección" : "lecciones"}
              </span>
              <span className="font-medium text-ink">{progressPercent}%</span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progreso del curso"
              className="h-2 w-full overflow-hidden rounded-full bg-mist"
            >
              <div
                className="h-full rounded-full bg-sage"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        <nav aria-label="Temario del curso" className="flex-1 overflow-y-auto p-2">
          {course.modules.map((mod, modIdx) => {
            const isOpen = openModuleIds.includes(mod.id);
            const modCompleted = mod.lessons.filter((l) => completedSet.has(l.id)).length;
            return (
              <div key={mod.id} className="mb-1">
                <button
                  type="button"
                  onClick={() => toggleModule(mod.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-start justify-between gap-2 rounded-(--radius-btn) px-3 py-2.5 text-left transition-colors hover:bg-mist/50"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-ink-soft tabular-nums">
                      Módulo {modIdx + 1} · {modCompleted}/{mod.lessons.length}
                    </p>
                    <p className="mt-0.5 text-sm font-medium leading-snug text-ink">
                      {mod.title}
                    </p>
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
                      "mt-1 h-4 w-4 shrink-0 text-ink-soft transition-transform duration-150",
                      isOpen && "rotate-180",
                    )}
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>

                {isOpen ? (
                  <ul className="mt-0.5 space-y-0.5 pl-1">
                    {mod.lessons.map((lesson) => {
                      const isActive = lesson.id === activeLessonId;
                      const isDone = completedSet.has(lesson.id);
                      const timeLabel = formatLessonTime(lesson.videoDurationSec);
                      const entry: FlatLesson = {
                        lesson,
                        moduleId: mod.id,
                        moduleIndex: modIdx + 1,
                        moduleTitle: mod.title,
                      };

                      return (
                        <li key={lesson.id}>
                          <button
                            type="button"
                            onClick={() => selectLesson(entry)}
                            aria-current={isActive ? "true" : undefined}
                            className={cn(
                              "flex w-full items-start gap-2.5 rounded-(--radius-btn) px-2.5 py-2 text-left transition-colors",
                              isActive
                                ? "bg-mist text-ink"
                                : "text-ink-soft hover:bg-mist/40 hover:text-ink",
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className={cn(
                                "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                                isDone
                                  ? "border-sage bg-sage text-white"
                                  : isActive
                                    ? "border-sage bg-white text-sage"
                                    : "border-ink/20 bg-white text-transparent",
                              )}
                            >
                              {isDone ? (
                                <Icon name="check" className="h-3 w-3" />
                              ) : isActive ? (
                                <span className="h-1.5 w-1.5 rounded-full bg-sage" />
                              ) : null}
                            </span>

                            <span className="min-w-0 flex-1">
                              <span
                                className={cn(
                                  "block text-sm leading-snug",
                                  isActive ? "font-medium text-ink" : "font-normal",
                                )}
                              >
                                {lesson.title}
                              </span>
                              {timeLabel ? (
                                <span className="mt-0.5 block text-xs text-ink-soft tabular-nums">
                                  {timeLabel}
                                </span>
                              ) : null}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </nav>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-sand text-ink lg:h-screen lg:overflow-hidden">
      {/* Barra superior del reproductor */}
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-ink/10 bg-sand/95 px-3 backdrop-blur-sm sm:px-5">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Link
            href="/aula"
            aria-label="Mis cursos"
            className="no-underline inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-(--radius-btn) border border-ink/15 bg-white px-2.5 text-sm font-medium text-ink transition-colors hover:border-sage hover:text-sage sm:px-3"
          >
            <Icon name="chevronLeft" className="h-4 w-4" />
            <span className="hidden sm:inline">Mis cursos</span>
          </Link>

          <div className="min-w-0">
            <p className="truncate font-display text-sm font-medium text-ink sm:text-base">
              {course.title}
            </p>
            {isAdminPreview ? (
              <p className="text-xs text-sage">Vista previa de administrador</p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-(--radius-btn) border border-ink/15 bg-white px-3 text-sm font-medium text-ink transition-colors hover:border-sage hover:text-sage tabular-nums lg:hidden"
          >
            <span>
              Temario ({completedCount}/{totalLessons})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFocusMode((v) => !v)}
            aria-pressed={focusMode}
            className={cn(
              "hidden min-h-10 items-center gap-1.5 rounded-(--radius-btn) border px-3 text-sm font-medium transition-colors lg:inline-flex",
              focusMode
                ? "border-sage bg-mist text-sage-dark"
                : "border-ink/15 bg-white text-ink hover:border-sage hover:text-sage",
            )}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="h-4 w-4 shrink-0"
            >
              <rect x={3} y={4} width={18} height={16} rx={2} />
              <path d="M9 4v16" />
            </svg>
            <span>{focusMode ? "Mostrar temario" : "Modo enfoque"}</span>
          </button>

          <ThemeToggle />
        </div>
      </header>

      <div className="flex min-h-0 flex-1 overflow-x-clip">
        {/* Sidebar persistente en desktop */}
        {!focusMode ? (
          <aside className="hidden w-80 shrink-0 border-r border-ink/10 lg:block">
            {renderSyllabusContent()}
          </aside>
        ) : null}

        {/* Drawer móvil */}
        {mobileDrawerOpen ? (
          <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Temario del curso">
            <button
              type="button"
              aria-label="Cerrar temario"
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 bg-ink/40"
            />
            <div className="relative z-10 flex h-full w-80 max-w-[88vw] flex-col border-r border-ink/10 bg-sand shadow-xl">
              {renderSyllabusContent()}
            </div>
          </div>
        ) : null}

        {/* Escenario principal */}
        <div
          ref={mainRef}
          className="flex min-w-0 flex-1 flex-col lg:overflow-y-auto"
        >
          {!activeEntry ? (
            <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
              <h1 className="text-2xl font-medium text-ink">
                Este curso aún no tiene lecciones disponibles
              </h1>
              <p className="mt-2 text-sm text-ink-soft">
                Cuando se publiquen las primeras clases aparecerán en tu temario.
              </p>
              <Link
                href="/aula"
                className="no-underline mt-6 inline-flex min-h-11 items-center rounded-(--radius-btn) bg-sage px-5 text-sm font-medium text-white hover:bg-sage-dark"
              >
                Volver a mis cursos
              </Link>
            </div>
          ) : (
            <>
              <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-4">
                <div className="mb-4">
                  <p className="text-xs font-medium text-sage">
                    Módulo {activeEntry.moduleIndex} · {activeEntry.moduleTitle}
                  </p>
                  <h1 className="mt-1 font-display text-2xl font-medium leading-tight text-ink sm:text-3xl">
                    {activeEntry.lesson.title}
                  </h1>
                  {activeEntry.lesson.summary ? (
                    <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-soft sm:text-base">
                      {activeEntry.lesson.summary}
                    </p>
                  ) : null}
                </div>

                {activeEntry.lesson.videoFile ? (
                  <section aria-label="Video de la lección" className="mb-6">
                    <div className="overflow-hidden rounded-(--radius-card) border border-ink/10 bg-[#121917] shadow-[0_1px_2px_rgba(31,42,39,0.06)] lg:mx-auto lg:max-w-[92vh]">
                      <div className="relative aspect-video w-full overflow-hidden bg-[#121917] lg:max-h-[52vh]">
                        <video
                          ref={videoRef}
                          key={activeEntry.lesson.id}
                          controls
                          playsInline
                          preload="metadata"
                          poster={course.coverImageUrl || undefined}
                          controlsList="nodownload"
                          onLoadedMetadata={(e) => {
                            e.currentTarget.playbackRate = playbackRate;
                          }}
                          aria-label={activeEntry.lesson.title}
                          className="block h-full w-full bg-[#121917] object-contain"
                        >
                          <source
                            src={`/api/lms/video/${activeEntry.lesson.id}`}
                            type="video/mp4"
                          />
                          Tu navegador no admite la reproducción de video MP4.
                        </video>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 bg-white px-4 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="mr-1 text-xs text-ink-soft">Velocidad</span>
                          {SPEED_OPTIONS.map((rate) => {
                            const selected = playbackRate === rate;
                            return (
                              <button
                                key={rate}
                                type="button"
                                onClick={() => setPlaybackRate(rate)}
                                aria-pressed={selected}
                                className={cn(
                                  "min-h-8 rounded-md px-2 text-xs font-medium tabular-nums transition-colors",
                                  selected
                                    ? "bg-mist text-sage-dark"
                                    : "text-ink-soft hover:bg-mist/50 hover:text-ink",
                                )}
                              >
                                {rate}x
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-3 text-xs text-ink-soft">
                          {formatLessonTime(activeEntry.lesson.videoDurationSec) ? (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Icon name="clock" className="h-3.5 w-3.5 text-sage" />
                              <span>{formatLessonTime(activeEntry.lesson.videoDurationSec)}</span>
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </section>
                ) : (
                  <div className="mb-6 rounded-(--radius-card) border border-ink/10 bg-white px-5 py-4 text-sm text-ink-soft">
                    Lección en formato de lectura. Revisa las notas y pasos a continuación.
                  </div>
                )}

                {activeEntry.lesson.bodyMarkdown ? (
                  <section
                    aria-label="Notas de la lección"
                    className="rounded-(--radius-card) border border-ink/10 bg-white p-6 sm:p-8"
                  >
                    <SafeMarkdownBody markdown={activeEntry.lesson.bodyMarkdown} />
                  </section>
                ) : null}
              </main>

              {/* Barra inferior de acción y progreso */}
              <footer className="sticky bottom-0 z-20 border-t border-ink/10 bg-white/95 backdrop-blur-sm">
                <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
                  {actionError ? (
                    <p role="alert" className="text-xs text-terracotta-dark sm:hidden">
                      {actionError}
                    </p>
                  ) : null}

                  <div className="flex items-center gap-2">
                    {prevEntry ? (
                      <button
                        type="button"
                        onClick={() => selectLesson(prevEntry)}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-(--radius-btn) border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-sage hover:text-sage"
                      >
                        <Icon name="chevronLeft" className="h-4 w-4" />
                        <span>Anterior</span>
                      </button>
                    ) : (
                      <span className="hidden text-xs text-ink-soft sm:inline tabular-nums">
                        Lección {activeIndex + 1} de {totalLessons}
                      </span>
                    )}

                    {actionError ? (
                      <p role="alert" className="hidden text-xs text-terracotta-dark sm:inline">
                        {actionError}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isActiveCompleted ? (
                      <>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleToggleCompleted(false, false)}
                          className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-(--radius-btn) border border-sage/40 bg-mist/70 px-4 text-sm font-medium text-sage-dark transition-colors hover:border-sage disabled:opacity-60 sm:flex-initial"
                        >
                          <Icon name="check" className="h-4 w-4" />
                          <span>Completada</span>
                        </button>
                        {nextEntry ? (
                          <button
                            type="button"
                            onClick={() => selectLesson(nextEntry)}
                            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-(--radius-btn) bg-sage px-5 text-sm font-medium text-white transition-colors hover:bg-sage-dark sm:flex-initial"
                          >
                            <span>Siguiente</span>
                            <Icon name="chevronRight" className="h-4 w-4" />
                          </button>
                        ) : null}
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleToggleCompleted(true, Boolean(nextEntry))}
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-(--radius-btn) bg-sage px-5 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60 sm:w-auto"
                      >
                        <span>
                          {isPending
                            ? "Guardando..."
                            : nextEntry
                              ? "Marcar completada y continuar"
                              : "Marcar lección completada"}
                        </span>
                        {nextEntry && !isPending ? (
                          <Icon name="arrow" className="h-4 w-4" />
                        ) : null}
                      </button>
                    )}
                  </div>
                </div>
              </footer>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

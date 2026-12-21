"use client";

import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import Link from "next/link";
import type {
  CourseDetail,
  CourseExamItem,
  CourseLessonItem,
  CourseProgressSummary,
  ExamAttemptRecord,
  LessonResourceItem,
} from "@/lib/lms";
import { recordLessonVisitAction, toggleLessonCompletedAction } from "@/lib/actions-lms";
import { MedicalDisclaimer } from "@/components/MedicalDisclaimer";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ExamRunner, formatSegmentLabel } from "@/components/lms/ExamRunner";
import { Icon } from "@/components/ui";
import { cn } from "@/lib/utils";

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2] as const;

type StageItem =
  | {
      kind: "lesson";
      key: string;
      lesson: CourseLessonItem;
      moduleId: number;
      moduleIndex: number;
      moduleTitle: string;
    }
  | {
      kind: "exam";
      key: string;
      exam: CourseExamItem;
      moduleId: number;
      moduleIndex: number;
      moduleTitle: string;
    };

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

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 10 ? 0 : 1)} MB`;
}

function getShortHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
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
            <h2 key={idx} className="pt-2 font-display text-2xl font-medium text-ink">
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
              className="rounded-r-lg border-l-2 border-sage bg-mist/50 px-4 py-3 text-sm leading-relaxed text-ink"
            >
              {renderInlineMarkdown(block.text)}
            </blockquote>
          );
        }
        if (block.type === "ul") {
          return (
            <ul key={idx} className="list-disc space-y-2 pl-5 text-ink-soft">
              {block.items.map((item, i) => (
                <li key={i}>{renderInlineMarkdown(item)}</li>
              ))}
            </ul>
          );
        }
        if (block.type === "ol") {
          return (
            <ol key={idx} className="list-decimal space-y-2 pl-5 text-ink-soft">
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

function PdfIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M8 13h8M8 17h6" />
    </svg>
  );
}

function ExamIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("h-4 w-4 shrink-0", className)}
    >
      <rect x={4} y={3} width={16} height={18} rx={2} />
      <path d="M8 8h8M8 12h8M8 16h4" />
    </svg>
  );
}

function ExternalLinkIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("h-4 w-4 shrink-0", className)}
    >
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3" />
    </svg>
  );
}

function PaperclipIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("h-3.5 w-3.5 shrink-0", className)}
    >
      <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
    </svg>
  );
}

function LessonResourcesSection({ resources }: { resources: LessonResourceItem[] }) {
  const pdfs = resources.filter((r) => r.kind === "pdf");
  const images = resources.filter((r) => r.kind === "imagen");
  const links = resources.filter((r) => r.kind === "enlace");

  return (
    <section
      aria-label="Materiales y archivos de la lección"
      className="space-y-6 rounded-(--radius-card) border border-ink/10 bg-white p-6 sm:p-8"
    >
      <div className="border-b border-ink/10 pb-4">
        <h2 className="font-display text-xl font-medium text-ink">
          Materiales y archivos
        </h2>
        <p className="mt-1 text-sm text-ink-soft tabular-nums">
          {resources.length === 1
            ? "1 recurso adjunto en esta lección"
            : `${resources.length} recursos adjuntos en esta lección`}
        </p>
      </div>

      {pdfs.length > 0 ? (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-ink">Documentos PDF</h3>
          <div className="space-y-3">
            {pdfs.map((r) => {
              const sizeLabel = formatBytes(r.sizeBytes);
              return (
                <div
                  key={r.id}
                  className="flex flex-col gap-4 rounded-lg border border-ink/10 bg-sand/40 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-mist text-sage">
                      <PdfIcon />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">{r.title}</p>
                      <p className="text-xs text-ink-soft tabular-nums">
                        {sizeLabel ? `PDF · ${sizeLabel}` : "PDF"}
                      </p>
                    </div>
                  </div>
                  <a
                    href={`/api/lms/resource/${r.id}?download=1`}
                    download
                    className="no-underline inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-(--radius-btn) border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-sage hover:text-sage"
                  >
                    <Icon name="download" className="h-4 w-4 text-ink-soft" />
                    <span>Descargar PDF</span>
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {images.length > 0 ? (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-ink">Imágenes de apoyo</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {images.map((r) => {
              const sizeLabel = formatBytes(r.sizeBytes);
              return (
                <figure
                  key={r.id}
                  className="flex flex-col overflow-hidden rounded-lg border border-ink/10 bg-sand/40"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden border-b border-ink/10 bg-mist/40">
                    <img
                      src={`/api/lms/resource/${r.id}?inline=1`}
                      alt={r.title}
                      loading="lazy"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <figcaption className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">{r.title}</p>
                      {sizeLabel ? (
                        <p className="text-xs text-ink-soft tabular-nums">{sizeLabel}</p>
                      ) : null}
                    </div>
                    <a
                      href={`/api/lms/resource/${r.id}?download=1`}
                      download
                      className="no-underline inline-flex h-10 shrink-0 items-center gap-2 rounded-(--radius-btn) border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:border-sage hover:text-sage"
                    >
                      <Icon name="download" className="h-4 w-4 text-ink-soft" />
                      <span>Descargar imagen</span>
                    </a>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </div>
      ) : null}

      {links.length > 0 ? (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-ink">Enlaces</h3>
          <div className="space-y-3">
            {links.map((r) => (
              <div
                key={r.id}
                className="flex flex-col gap-4 rounded-lg border border-ink/10 bg-sand/40 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-mist text-sage">
                    <ExternalLinkIcon />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{r.title}</p>
                    <p className="truncate text-xs text-ink-soft">{getShortHost(r.url)}</p>
                  </div>
                </div>
                <a
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="no-underline inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-(--radius-btn) border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-sage hover:text-sage"
                >
                  <span>Abrir enlace</span>
                  <ExternalLinkIcon className="h-4 w-4 text-ink-soft" />
                </a>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

export function CoursePlayer({
  course,
  completedLessonIds,
  initialAttempts,
  initialProgress,
  initialLessonSlug,
  initialExamId,
  brandName,
  isAdmin,
}: {
  course: CourseDetail;
  completedLessonIds: number[];
  initialAttempts: ExamAttemptRecord[];
  initialProgress: CourseProgressSummary;
  initialLessonSlug: string | null;
  initialExamId: number | null;
  brandName: string;
  isAdmin: boolean;
}) {
  const flatItems = useMemo<StageItem[]>(() => {
    const list: StageItem[] = [];
    course.modules.forEach((mod, modIdx) => {
      mod.lessons.forEach((lesson) => {
        list.push({
          kind: "lesson",
          key: `lesson-${lesson.id}`,
          lesson,
          moduleId: mod.id,
          moduleIndex: modIdx + 1,
          moduleTitle: mod.title,
        });
      });
      mod.exams.forEach((exam) => {
        list.push({
          kind: "exam",
          key: `exam-${exam.id}`,
          exam,
          moduleId: mod.id,
          moduleIndex: modIdx + 1,
          moduleTitle: mod.title,
        });
      });
    });
    return list;
  }, [course.modules]);

  const initialKey = useMemo(() => {
    if (initialExamId) {
      const foundExam = flatItems.find((i) => i.kind === "exam" && i.exam.id === initialExamId);
      if (foundExam) return foundExam.key;
    }
    if (initialLessonSlug) {
      const foundLesson = flatItems.find(
        (i) => i.kind === "lesson" && i.lesson.slug === initialLessonSlug,
      );
      if (foundLesson) return foundLesson.key;
    }
    return flatItems[0]?.key ?? null;
  }, [flatItems, initialExamId, initialLessonSlug]);

  const [activeKey, setActiveKey] = useState<string | null>(initialKey);
  const [completedIds, setCompletedIds] = useState<number[]>(completedLessonIds);
  const [attempts, setAttempts] = useState<ExamAttemptRecord[]>(initialAttempts);
  const [progress, setProgress] = useState<CourseProgressSummary>(initialProgress);
  const [focusMode, setFocusMode] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [actionError, setActionError] = useState("");
  const [isPending, startTransition] = useTransition();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mainRef = useRef<HTMLDivElement | null>(null);
  const recordedIdsRef = useRef<Set<number>>(new Set());

  const activeIndex = useMemo(
    () => flatItems.findIndex((i) => i.key === activeKey),
    [flatItems, activeKey],
  );
  const activeItem = activeIndex >= 0 ? flatItems[activeIndex] : null;
  const prevItem = activeIndex > 0 ? flatItems[activeIndex - 1] : null;
  const nextItem =
    activeIndex >= 0 && activeIndex < flatItems.length - 1 ? flatItems[activeIndex + 1] : null;

  const [openModuleIds, setOpenModuleIds] = useState<number[]>(() => {
    if (course.modules.length <= 5) {
      return course.modules.map((m) => m.id);
    }
    const activeMod = flatItems.find((i) => i.key === initialKey)?.moduleId;
    const initialOpen = new Set<number>();
    if (course.modules[0]) initialOpen.add(course.modules[0].id);
    if (activeMod) initialOpen.add(activeMod);
    return Array.from(initialOpen);
  });

  const completedSet = useMemo(() => new Set(completedIds), [completedIds]);

  const attemptsByExam = useMemo(() => {
    const map = new Map<number, ExamAttemptRecord[]>();
    for (const attempt of attempts) {
      const list = map.get(attempt.examId) ?? [];
      list.push(attempt);
      map.set(attempt.examId, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => b.submittedAt - a.submittedAt || b.id - a.id);
    }
    return map;
  }, [attempts]);

  const segmentProgressById = useMemo(() => {
    const map = new Map(progress.segments.map((seg) => [seg.moduleId, seg]));
    return map;
  }, [progress.segments]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, activeKey]);

  useEffect(() => {
    if (!activeItem) return;
    setOpenModuleIds((prev) =>
      prev.includes(activeItem.moduleId) ? prev : [...prev, activeItem.moduleId],
    );
  }, [activeItem]);

  useEffect(() => {
    if (isAdmin || !activeItem || activeItem.kind !== "lesson") return;
    if (recordedIdsRef.current.has(activeItem.lesson.id)) return;
    recordedIdsRef.current.add(activeItem.lesson.id);
    recordLessonVisitAction(course.id, activeItem.lesson.id).catch(() => {
      /* ignore non-critical visit tracking */
    });
  }, [activeItem, course.id, isAdmin]);

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileDrawerOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileDrawerOpen]);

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

  function selectStageItem(item: StageItem) {
    setActionError("");
    setActiveKey(item.key);
    setMobileDrawerOpen(false);
    try {
      const url = new URL(window.location.href);
      if (item.kind === "lesson") {
        url.searchParams.set("leccion", item.lesson.slug);
        url.searchParams.delete("examen");
      } else {
        url.searchParams.set("examen", String(item.exam.id));
        url.searchParams.delete("leccion");
      }
      window.history.replaceState(null, "", url.pathname + url.search);
    } catch {
      /* ignore */
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleToggleCompleted(lessonId: number, nextCompleted: boolean) {
    setActionError("");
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
        setProgress(res.progress);
      } catch {
        setCompletedIds(prevIds);
        setActionError("No se pudo actualizar tu progreso. Intenta de nuevo.");
      }
    });
  }

  function handleAttemptSubmitted(attempt: ExamAttemptRecord, nextProgress: CourseProgressSummary) {
    setAttempts((prev) => [attempt, ...prev]);
    setProgress(nextProgress);
  }

  function getExamStatusLabel(examId: number): {
    label: string;
    tone: "approved" | "review" | "retry" | "pending";
  } {
    const list = attemptsByExam.get(examId) ?? [];
    if (list.some((a) => a.status === "aprobado")) {
      return { label: "Aprobado", tone: "approved" };
    }
    const latest = list[0];
    if (!latest) return { label: "Pendiente", tone: "pending" };
    if (latest.status === "pendiente_revision") return { label: "En revisión", tone: "review" };
    return { label: "Reintentar", tone: "retry" };
  }

  function renderSyllabusContent(variant: "desktop" | "mobile") {
    const isMobile = variant === "mobile";
    return (
      <div className={cn("flex flex-col bg-sand", isMobile && "h-full")}>
        <div className="border-b border-ink/10 p-4">
          {isMobile ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <Link
                  href="/aula"
                  aria-label="Mis cursos"
                  className="no-underline inline-flex items-center gap-1.5 text-xs font-medium text-ink-soft transition-colors hover:text-sage"
                >
                  <Icon name="chevronLeft" className="h-3.5 w-3.5" />
                  <span>Mis cursos</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Cerrar temario"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-ink/15 bg-white text-ink hover:border-sage hover:text-sage"
                >
                  <Icon name="close" className="h-4 w-4" />
                </button>
              </div>

              <h2 className="mt-2 line-clamp-2 font-display text-base font-medium leading-snug text-ink">
                {course.title}
              </h2>
            </>
          ) : null}

          <div className={cn(isMobile && "mt-4")}>
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-ink-soft">Progreso del curso</span>
              <span className="font-display text-xl font-medium tabular-nums text-ink">
                {progress.progressPercent}%
              </span>
            </div>
            <p className="mb-2.5 text-xs text-ink-soft tabular-nums">
              {progress.totalConsolidatedLessons} de {progress.totalCountableLessons} lecciones consolidadas
            </p>
            <div
              role="progressbar"
              aria-valuenow={progress.progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progreso consolidado del curso"
              className="h-2 w-full overflow-hidden rounded-full bg-mist"
            >
              <div
                className="h-full rounded-full bg-sage"
                style={{ width: `${progress.progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        <nav
          aria-label="Segmentos del curso"
          className={cn("p-4", isMobile && "flex-1 overflow-y-auto")}
        >
          <div className="relative">
            {course.modules.map((mod, modIdx) => {
              const isOpen = openModuleIds.includes(mod.id);
              const isLast = modIdx === course.modules.length - 1;
              const seg = segmentProgressById.get(mod.id);
              const countableCount = seg?.countableLessons ?? mod.lessons.filter((l) => l.countsForProgress).length;
              const completedCountable = seg?.completedCountableLessons ?? 0;
              const hasExams = seg?.hasExams ?? mod.exams.length > 0;
              const examsApproved = seg?.examsApproved ?? true;
              const pendingReviewExams = seg?.pendingReviewExams ?? 0;
              const isConsolidated = hasExams
                ? examsApproved
                : countableCount > 0 && completedCountable === countableCount;
              const isInReview = hasExams && !examsApproved && pendingReviewExams > 0;
              const isInProgress = !isConsolidated && !isInReview && completedCountable > 0;

              let statusText = "";
              let statusClass = "text-ink-soft";
              if (hasExams && examsApproved) {
                statusText =
                  seg && seg.consolidatedPercent > 0
                    ? `Consolidado · +${seg.consolidatedPercent}%`
                    : "Consolidado";
                statusClass = "text-sage-dark";
              } else if (isInReview) {
                statusText = "En revisión";
                statusClass = "text-terracotta-dark";
              } else if (hasExams) {
                statusText = "Examen pendiente";
                statusClass = "text-ink-soft";
              } else if (countableCount > 0 && completedCountable === countableCount) {
                statusText = "Completado";
                statusClass = "text-sage-dark";
              }

              return (
                <div key={mod.id} className={cn("relative pl-6", !isLast && "pb-4")}>
                  {/* Riel vertical de segmentos */}
                  {!isLast ? (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute left-[7px] top-4 bottom-0 w-px",
                        isConsolidated ? "bg-sage/45" : "bg-ink/10",
                      )}
                    />
                  ) : null}

                  {/* Punto de estado del segmento */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute left-0 top-2.5 flex h-4 w-4 items-center justify-center rounded-full border",
                      isConsolidated
                        ? "border-sage bg-sage"
                        : isInReview
                          ? "border-terracotta bg-terracotta"
                          : isInProgress
                            ? "border-sage bg-sand"
                            : "border-ink/20 bg-sand",
                    )}
                  >
                    {isInProgress ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-sage" />
                    ) : null}
                  </span>

                  <button
                    type="button"
                    onClick={() => toggleModule(mod.id)}
                    aria-expanded={isOpen}
                    className="flex w-full items-start justify-between gap-2 rounded-lg px-2 py-2 text-left transition-colors hover:bg-mist/50"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-snug text-ink">{mod.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                        <span className="text-ink-soft">
                          {completedCountable}/{countableCount}
                        </span>
                        {statusText ? (
                          <>
                            <span aria-hidden="true" className="text-ink/20">
                              ·
                            </span>
                            <span className={cn("font-medium", statusClass)}>{statusText}</span>
                          </>
                        ) : null}
                      </div>
                    </div>
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={1.5}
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
                    <div className="mt-1 space-y-1 pl-1">
                      {mod.lessons.length > 0 ? (
                        <ul className="space-y-1">
                          {mod.lessons.map((lesson) => {
                            const itemKey = `lesson-${lesson.id}`;
                            const isActive = itemKey === activeKey;
                            const isDone = completedSet.has(lesson.id);
                            const timeLabel = formatLessonTime(lesson.videoDurationSec);
                            const entry: StageItem = {
                              kind: "lesson",
                              key: itemKey,
                              lesson,
                              moduleId: mod.id,
                              moduleIndex: modIdx + 1,
                              moduleTitle: mod.title,
                            };

                            return (
                              <li key={lesson.id}>
                                <button
                                  type="button"
                                  onClick={() => selectStageItem(entry)}
                                  aria-current={isActive ? "true" : undefined}
                                  className={cn(
                                    "flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left transition-colors",
                                    isActive
                                      ? "bg-mist text-ink"
                                      : "text-ink-soft hover:bg-mist/40 hover:text-ink",
                                  )}
                                >
                                  <span
                                    aria-hidden="true"
                                    className={cn(
                                      "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                                      isDone
                                        ? "border-sage bg-sage text-white"
                                        : isActive
                                          ? "border-sage bg-white text-sage"
                                          : "border-ink/20 bg-white",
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
                                    {!lesson.countsForProgress ||
                                    timeLabel ||
                                    lesson.resources.length > 0 ? (
                                      <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-soft tabular-nums">
                                        {!lesson.countsForProgress ? (
                                          <span>Opcional</span>
                                        ) : null}
                                        {timeLabel ? <span>{timeLabel}</span> : null}
                                        {lesson.resources.length > 0 ? (
                                          <span className="inline-flex items-center gap-1">
                                            <PaperclipIcon />
                                            <span>{lesson.resources.length}</span>
                                          </span>
                                        ) : null}
                                      </span>
                                    ) : null}
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}

                      {mod.exams.length > 0 ? (
                        <ul className="mt-2 space-y-1 border-t border-ink/10 pt-2">
                          {mod.exams.map((exam) => {
                            const itemKey = `exam-${exam.id}`;
                            const isActive = itemKey === activeKey;
                            const status = getExamStatusLabel(exam.id);
                            const entry: StageItem = {
                              kind: "exam",
                              key: itemKey,
                              exam,
                              moduleId: mod.id,
                              moduleIndex: modIdx + 1,
                              moduleTitle: mod.title,
                            };

                            return (
                              <li key={exam.id}>
                                <button
                                  type="button"
                                  onClick={() => selectStageItem(entry)}
                                  aria-current={isActive ? "true" : undefined}
                                  className={cn(
                                    "flex w-full items-start gap-2 rounded-lg border px-2 py-2 text-left transition-colors",
                                    isActive
                                      ? "border-sage/40 bg-mist text-ink"
                                      : "border-ink/10 bg-white/80 text-ink-soft hover:border-sage/30 hover:text-ink",
                                  )}
                                >
                                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center text-ink-soft">
                                    <ExamIcon
                                      className={
                                        status.tone === "approved"
                                          ? "text-sage"
                                          : status.tone === "review" || status.tone === "retry"
                                            ? "text-terracotta-dark"
                                            : "text-ink-soft"
                                      }
                                    />
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span
                                      className={cn(
                                        "block text-sm leading-snug",
                                        isActive ? "font-medium text-ink" : "font-normal",
                                      )}
                                    >
                                      {exam.title}
                                    </span>
                                    <span
                                      className={cn(
                                        "mt-0.5 block text-xs font-medium",
                                        status.tone === "approved"
                                          ? "text-sage-dark"
                                          : status.tone === "review" || status.tone === "retry"
                                            ? "text-terracotta-dark"
                                            : "text-ink-soft",
                                      )}
                                    >
                                      {status.label}
                                    </span>
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          <p className="mt-6 border-t border-ink/10 pt-4 text-xs text-ink-soft">{brandName}</p>
        </nav>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-sand text-ink">
      {/* Cabecera superior */}
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-ink/10 bg-sand/95 px-4 backdrop-blur-sm sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/aula"
            aria-label="Mis cursos"
            className="no-underline inline-flex h-10 shrink-0 items-center gap-1.5 rounded-(--radius-btn) border border-ink/15 bg-white px-3 text-sm font-medium text-ink transition-colors hover:border-sage hover:text-sage"
          >
            <Icon name="chevronLeft" className="h-4 w-4" />
            <span className="hidden sm:inline">Mis cursos</span>
          </Link>

          <div className="min-w-0">
            <p className="truncate font-display text-sm font-medium text-ink sm:text-base">
              {course.title}
            </p>
            {isAdmin ? (
              <p className="text-xs text-sage-dark">Vista previa</p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-(--radius-btn) border border-ink/15 bg-white px-3 text-sm font-medium text-ink transition-colors hover:border-sage hover:text-sage tabular-nums lg:hidden"
          >
            <span>Temario · {progress.progressPercent}%</span>
          </button>

          <button
            type="button"
            onClick={() => setFocusMode((v) => !v)}
            aria-pressed={focusMode}
            className={cn(
              "hidden h-10 items-center gap-2 rounded-(--radius-btn) border px-3 text-sm font-medium transition-colors lg:inline-flex",
              focusMode
                ? "border-sage bg-mist text-sage-dark"
                : "border-ink/15 bg-white text-ink hover:border-sage hover:text-sage",
            )}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="h-4 w-4 shrink-0"
            >
              <rect x={3} y={4} width={18} height={16} rx={2} />
              <path d="M9 4v16" />
            </svg>
            <span>Modo enfoque</span>
          </button>

          <ThemeToggle />
        </div>
      </header>

      <div className="flex min-h-[calc(100vh-3.5rem)] flex-1 items-start overflow-x-clip">
        {/* Sidebar escritorio */}
        {!focusMode ? (
          <aside className="hidden lg:block lg:w-80 lg:shrink-0 lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)] lg:overflow-y-auto lg:border-r lg:border-ink/10">
            {renderSyllabusContent("desktop")}
          </aside>
        ) : null}

        {/* Drawer móvil */}
        {mobileDrawerOpen ? (
          <div
            className="fixed inset-0 z-50 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Segmentos del curso"
          >
            <button
              type="button"
              aria-label="Cerrar temario"
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 bg-ink/40"
            />
            <div className="relative z-10 flex h-full w-80 max-w-[88vw] flex-col border-r border-ink/10 bg-sand">
              {renderSyllabusContent("mobile")}
            </div>
          </div>
        ) : null}

        {/* Escenario principal */}
        <div ref={mainRef} className="flex min-w-0 flex-1 flex-col">
          {!activeItem ? (
            <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
              <h1 className="text-2xl font-medium text-ink">
                Este curso aún no tiene contenido disponible
              </h1>
              <p className="mt-2 text-sm text-ink-soft">
                Cuando se publiquen los primeros segmentos y lecciones aparecerán en el temario.
              </p>
              <Link
                href="/aula"
                className="no-underline mt-6 inline-flex h-11 items-center rounded-(--radius-btn) bg-sage px-5 text-sm font-medium text-white transition-colors hover:bg-sage-dark"
              >
                Volver a mis cursos
              </Link>
            </div>
          ) : (
            <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-6">
              {activeItem.kind === "lesson" ? (
                <div className="space-y-6">
                  {/* Cabecera estructurada de la lección */}
                  <div className="flex flex-col gap-4 border-b border-ink/10 pb-5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-sage">
                        {formatSegmentLabel(activeItem.moduleIndex - 1, activeItem.moduleTitle)}
                      </p>
                      <h1 className="mt-1 font-display text-2xl font-medium leading-tight text-ink sm:text-3xl">
                        {activeItem.lesson.title}
                      </h1>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-ink-soft tabular-nums">
                        <span>
                          {activeItem.lesson.countsForProgress
                            ? "Cuenta para el progreso"
                            : "Lección opcional"}
                        </span>
                        {formatLessonTime(activeItem.lesson.videoDurationSec) ? (
                          <>
                            <span aria-hidden="true" className="text-ink/20">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Icon name="clock" className="h-3.5 w-3.5 text-sage" />
                              <span>{formatLessonTime(activeItem.lesson.videoDurationSec)}</span>
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>

                    <div className="shrink-0">
                      {(() => {
                        const isDone = completedSet.has(activeItem.lesson.id);
                        return (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              handleToggleCompleted(activeItem.lesson.id, !isDone)
                            }
                            className={cn(
                              "inline-flex h-11 w-full items-center justify-center gap-2 rounded-(--radius-btn) px-4 text-sm font-medium transition-colors disabled:opacity-60 sm:w-auto",
                              isDone
                                ? "border border-sage/40 bg-mist text-sage-dark hover:border-sage"
                                : "bg-sage text-white hover:bg-sage-dark",
                            )}
                          >
                            {isDone ? <Icon name="check" className="h-4 w-4" /> : null}
                            <span>
                              {isPending
                                ? "Guardando"
                                : isDone
                                  ? "Completada"
                                  : "Marcar como completada"}
                            </span>
                          </button>
                        );
                      })()}
                    </div>
                  </div>

                  {actionError ? (
                    <div
                      role="alert"
                      className="rounded-lg border border-terracotta/40 bg-terracotta/10 px-4 py-3 text-sm text-ink"
                    >
                      {actionError}
                    </div>
                  ) : null}

                  {/* Reproductor de video (sin descarga) */}
                  {activeItem.lesson.videoFile ? (
                    <section aria-label="Video de la lección" className="space-y-2">
                      <div className="overflow-hidden rounded-xl border border-ink/10 bg-[#0f1512]">
                        <video
                          ref={videoRef}
                          key={activeItem.lesson.id}
                          src={`/api/lms/video/${activeItem.lesson.id}`}
                          controls
                          controlsList="nodownload noplaybackrate"
                          disablePictureInPicture
                          onContextMenu={(e) => e.preventDefault()}
                          playsInline
                          preload="metadata"
                          poster={course.coverImageUrl || undefined}
                          onLoadedMetadata={(e) => {
                            e.currentTarget.playbackRate = playbackRate;
                          }}
                          aria-label={activeItem.lesson.title}
                          className="block aspect-video max-h-[54vh] w-full object-contain"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink/10 bg-white px-4 py-2">
                        <span className="text-xs text-ink-soft">Velocidad</span>
                        <div className="flex flex-wrap items-center gap-1">
                          {SPEED_OPTIONS.map((rate) => {
                            const selected = playbackRate === rate;
                            return (
                              <button
                                key={rate}
                                type="button"
                                onClick={() => setPlaybackRate(rate)}
                                aria-pressed={selected}
                                className={cn(
                                  "h-8 rounded-lg px-2 text-xs font-medium tabular-nums transition-colors",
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
                      </div>
                    </section>
                  ) : null}

                  {/* Descripción e instrucciones */}
                  {activeItem.lesson.summary || activeItem.lesson.bodyMarkdown ? (
                    <section
                      aria-label="Descripción de la lección"
                      className="rounded-(--radius-card) border border-ink/10 bg-white p-6 sm:p-8"
                    >
                      {activeItem.lesson.summary ? (
                        <p
                          className={cn(
                            "max-w-3xl text-base leading-relaxed text-ink",
                            activeItem.lesson.bodyMarkdown && "mb-6 border-b border-ink/10 pb-6",
                          )}
                        >
                          {activeItem.lesson.summary}
                        </p>
                      ) : null}
                      {activeItem.lesson.bodyMarkdown ? (
                        <SafeMarkdownBody markdown={activeItem.lesson.bodyMarkdown} />
                      ) : null}
                    </section>
                  ) : null}

                  {/* Materiales y archivos adjuntos */}
                  {activeItem.lesson.resources.length > 0 ? (
                    <LessonResourcesSection resources={activeItem.lesson.resources} />
                  ) : null}
                </div>
              ) : (
                /* Vista de Examen */
                <ExamRunner
                  exam={activeItem.exam}
                  segmentTitle={activeItem.moduleTitle}
                  segmentIndex={activeItem.moduleIndex}
                  segmentProgress={
                    segmentProgressById.get(activeItem.moduleId) ?? {
                      moduleId: activeItem.moduleId,
                      title: activeItem.moduleTitle,
                      totalLessons: 0,
                      countableLessons: 0,
                      completedCountableLessons: 0,
                      hasExams: true,
                      totalExams: 1,
                      approvedExams: 0,
                      pendingReviewExams: 0,
                      examsApproved: false,
                      consolidatedLessons: 0,
                      segmentLessonsPercent: 0,
                      contributionPercent: 0,
                      consolidatedPercent: 0,
                    }
                  }
                  attempts={attemptsByExam.get(activeItem.exam.id) ?? []}
                  isAdminPreview={isAdmin}
                  onAttemptSubmitted={handleAttemptSubmitted}
                />
              )}

              {/* Navegación inferior en flujo normal (no fija) */}
              <nav
                aria-label="Navegación entre lecciones y exámenes"
                className="mt-8 flex flex-col gap-3 border-t border-ink/10 pt-6 sm:flex-row sm:items-center sm:justify-between"
              >
                {prevItem ? (
                  <button
                    type="button"
                    onClick={() => selectStageItem(prevItem)}
                    className="inline-flex h-11 items-center gap-2 rounded-(--radius-btn) border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-sage hover:text-sage"
                  >
                    <Icon name="chevronLeft" className="h-4 w-4 text-ink-soft" />
                    <span>Anterior</span>
                  </button>
                ) : (
                  <span className="hidden sm:block" />
                )}

                {nextItem ? (
                  <button
                    type="button"
                    onClick={() => selectStageItem(nextItem)}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-(--radius-btn) border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-sage hover:text-sage"
                  >
                    <span>Siguiente</span>
                    <Icon name="chevronRight" className="h-4 w-4 text-ink-soft" />
                  </button>
                ) : (
                  <span className="text-xs text-ink-soft tabular-nums">
                    Final del recorrido · {progress.progressPercent}% consolidado
                  </span>
                )}
              </nav>

              <MedicalDisclaimer context="curso" className="mt-8" />
            </main>
          )}
        </div>
      </div>
    </div>
  );
}

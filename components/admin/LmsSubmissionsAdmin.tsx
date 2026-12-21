"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { reviewExamAttemptAction } from "@/lib/actions-lms";
import type {
  CourseExamItem,
  ExamAttemptRecord,
  ExamAttemptStatus,
} from "@/lib/lms";
import { cn } from "@/lib/utils";

type FilterId = "pendiente_revision" | "aprobado" | "reprobado" | "todos";

function formatDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat("es-MX", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(ts));
  } catch {
    return "—";
  }
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function ChevronIcon({ expanded }: { expanded: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn(
        "h-4 w-4 shrink-0 text-ink-soft transition-transform duration-150",
        expanded && "rotate-180",
      )}
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
    </svg>
  );
}

function StatusIndicator({ status }: { status: ExamAttemptStatus }) {
  if (status === "aprobado") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-ink">
        <span className="h-2 w-2 shrink-0 rounded-full bg-sage" aria-hidden="true" />
        Aprobado
      </span>
    );
  }
  if (status === "reprobado") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-ink-soft">
        <span className="h-2 w-2 shrink-0 rounded-full bg-ink/30" aria-hidden="true" />
        Reprobado
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-terracotta-dark">
      <span className="h-2 w-2 shrink-0 rounded-full bg-terracotta" aria-hidden="true" />
      Pendiente
    </span>
  );
}

export function LmsSubmissionsAdmin({
  initialAttempts,
  examsById,
  initialExpandedId = null,
}: {
  initialAttempts: ExamAttemptRecord[];
  examsById: Record<number, CourseExamItem>;
  initialExpandedId?: number | null;
}) {
  const router = useRouter();
  const [attempts, setAttempts] = useState<ExamAttemptRecord[]>(initialAttempts);

  const initialFilter: FilterId = useMemo(() => {
    if (initialExpandedId) {
      const target = initialAttempts.find((a) => a.id === initialExpandedId);
      if (target) return target.status;
    }
    return "pendiente_revision";
  }, [initialAttempts, initialExpandedId]);

  const [filter, setFilter] = useState<FilterId>(initialFilter);
  const [expandedId, setExpandedId] = useState<number | null>(initialExpandedId);
  const [notesById, setNotesById] = useState<Record<number, string>>(() => {
    const map: Record<number, string> = {};
    for (const a of initialAttempts) {
      map[a.id] = a.reviewerNote;
    }
    return map;
  });
  const [busyId, setBusyId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const a of attempts) {
      if (a.status === "pendiente_revision") pending++;
      else if (a.status === "aprobado") approved++;
      else rejected++;
    }
    return {
      pendiente_revision: pending,
      aprobado: approved,
      reprobado: rejected,
      todos: attempts.length,
    };
  }, [attempts]);

  const filtered = useMemo(() => {
    if (filter === "todos") return attempts;
    return attempts.filter((a) => a.status === filter);
  }, [attempts, filter]);

  async function handleReview(attempt: ExamAttemptRecord, status: "aprobado" | "reprobado") {
    setBusyId(attempt.id);
    setFeedback(null);
    const reviewerNote = (notesById[attempt.id] ?? "").trim();

    try {
      const res = await reviewExamAttemptAction({
        attemptId: attempt.id,
        status,
        reviewerNote,
      });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }

      setAttempts((prev) =>
        prev.map((item) =>
          item.id === attempt.id
            ? {
                ...item,
                status: res.attempt.status,
                reviewerNote: res.attempt.reviewerNote,
                reviewedAt: res.attempt.reviewedAt,
              }
            : item,
        ),
      );
      setFeedback({
        kind: "ok",
        text:
          status === "aprobado"
            ? `Entrega de ${attempt.studentName || "alumno"} aprobada`
            : `Entrega de ${attempt.studentName || "alumno"} marcada como reprobada`,
      });
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo guardar la revisión" });
    } finally {
      setBusyId(null);
    }
  }

  const filterTabs: Array<{ id: FilterId; label: string; count: number }> = [
    { id: "pendiente_revision", label: "Pendientes", count: counts.pendiente_revision },
    { id: "aprobado", label: "Aprobados", count: counts.aprobado },
    { id: "reprobado", label: "Reprobados", count: counts.reprobado },
    { id: "todos", label: "Todos", count: counts.todos },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <h1 className="font-display text-2xl font-medium text-ink sm:text-[28px]">
            Entregas
          </h1>
          <span className="text-sm tabular-nums text-ink-soft">
            {counts.todos}
          </span>
        </div>
      </header>

      {feedback ? (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm",
            feedback.kind === "ok"
              ? "border-sage/30 bg-mist/60 text-ink"
              : "border-terracotta/40 bg-terracotta/10 text-ink",
          )}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="shrink-0 text-xs text-ink-soft hover:text-ink"
          >
            Cerrar
          </button>
        </div>
      ) : null}

      <div
        role="tablist"
        aria-label="Filtrar entregas"
        className="flex flex-wrap items-center gap-2 border-b border-ink/10 pb-3"
      >
        {filterTabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={cn(
                "inline-flex h-8 items-center gap-2 rounded-lg px-3 text-sm transition-colors",
                active
                  ? "bg-mist font-medium text-ink"
                  : "text-ink-soft hover:bg-white hover:text-ink",
              )}
            >
              <span>{tab.label}</span>
              <span className="text-xs tabular-nums text-ink-soft">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-ink/10 bg-white px-6 py-12 text-center text-sm text-ink-soft">
          Sin entregas en esta vista
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((attempt) => {
            const expanded = expandedId === attempt.id;
            const exam = examsById[attempt.examId];
            const isBusy = busyId === attempt.id;

            return (
              <article
                key={attempt.id}
                className={cn(
                  "overflow-hidden rounded-xl border border-ink/10 bg-white border-l-2",
                  attempt.status === "aprobado"
                    ? "border-l-sage"
                    : attempt.status === "pendiente_revision"
                      ? "border-l-terracotta"
                      : "border-l-ink/20",
                )}
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : attempt.id)}
                  aria-expanded={expanded}
                  className="flex w-full flex-col gap-3 px-6 py-4 text-left transition-colors hover:bg-sand/40 md:flex-row md:items-center md:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="truncate text-sm font-medium text-ink">
                        {attempt.studentName || "Alumno"}
                      </span>
                      <span className="truncate text-xs text-ink-soft">
                        {attempt.studentEmail}
                      </span>
                    </div>
                    <p className="text-xs text-ink-soft">
                      {attempt.courseTitle} · {attempt.segmentTitle} ·{" "}
                      <span className="text-ink">{attempt.examTitle}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    {attempt.mcTotal > 0 ? (
                      <span className="tabular-nums text-ink-soft">
                        Opción múltiple: {attempt.mcCorrect}/{attempt.mcTotal}
                      </span>
                    ) : null}
                    <span className="tabular-nums text-ink-soft">
                      {formatDate(attempt.submittedAt)}
                    </span>
                    <StatusIndicator status={attempt.status} />
                    <ChevronIcon expanded={expanded} />
                  </div>
                </button>

                {expanded ? (
                  <div className="space-y-6 border-t border-ink/10 bg-sand/20 p-6">
                    {/* Preguntas y respuestas */}
                    {exam && exam.questions.length > 0 ? (
                      <div className="space-y-4">
                        <h2 className="font-sans text-xs font-medium text-ink-soft">
                          Respuestas del formulario
                        </h2>
                        <ol className="space-y-3">
                          {exam.questions.map((q, idx) => {
                            const rawAnswer = attempt.answers[String(q.id)];
                            if (q.kind === "opcion_multiple") {
                              const selectedIdx =
                                typeof rawAnswer === "number"
                                  ? rawAnswer
                                  : typeof rawAnswer === "string" && rawAnswer !== ""
                                    ? Number(rawAnswer)
                                    : null;
                              const isCorrect =
                                selectedIdx !== null &&
                                q.correctOptionIndex !== null &&
                                selectedIdx === q.correctOptionIndex;
                              const selectedText =
                                selectedIdx !== null &&
                                Number.isInteger(selectedIdx) &&
                                q.options[selectedIdx] !== undefined
                                  ? q.options[selectedIdx]
                                  : "Sin respuesta";
                              const correctText =
                                q.correctOptionIndex !== null &&
                                q.options[q.correctOptionIndex] !== undefined
                                  ? q.options[q.correctOptionIndex]
                                  : null;

                              return (
                                <li
                                  key={q.id}
                                  className="rounded-lg border border-ink/10 bg-white p-4"
                                >
                                  <div className="flex items-start justify-between gap-4">
                                    <p className="text-sm font-medium text-ink">
                                      {idx + 1}. {q.prompt}
                                    </p>
                                    <span
                                      className={cn(
                                        "shrink-0 text-xs font-medium",
                                        isCorrect ? "text-sage" : "text-terracotta-dark",
                                      )}
                                    >
                                      {isCorrect ? "Correcta" : "Incorrecta"}
                                    </span>
                                  </div>
                                  <p className="mt-2 text-sm text-ink-soft">
                                    Respuesta: <span className="text-ink">{selectedText}</span>
                                  </p>
                                  {!isCorrect && correctText ? (
                                    <p className="mt-1 text-xs text-ink-soft">
                                      Esperada: {correctText}
                                    </p>
                                  ) : null}
                                </li>
                              );
                            }

                            const textAnswer =
                              typeof rawAnswer === "string"
                                ? rawAnswer.trim()
                                : rawAnswer !== undefined
                                  ? String(rawAnswer)
                                  : "";

                            return (
                              <li
                                key={q.id}
                                className="rounded-lg border border-ink/10 bg-white p-4"
                              >
                                <p className="text-sm font-medium text-ink">
                                  {idx + 1}. {q.prompt}
                                </p>
                                <p className="mt-2 whitespace-pre-wrap text-sm text-ink-soft">
                                  {textAnswer || "Sin respuesta"}
                                </p>
                              </li>
                            );
                          })}
                        </ol>
                      </div>
                    ) : null}

                    {/* Nota del alumno y archivo */}
                    {attempt.studentNote || attempt.submissionFile ? (
                      <div className="space-y-3 rounded-lg border border-ink/10 bg-white p-4">
                        {attempt.studentNote ? (
                          <div>
                            <p className="text-xs font-medium text-ink-soft">
                              Nota del alumno
                            </p>
                            <p className="mt-1 whitespace-pre-wrap text-sm text-ink">
                              {attempt.studentNote}
                            </p>
                          </div>
                        ) : null}

                        {attempt.submissionFile ? (
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-ink">
                                {attempt.submissionName || "Archivo entregado"}
                              </p>
                              {attempt.submissionSizeBytes > 0 ? (
                                <p className="text-xs tabular-nums text-ink-soft">
                                  {formatBytes(attempt.submissionSizeBytes)}
                                </p>
                              ) : null}
                            </div>
                            <a
                              href={`/api/lms/attempt-file/${attempt.id}`}
                              className="no-underline inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-sand"
                            >
                              <DownloadIcon />
                              <span>Descargar archivo entregado</span>
                            </a>
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {/* Retroalimentación y decisión */}
                    <div className="space-y-3 border-t border-ink/10 pt-4">
                      <label className="block space-y-2">
                        <span className="text-xs font-medium text-ink-soft">
                          Retroalimentación
                        </span>
                        <textarea
                          rows={3}
                          maxLength={2000}
                          value={notesById[attempt.id] ?? ""}
                          onChange={(e) =>
                            setNotesById((prev) => ({
                              ...prev,
                              [attempt.id]: e.target.value,
                            }))
                          }
                          placeholder="Comentarios opcionales para el alumno"
                          className="w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                        />
                      </label>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs tabular-nums text-ink-soft">
                          {attempt.reviewedAt
                            ? `Revisado el ${formatDate(attempt.reviewedAt)}`
                            : "Sin revisar"}
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReview(attempt, "reprobado")}
                            className="inline-flex h-9 items-center rounded-lg border border-ink/15 bg-white px-4 text-sm font-medium text-ink-soft transition-colors hover:border-terracotta/50 hover:text-terracotta-dark disabled:opacity-60"
                          >
                            Reprobar
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReview(attempt, "aprobado")}
                            className="inline-flex h-9 items-center rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
                          >
                            {isBusy ? "Guardando…" : "Aprobar"}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

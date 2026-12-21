"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import type {
  CourseExamItem,
  CourseProgressSummary,
  ExamAttemptRecord,
  SegmentProgressSummary,
} from "@/lib/lms";
import { submitExamAttemptAction } from "@/lib/actions-lms";
import { Icon } from "@/components/ui";
import { cn } from "@/lib/utils";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 10 ? 0 : 1)} MB`;
}

function formatDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat("es-MX", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(timestamp));
  } catch {
    return "";
  }
}

function getShortHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

interface UploadedSubmission {
  fileName: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

export function formatSegmentLabel(index: number, title: string): string {
  const trimmed = title.trim();
  const expected = `segmento ${index + 1}`;
  if (!trimmed) return `Segmento ${index + 1}`;
  const lower = trimmed.toLowerCase();
  if (lower === expected || lower.startsWith(expected)) {
    return trimmed;
  }
  return `Segmento ${index + 1} · ${trimmed}`;
}

export function ExamRunner({
  exam,
  segmentTitle,
  segmentIndex,
  segmentProgress,
  attempts,
  isAdminPreview,
  onAttemptSubmitted,
}: {
  exam: CourseExamItem;
  segmentTitle: string;
  segmentIndex: number;
  segmentProgress: SegmentProgressSummary;
  attempts: ExamAttemptRecord[];
  isAdminPreview: boolean;
  onAttemptSubmitted: (attempt: ExamAttemptRecord, progress: CourseProgressSummary) => void;
}) {
  const latestAttempt = attempts[0] ?? null;
  const approvedAttempt = useMemo(
    () => attempts.find((a) => a.status === "aprobado") ?? null,
    [attempts],
  );
  const isApproved = Boolean(approvedAttempt);
  const displayStatus: "aprobado" | "pendiente_revision" | "reprobado" | "pendiente" = approvedAttempt
    ? "aprobado"
    : latestAttempt?.status === "pendiente_revision"
      ? "pendiente_revision"
      : latestAttempt?.status === "reprobado"
        ? "reprobado"
        : "pendiente";

  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [studentNote, setStudentNote] = useState("");
  const [uploadedFile, setUploadedFile] = useState<UploadedSubmission | null>(null);
  const [showOptionalUpload, setShowOptionalUpload] = useState(false);
  const [showApprovedAnswers, setShowApprovedAnswers] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitFeedback, setSubmitFeedback] = useState("");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setAnswers({});
    setStudentNote("");
    setUploadedFile(null);
    setShowOptionalUpload(false);
    setShowApprovedAnswers(false);
    setUploadError("");
    setSubmitError("");
    setSubmitFeedback("");
  }, [exam.id]);

  const hasExternalContext =
    Boolean(exam.attachmentFile) || Boolean(exam.externalUrl) || exam.questions.length === 0;
  const showUploadBlock = hasExternalContext || showOptionalUpload;

  const isAttachmentImage = exam.attachmentMime.startsWith("image/");
  const attachmentSizeLabel = formatBytes(exam.attachmentSizeBytes);

  const statusConfig = {
    aprobado: {
      label: "Aprobado",
      dotClass: "bg-sage",
      textClass: "text-sage-dark bg-mist",
    },
    pendiente_revision: {
      label: "En revisión",
      dotClass: "bg-terracotta",
      textClass: "text-terracotta-dark bg-terracotta/10",
    },
    reprobado: {
      label: "No aprobado",
      dotClass: "bg-terracotta",
      textClass: "text-terracotta-dark bg-terracotta/10",
    },
    pendiente: {
      label: "Pendiente",
      dotClass: "bg-ink-soft/50",
      textClass: "text-ink-soft bg-mist/60",
    },
  }[displayStatus];

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadError("");
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("examId", String(exam.id));
      formData.append("file", file);

      const response = await fetch("/api/lms/upload/submission", {
        method: "POST",
        body: formData,
      });
      const json = (await response.json().catch(() => null)) as
        | {
            ok: true;
            fileName: string;
            mimeType: string;
            sizeBytes: number;
            originalName: string;
          }
        | { ok: false; error?: string }
        | null;

      if (!response.ok || !json || !json.ok) {
        setUploadError(
          (json && "error" in json && json.error) || "No se pudo subir el archivo. Intenta de nuevo.",
        );
        return;
      }

      setUploadedFile({
        fileName: json.fileName,
        originalName: json.originalName,
        mimeType: json.mimeType,
        sizeBytes: json.sizeBytes,
      });
    } catch {
      setUploadError("No se pudo conectar para subir el archivo.");
    } finally {
      setIsUploading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError("");
    setSubmitFeedback("");

    for (let i = 0; i < exam.questions.length; i++) {
      const q = exam.questions[i];
      const value = answers[String(q.id)];
      if (q.kind === "opcion_multiple") {
        if (value === undefined || value === null || value === "") {
          setSubmitError(`Selecciona una opción en la pregunta ${i + 1} antes de enviar.`);
          return;
        }
      } else {
        const text = typeof value === "string" ? value.trim() : "";
        if (!text) {
          setSubmitError(`Escribe tu respuesta en la pregunta ${i + 1} antes de enviar.`);
          return;
        }
      }
    }

    startTransition(async () => {
      try {
        const res = await submitExamAttemptAction({
          examId: exam.id,
          answers,
          studentNote: studentNote.trim() || undefined,
          submissionFile: uploadedFile?.fileName || undefined,
          submissionName: uploadedFile?.originalName || undefined,
          submissionMime: uploadedFile?.mimeType || undefined,
          submissionSizeBytes: uploadedFile?.sizeBytes || undefined,
        });

        if (!res.ok) {
          setSubmitError(res.error);
          return;
        }

        setAnswers({});
        setStudentNote("");
        setUploadedFile(null);
        setShowOptionalUpload(false);
        setSubmitFeedback(
          res.attempt.status === "aprobado"
            ? "Examen aprobado. El avance de este segmento ya quedó consolidado."
            : res.attempt.status === "pendiente_revision"
              ? "Entrega recibida. Queda en revisión del docente."
              : "Intento registrado. Revisa el resultado y vuelve a intentarlo cuando estés listo.",
        );
        onAttemptSubmitted(res.attempt, res.progress);
      } catch {
        setSubmitError("No se pudo enviar el examen. Intenta de nuevo.");
      }
    });
  }

  const mcCount = exam.questions.filter((q) => q.kind === "opcion_multiple").length;
  const openCount = exam.questions.filter((q) => q.kind === "abierta").length;

  return (
    <div className="space-y-6">
      {/* Cabecera del examen */}
      <div className="border-b border-ink/10 pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-sage">
            {formatSegmentLabel(segmentIndex - 1, segmentTitle)}
          </p>
          <span
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3 py-1 text-xs font-medium",
              statusConfig.textClass,
            )}
          >
            <span aria-hidden="true" className={cn("h-2 w-2 rounded-full", statusConfig.dotClass)} />
            <span>{statusConfig.label}</span>
          </span>
        </div>

        <h1 className="mt-2 font-display text-2xl font-medium leading-tight text-ink sm:text-3xl">
          {exam.title}
        </h1>

        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-soft tabular-nums">
          {segmentProgress.completedCountableLessons} de {segmentProgress.countableLessons} lecciones completadas en este segmento. Aprobar este examen consolida este avance en el porcentaje del curso.
        </p>

        {exam.questions.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-ink-soft tabular-nums">
            <span>
              {exam.questions.length}{" "}
              {exam.questions.length === 1 ? "pregunta" : "preguntas"}
            </span>
            {mcCount > 0 ? (
              <span>
                {mcCount} de opción múltiple
              </span>
            ) : null}
            {openCount > 0 ? (
              <span>
                {openCount} {openCount === 1 ? "abierta" : "abiertas"}
              </span>
            ) : null}
            {mcCount > 0 ? <span>Mínimo aprobatorio {exam.passingScore}%</span> : null}
          </div>
        ) : null}
      </div>

      {/* Instrucciones */}
      {exam.instructions ? (
        <section
          aria-label="Instrucciones del examen"
          className="rounded-(--radius-card) border border-ink/10 bg-white p-6"
        >
          <h2 className="text-base font-medium text-ink">Instrucciones</h2>
          <p className="mt-2 max-w-3xl whitespace-pre-line text-sm leading-relaxed text-ink-soft">
            {exam.instructions}
          </p>
        </section>
      ) : null}

      {/* Archivo adjunto del examen */}
      {exam.attachmentFile ? (
        <section
          aria-label="Archivo del examen"
          className="rounded-(--radius-card) border border-ink/10 bg-white p-6"
        >
          <h2 className="text-base font-medium text-ink">Archivo del examen</h2>
          {isAttachmentImage ? (
            <div className="mt-4 space-y-4">
              <div className="overflow-hidden rounded-lg border border-ink/10 bg-sand/50">
                <img
                  src={`/api/lms/exam-file/${exam.id}?inline=1`}
                  alt={exam.attachmentName || exam.title}
                  className="max-h-96 w-full object-contain"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">
                    {exam.attachmentName || "Archivo del examen"}
                  </p>
                  {attachmentSizeLabel ? (
                    <p className="text-xs text-ink-soft tabular-nums">{attachmentSizeLabel}</p>
                  ) : null}
                </div>
                <a
                  href={`/api/lms/exam-file/${exam.id}?download=1`}
                  download
                  className="no-underline inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-(--radius-btn) border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-sage hover:text-sage sm:w-auto"
                >
                  <Icon name="download" className="h-4 w-4 shrink-0 text-ink-soft" />
                  <span>Descargar archivo del examen</span>
                </a>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-4 rounded-lg border border-ink/10 bg-sand/40 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-mist text-sage">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="h-4 w-4"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <path d="M14 2v6h6M8 13h8M8 17h6" />
                  </svg>
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    {exam.attachmentName || "Documento PDF"}
                  </p>
                  {attachmentSizeLabel ? (
                    <p className="text-xs text-ink-soft tabular-nums">PDF · {attachmentSizeLabel}</p>
                  ) : (
                    <p className="text-xs text-ink-soft">PDF</p>
                  )}
                </div>
              </div>
              <a
                href={`/api/lms/exam-file/${exam.id}?download=1`}
                download
                className="no-underline inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-(--radius-btn) border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-sage hover:text-sage sm:w-auto"
              >
                <Icon name="download" className="h-4 w-4 shrink-0 text-ink-soft" />
                <span>Descargar PDF del examen</span>
              </a>
            </div>
          )}
        </section>
      ) : null}

      {/* Enlace externo / formulario */}
      {exam.externalUrl ? (
        <section
          aria-label="Formulario externo"
          className="flex flex-col gap-4 rounded-(--radius-card) border border-ink/10 bg-white p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-mist text-sage">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-4 w-4"
              >
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3" />
              </svg>
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-medium text-ink">Formulario externo</h2>
              <p className="truncate text-xs text-ink-soft">{getShortHost(exam.externalUrl)}</p>
            </div>
          </div>

          <a
            href={exam.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="no-underline inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-(--radius-btn) border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-sage hover:text-sage sm:w-auto"
          >
            <span>Abrir formulario</span>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-ink-soft"
            >
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3" />
            </svg>
          </a>
        </section>
      ) : null}

      {/* Feedback inmediato tras enviar (cuando aún no está aprobado) */}
      {submitFeedback && !isApproved ? (
        <div
          role="status"
          className="rounded-(--radius-card) border border-sage/30 bg-mist/70 px-4 py-3 text-sm text-ink"
        >
          {submitFeedback}
        </div>
      ) : null}

      {/* Si ya está aprobado, una sola tarjeta sobria con resultado, comentario y respuestas */}
      {isApproved && approvedAttempt ? (
        <section
          aria-label="Resultado del examen"
          className="rounded-(--radius-card) border border-sage/30 bg-mist/60 p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm font-medium text-ink tabular-nums">
                {approvedAttempt.mcTotal > 0 && approvedAttempt.scorePercent !== null
                  ? `Aprobado · ${approvedAttempt.scorePercent}% (${approvedAttempt.mcCorrect}/${approvedAttempt.mcTotal} correctas)`
                  : "Aprobado"}
              </p>
              <p className="text-sm text-ink-soft">
                Avance de este segmento consolidado.
              </p>
              {approvedAttempt.reviewerNote ? (
                <div className="mt-3 rounded-lg border border-ink/10 bg-white p-4">
                  <p className="text-xs font-medium text-ink-soft">Comentario del docente</p>
                  <p className="mt-1 whitespace-pre-line text-sm text-ink">
                    {approvedAttempt.reviewerNote}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-3 sm:flex-col sm:items-end sm:gap-2">
              <span className="text-xs text-ink-soft tabular-nums">
                {formatDate(approvedAttempt.submittedAt)}
              </span>
              {exam.questions.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setShowApprovedAnswers((v) => !v)}
                  className="inline-flex h-9 items-center rounded-(--radius-btn) border border-ink/15 bg-white px-3.5 text-xs font-medium text-ink transition-colors hover:border-sage hover:text-sage"
                >
                  {showApprovedAnswers ? "Ocultar respuestas" : "Ver respuestas enviadas"}
                </button>
              ) : null}
            </div>
          </div>

          {approvedAttempt.submissionFile ? (
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-ink/10 pt-4">
              <a
                href={`/api/lms/attempt-file/${approvedAttempt.id}`}
                download
                className="no-underline inline-flex h-10 max-w-full min-w-0 items-center gap-2 rounded-(--radius-btn) border border-ink/15 bg-white px-4 text-xs font-medium text-ink transition-colors hover:border-sage hover:text-sage"
              >
                <Icon name="download" className="h-4 w-4 shrink-0 text-ink-soft" />
                <span className="truncate">
                  {approvedAttempt.submissionName || "Descargar archivo enviado"}
                </span>
              </a>
            </div>
          ) : null}

          {showApprovedAnswers && exam.questions.length > 0 ? (
            <ol className="mt-6 space-y-4 border-t border-ink/10 pt-6">
              {exam.questions.map((q, idx) => {
                const rawAns = approvedAttempt.answers[String(q.id)];
                const displayAns =
                  q.kind === "opcion_multiple" && typeof rawAns === "number"
                    ? q.options[rawAns] ?? "Sin respuesta"
                    : typeof rawAns === "string" && rawAns.trim()
                      ? rawAns
                      : "Sin respuesta";
                return (
                  <li key={q.id} className="space-y-1">
                    <p className="text-sm font-medium text-ink">
                      <span className="tabular-nums">{idx + 1}.</span> {q.prompt}
                    </p>
                    <p className="rounded-lg border border-ink/10 bg-white px-4 py-3 text-sm text-ink-soft">
                      {displayAns}
                    </p>
                  </li>
                );
              })}
            </ol>
          ) : null}
        </section>
      ) : (
        <>
          {/* Estado del último intento */}
          {latestAttempt ? (
            <section
              aria-label="Estado del último intento"
              className={cn(
                "rounded-(--radius-card) border p-6",
                latestAttempt.status === "pendiente_revision"
                  ? "border-terracotta/30 bg-sand"
                  : "border-terracotta/40 bg-terracotta/10",
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-sm font-medium text-ink tabular-nums">
                    {latestAttempt.status === "pendiente_revision"
                      ? "Entrega en revisión del docente"
                      : latestAttempt.scorePercent !== null
                        ? `Resultado: ${latestAttempt.scorePercent}% · mínimo ${exam.passingScore}%`
                        : "Intento no aprobado"}
                  </p>

                  {latestAttempt.status === "pendiente_revision" ? (
                    <p className="text-sm text-ink-soft tabular-nums">
                      {latestAttempt.mcTotal > 0
                        ? `En opción múltiple obtuviste ${latestAttempt.mcCorrect} de ${latestAttempt.mcTotal} correctas. El resto de tu entrega queda en revisión del docente.`
                        : "Tu entrega queda en revisión del docente. El avance de este segmento se consolidará cuando sea aprobada."}
                    </p>
                  ) : null}

                  {latestAttempt.status === "reprobado" ? (
                    <p className="text-sm text-ink-soft">
                      Puedes corregir tus respuestas y enviar un nuevo intento cuando lo necesites.
                    </p>
                  ) : null}

                  {latestAttempt.reviewerNote ? (
                    <div className="mt-3 rounded-lg border border-ink/10 bg-white p-4">
                      <p className="text-xs font-medium text-ink-soft">Comentario del docente</p>
                      <p className="mt-1 whitespace-pre-line text-sm text-ink">
                        {latestAttempt.reviewerNote}
                      </p>
                    </div>
                  ) : null}
                </div>

                <span className="text-xs text-ink-soft tabular-nums">
                  {formatDate(latestAttempt.submittedAt)}
                </span>
              </div>

              {latestAttempt.submissionFile ? (
                <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-ink/10 pt-4">
                  <a
                    href={`/api/lms/attempt-file/${latestAttempt.id}`}
                    download
                    className="no-underline inline-flex h-10 max-w-full min-w-0 items-center gap-2 rounded-(--radius-btn) border border-ink/15 bg-white px-4 text-xs font-medium text-ink transition-colors hover:border-sage hover:text-sage"
                  >
                    <Icon name="download" className="h-4 w-4 shrink-0 text-ink-soft" />
                    <span className="truncate">
                      {latestAttempt.submissionName || "Descargar archivo enviado"}
                    </span>
                  </a>
                </div>
              ) : null}
            </section>
          ) : null}

          {/* Formulario interactivo */}
          <form
            onSubmit={handleSubmit}
            className="space-y-6 rounded-(--radius-card) border border-ink/10 bg-white p-6 sm:p-8"
          >
          {isAdminPreview ? (
            <p className="rounded-lg bg-mist/60 px-4 py-3 text-xs text-ink-soft">
              Estás en modo vista previa. Si envías respuestas aquí, se registrará un intento con tu cuenta de administrador.
            </p>
          ) : null}

          {exam.questions.length > 0 ? (
            <div className="space-y-8">
              {exam.questions.map((q, idx) => {
                const currentValue = answers[String(q.id)];
                return (
                  <fieldset key={q.id} className="space-y-3">
                    <legend className="text-base font-medium leading-snug text-ink">
                      <span className="mr-1.5 text-ink-soft tabular-nums">{idx + 1}.</span>
                      {q.prompt}
                    </legend>

                    {q.kind === "opcion_multiple" ? (
                      <div className="space-y-2">
                        {q.options.map((opt, optIdx) => {
                          const selected = currentValue === optIdx;
                          const inputId = `q-${q.id}-opt-${optIdx}`;
                          return (
                            <label
                              key={optIdx}
                              htmlFor={inputId}
                              className={cn(
                                "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-sm transition-colors",
                                selected
                                  ? "border-sage bg-mist/70 text-ink"
                                  : "border-ink/15 bg-white text-ink-soft hover:border-sage/50 hover:text-ink",
                              )}
                            >
                              <input
                                id={inputId}
                                type="radio"
                                name={`question-${q.id}`}
                                value={optIdx}
                                checked={selected}
                                onChange={() =>
                                  setAnswers((prev) => ({
                                    ...prev,
                                    [String(q.id)]: optIdx,
                                  }))
                                }
                                className="h-4 w-4 shrink-0 accent-sage"
                              />
                              <span className="leading-snug">{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <textarea
                        rows={4}
                        value={typeof currentValue === "string" ? currentValue : ""}
                        onChange={(e) =>
                          setAnswers((prev) => ({
                            ...prev,
                            [String(q.id)]: e.target.value,
                          }))
                        }
                        placeholder="Escribe tu respuesta aquí"
                        className="w-full rounded-(--radius-input) border border-ink/15 bg-sand/30 p-3 text-sm leading-relaxed text-ink placeholder:text-ink-soft/70 focus:border-sage focus:outline-none"
                      />
                    )}
                  </fieldset>
                );
              })}
            </div>
          ) : null}

          {/* Nota de entrega y subida de archivo opcional */}
          {showUploadBlock ? (
            <div
              className={cn(
                "space-y-4",
                (exam.questions.length > 0 || isAdminPreview) && "border-t border-ink/10 pt-6",
              )}
            >
              <div>
                <label
                  htmlFor="exam-student-note"
                  className="mb-1.5 block text-sm font-medium text-ink"
                >
                  Nota de entrega <span className="font-normal text-ink-soft">(opcional)</span>
                </label>
                <textarea
                  id="exam-student-note"
                  rows={3}
                  maxLength={2000}
                  value={studentNote}
                  onChange={(e) => setStudentNote(e.target.value)}
                  placeholder="Agrega contexto sobre tu entrega o respuestas"
                  className="w-full rounded-(--radius-input) border border-ink/15 bg-sand/30 p-3 text-sm leading-relaxed text-ink placeholder:text-ink-soft/70 focus:border-sage focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="exam-submission-file"
                  className="mb-1.5 block text-sm font-medium text-ink"
                >
                  Archivo o comprobante <span className="font-normal text-ink-soft">(opcional, PDF o imagen)</span>
                </label>
                <div className="flex flex-col gap-3 rounded-lg border border-dashed border-ink/20 bg-sand/30 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    {uploadedFile ? (
                      <>
                        <p className="truncate text-sm font-medium text-ink">
                          {uploadedFile.originalName}
                        </p>
                        <p className="text-xs text-ink-soft tabular-nums">
                          {formatBytes(uploadedFile.sizeBytes)}
                        </p>
                      </>
                    ) : (
                      <p className="text-sm text-ink-soft">
                        {isUploading ? "Subiendo archivo" : "Selecciona un PDF o imagen (máximo 25 MB)"}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {uploadedFile ? (
                      <button
                        type="button"
                        onClick={() => setUploadedFile(null)}
                        className="inline-flex h-10 items-center rounded-(--radius-btn) border border-ink/15 bg-white px-3 text-xs font-medium text-ink-soft transition-colors hover:border-terracotta/50 hover:text-terracotta-dark"
                      >
                        Quitar
                      </button>
                    ) : null}
                    <label
                      htmlFor="exam-submission-file"
                      className={cn(
                        "inline-flex h-10 cursor-pointer items-center rounded-(--radius-btn) border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-sage hover:text-sage",
                        isUploading && "pointer-events-none opacity-60",
                      )}
                    >
                      {uploadedFile ? "Cambiar archivo" : "Subir archivo"}
                    </label>
                    <input
                      id="exam-submission-file"
                      type="file"
                      accept="application/pdf,image/*"
                      onChange={handleFileChange}
                      disabled={isUploading}
                      className="sr-only"
                    />
                  </div>
                </div>
                {uploadError ? (
                  <p role="alert" className="mt-2 text-xs text-terracotta-dark">
                    {uploadError}
                  </p>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="border-t border-ink/10 pt-4">
              <button
                type="button"
                onClick={() => setShowOptionalUpload(true)}
                className="text-sm font-medium text-ink-soft transition-colors hover:text-sage"
              >
                Agregar nota o archivo de respaldo (opcional)
              </button>
            </div>
          )}

          {submitError ? (
            <div
              role="alert"
              className="rounded-(--radius-input) border border-terracotta/40 bg-terracotta/10 px-4 py-3 text-sm text-ink"
            >
              {submitError}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-ink/10 pt-6">
            <button
              type="submit"
              disabled={isPending || isUploading}
              className="inline-flex h-11 items-center justify-center rounded-(--radius-btn) bg-sage px-6 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
            >
              {isPending
                ? "Enviando"
                : attempts.length > 0
                  ? "Enviar nuevo intento"
                  : "Enviar examen"}
            </button>
          </div>
        </form>
        </>
      )}

      {/* Historial breve si hay varios intentos */}
      {attempts.length > 1 ? (
        <section
          aria-label="Historial de intentos"
          className="rounded-(--radius-card) border border-ink/10 bg-white p-6"
        >
          <h2 className="text-sm font-medium text-ink">Intentos anteriores</h2>
          <ul className="mt-3 divide-y divide-ink/10">
            {attempts.map((a) => {
              const label =
                a.status === "aprobado"
                  ? "Aprobado"
                  : a.status === "pendiente_revision"
                    ? "En revisión"
                    : "No aprobado";
              return (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-medium text-ink">{label}</span>
                    {a.scorePercent !== null ? (
                      <span className="text-ink-soft tabular-nums">{a.scorePercent}%</span>
                    ) : null}
                  </div>
                  <span className="text-xs text-ink-soft tabular-nums">
                    {formatDate(a.submittedAt)}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

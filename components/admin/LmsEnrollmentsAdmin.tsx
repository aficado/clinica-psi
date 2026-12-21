"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  adminEnrollStudentByEmailAction,
  adminSetEnrollmentStatusAction,
} from "@/lib/actions-lms";
import type {
  CourseSummary,
  EnrollmentRecord,
  EnrollmentStatus,
  LmsStats,
} from "@/lib/lms";
import { cn } from "@/lib/utils";

type FilterId = EnrollmentStatus | "todas";

function formatDate(ts: number | null): string {
  if (!ts) return "—";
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

function CloseIcon() {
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
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

function PlusIcon() {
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
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function StatusLabel({ status }: { status: EnrollmentStatus }) {
  if (status === "activa") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-ink">
        <span className="h-2 w-2 shrink-0 rounded-full bg-sage" aria-hidden="true" />
        Activa
      </span>
    );
  }
  if (status === "pendiente") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-ink">
        <span className="h-2 w-2 shrink-0 rounded-full bg-terracotta" aria-hidden="true" />
        Pendiente
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-ink-soft">
      <span className="h-2 w-2 shrink-0 rounded-full bg-ink/25" aria-hidden="true" />
      Revocada
    </span>
  );
}

export function LmsEnrollmentsAdmin({
  enrollments,
  courses,
  stats,
}: {
  enrollments: EnrollmentRecord[];
  courses: CourseSummary[];
  stats: LmsStats;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<FilterId>(
    stats.inscripcionesPendientes > 0 ? "pendiente" : "todas",
  );
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmRevokeId, setConfirmRevokeId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  // Modal: Inscribir alumno
  const [modalOpen, setModalOpen] = useState(false);
  const [manualCourseId, setManualCourseId] = useState<number>(courses[0]?.id ?? 0);
  const [manualEmail, setManualEmail] = useState("");
  const [manualNote, setManualNote] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);
  const [submittingManual, setSubmittingManual] = useState(false);

  useEffect(() => {
    if (!modalOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setModalOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalOpen]);

  const counts = useMemo(() => {
    let pendiente = 0;
    let activa = 0;
    let revocada = 0;
    for (const e of enrollments) {
      if (e.status === "pendiente") pendiente++;
      else if (e.status === "activa") activa++;
      else revocada++;
    }
    return { pendiente, activa, revocada, todas: enrollments.length };
  }, [enrollments]);

  const filtered = useMemo(() => {
    if (filter === "todas") return enrollments;
    return enrollments.filter((e) => e.status === filter);
  }, [enrollments, filter]);

  async function handleSetStatus(
    enrollment: EnrollmentRecord,
    nextStatus: EnrollmentStatus,
  ) {
    setBusyId(enrollment.id);
    setFeedback(null);
    try {
      const res = await adminSetEnrollmentStatusAction(enrollment.id, nextStatus);
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setConfirmRevokeId(null);
      setFeedback({
        kind: "ok",
        text:
          nextStatus === "activa"
            ? `Acceso activado para ${enrollment.studentName}`
            : `Acceso revocado para ${enrollment.studentName}`,
      });
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo actualizar la inscripción" });
    } finally {
      setBusyId(null);
    }
  }

  async function handleManualEnroll(e: React.FormEvent) {
    e.preventDefault();
    setModalError(null);
    if (!manualCourseId) {
      setModalError("Selecciona un curso");
      return;
    }
    setSubmittingManual(true);
    try {
      const res = await adminEnrollStudentByEmailAction({
        email: manualEmail.trim(),
        courseId: manualCourseId,
        status: "activa",
        paymentNote: manualNote.trim(),
      });
      if (!res.ok) {
        setModalError(res.error);
        return;
      }
      const enrolledEmail = manualEmail.trim();
      setManualEmail("");
      setManualNote("");
      setModalOpen(false);
      setFeedback({
        kind: "ok",
        text: `Inscripción activada para ${enrolledEmail}`,
      });
      router.refresh();
    } catch {
      setModalError("No se pudo inscribir al alumno");
    } finally {
      setSubmittingManual(false);
    }
  }

  const filterOptions: Array<{ id: FilterId; label: string; count: number }> = [
    { id: "pendiente", label: "Pendientes", count: counts.pendiente },
    { id: "activa", label: "Activas", count: counts.activa },
    { id: "revocada", label: "Revocadas", count: counts.revocada },
    { id: "todas", label: "Todas", count: counts.todas },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <h1 className="font-display text-2xl font-medium text-ink sm:text-[28px]">
            Inscripciones
          </h1>
          <span className="text-sm tabular-nums text-ink-soft/75">
            {counts.todas}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setModalError(null);
            if (!manualCourseId && courses[0]) {
              setManualCourseId(courses[0].id);
            }
            setModalOpen(true);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark"
        >
          <PlusIcon />
          <span>Inscribir alumno</span>
        </button>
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

      {/* Filtros sobrios */}
      <div
        role="tablist"
        aria-label="Filtrar inscripciones"
        className="flex flex-wrap items-center gap-2 border-b border-ink/10 pb-3"
      >
        {filterOptions.map((opt) => {
          const active = filter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setFilter(opt.id);
                setConfirmRevokeId(null);
              }}
              className={cn(
                "inline-flex h-8 items-center gap-2 rounded-lg px-3 text-sm transition-colors",
                active
                  ? "bg-mist font-medium text-ink"
                  : "text-ink-soft hover:bg-white hover:text-ink",
              )}
            >
              <span>{opt.label}</span>
              <span className="text-xs tabular-nums text-ink-soft/75">
                {opt.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Lista de inscripciones */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-ink/10 bg-white px-5 py-10 text-center text-sm text-ink-soft/75">
          Sin inscripciones en esta vista
        </div>
      ) : (
        <>
          {/* Tarjetas en móvil */}
          <div className="space-y-3 md:hidden">
            {filtered.map((enr) => (
              <article
                key={enr.id}
                className="space-y-3 rounded-xl border border-ink/10 bg-white p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">
                      {enr.studentName}
                    </p>
                    <p className="truncate text-xs text-ink-soft">
                      {enr.studentEmail}
                    </p>
                  </div>
                  <StatusLabel status={enr.status} />
                </div>

                <div className="space-y-1 border-t border-ink/10 pt-3 text-xs">
                  <p className="text-ink">{enr.courseTitle}</p>
                  <div className="flex items-center justify-between gap-2 tabular-nums text-ink-soft/75">
                    <span>{formatDate(enr.requestedAt)}</span>
                    <span>
                      {enr.completedLessons}/{enr.totalLessons} · {enr.progressPercent}%
                    </span>
                  </div>
                  {enr.paymentNote ? (
                    <p className="pt-0.5 text-ink-soft">{enr.paymentNote}</p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-ink/10 pt-3">
                  {enr.status === "activa" ? (
                    confirmRevokeId === enr.id ? (
                      <>
                        <button
                          type="button"
                          disabled={busyId === enr.id}
                          onClick={() => handleSetStatus(enr, "revocada")}
                          className="inline-flex h-8 items-center rounded-lg border border-terracotta/40 bg-terracotta/15 px-3 text-xs font-medium text-ink hover:bg-terracotta/25 disabled:opacity-60"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRevokeId(null)}
                          className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2.5 text-xs text-ink-soft hover:text-ink"
                        >
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRevokeId(enr.id)}
                        className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs text-ink-soft transition-colors hover:border-terracotta/50 hover:text-terracotta-dark"
                      >
                        Revocar
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === enr.id}
                      onClick={() => handleSetStatus(enr, "activa")}
                      className="inline-flex h-8 items-center rounded-lg bg-sage px-3 text-xs font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
                    >
                      {busyId === enr.id ? "Activando…" : "Activar"}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>

          {/* Tabla escritorio */}
          <div className="hidden overflow-hidden rounded-xl border border-ink/10 bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-ink/10 bg-sand/40 text-xs font-medium text-ink-soft">
                  <tr>
                    <th className="px-5 py-3 font-medium">Alumno</th>
                    <th className="px-4 py-3 font-medium">Curso</th>
                    <th className="px-4 py-3 font-medium">Fecha</th>
                    <th className="px-4 py-3 text-right font-medium">Avance</th>
                    <th className="px-4 py-3 font-medium">Estado</th>
                    <th className="px-5 py-3 text-right font-medium">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/10">
                  {filtered.map((enr) => (
                    <tr key={enr.id} className="align-middle hover:bg-sand/40">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-ink">{enr.studentName}</p>
                        <p className="text-xs text-ink-soft">{enr.studentEmail}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-ink">{enr.courseTitle}</p>
                        {enr.paymentNote ? (
                          <p className="mt-0.5 max-w-[240px] truncate text-xs text-ink-soft/75">
                            {enr.paymentNote}
                          </p>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs tabular-nums text-ink-soft">
                        {formatDate(enr.requestedAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right text-xs tabular-nums text-ink-soft">
                        {enr.progressPercent}%
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <StatusLabel status={enr.status} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        {enr.status === "activa" ? (
                          confirmRevokeId === enr.id ? (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={busyId === enr.id}
                                onClick={() => handleSetStatus(enr, "revocada")}
                                className="inline-flex h-8 items-center rounded-lg border border-terracotta/40 bg-terracotta/15 px-2.5 text-xs font-medium text-ink hover:bg-terracotta/25 disabled:opacity-60"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRevokeId(null)}
                                className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2 text-xs text-ink-soft hover:text-ink"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmRevokeId(enr.id)}
                              className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs text-ink-soft transition-colors hover:border-terracotta/50 hover:text-terracotta-dark"
                            >
                              Revocar
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === enr.id}
                            onClick={() => handleSetStatus(enr, "activa")}
                            className="inline-flex h-8 items-center rounded-lg bg-sage px-3 text-xs font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
                          >
                            {busyId === enr.id ? "Activando…" : "Activar"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Modal compacto: Inscribir alumno */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Inscribir alumno"
        >
          <div
            className="fixed inset-0 bg-ink/30"
            onClick={() => setModalOpen(false)}
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-ink/10 bg-white">
            <div className="flex h-14 items-center justify-between border-b border-ink/10 px-6">
              <h2 className="font-display text-lg font-medium text-ink">
                Inscribir alumno
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Cerrar"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-sand hover:text-ink"
              >
                <CloseIcon />
              </button>
            </div>

            {courses.length === 0 ? (
              <div className="space-y-4 p-6">
                <p className="text-sm text-ink-soft">
                  Primero crea un curso en{" "}
                  <Link href="/admin/lms/cursos" className="text-sage hover:text-sage-dark">
                    Cursos
                  </Link>
                </p>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="inline-flex h-9 items-center rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink-soft hover:text-ink"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleManualEnroll}>
                <div className="space-y-4 p-6">
                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-ink">Curso</span>
                    <select
                      required
                      value={manualCourseId}
                      onChange={(e) => setManualCourseId(Number(e.target.value))}
                      className="h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                          {c.status === "borrador" ? " (borrador)" : ""}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-ink">
                      Correo del alumno
                    </span>
                    <input
                      type="email"
                      required
                      value={manualEmail}
                      onChange={(e) => setManualEmail(e.target.value)}
                      placeholder="alumno@correo.com"
                      className="h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-ink">
                      Nota de pago
                    </span>
                    <input
                      type="text"
                      maxLength={500}
                      value={manualNote}
                      onChange={(e) => setManualNote(e.target.value)}
                      placeholder="Transferencia o folio"
                      className="h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                    />
                  </label>

                  {modalError ? (
                    <p
                      role="alert"
                      className="rounded-lg border border-terracotta/40 bg-terracotta/10 px-3 py-2 text-xs text-ink"
                    >
                      {modalError}
                    </p>
                  ) : null}
                </div>

                <div className="flex items-center justify-end gap-3 border-t border-ink/10 px-6 py-4">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="inline-flex h-9 items-center rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink-soft transition-colors hover:bg-sand hover:text-ink"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={submittingManual}
                    className="inline-flex h-9 items-center rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
                  >
                    {submittingManual ? "Activando…" : "Activar"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

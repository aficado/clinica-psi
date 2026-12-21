"use client";

import { useMemo, useState } from "react";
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

function StatusPill({ status }: { status: EnrollmentStatus }) {
  if (status === "activa") {
    return (
      <span className="inline-flex items-center rounded-full bg-mist px-2.5 py-0.5 text-xs font-medium text-sage-dark">
        Activa
      </span>
    );
  }
  if (status === "pendiente") {
    return (
      <span className="inline-flex items-center rounded-full border border-terracotta/40 bg-terracotta/15 px-2.5 py-0.5 text-xs font-medium text-ink">
        Pendiente
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-ink/15 bg-sand px-2.5 py-0.5 text-xs font-medium text-ink-soft">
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

  const [manualCourseId, setManualCourseId] = useState<number>(courses[0]?.id ?? 0);
  const [manualEmail, setManualEmail] = useState("");
  const [manualNote, setManualNote] = useState("");
  const [submittingManual, setSubmittingManual] = useState(false);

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
            ? `Se activó el acceso de ${enrollment.studentName} a "${enrollment.courseTitle}".`
            : `Se revocó el acceso de ${enrollment.studentName} a "${enrollment.courseTitle}".`,
      });
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo actualizar la inscripción." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleManualEnroll(e: React.FormEvent) {
    e.preventDefault();
    if (!manualCourseId) {
      setFeedback({ kind: "error", text: "Selecciona un curso primero." });
      return;
    }
    setSubmittingManual(true);
    setFeedback(null);
    try {
      const res = await adminEnrollStudentByEmailAction({
        email: manualEmail.trim(),
        courseId: manualCourseId,
        status: "activa",
        paymentNote: manualNote.trim(),
      });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      const course = courses.find((c) => c.id === manualCourseId);
      setFeedback({
        kind: "ok",
        text: `Inscripción activada para ${manualEmail.trim()}${course ? ` en "${course.title}"` : ""}.`,
      });
      setManualEmail("");
      setManualNote("");
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo inscribir al alumno." });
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
      {/* Mensajes de estado */}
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

      {/* Bloque compacto: Inscribir alumno manualmente */}
      <section
        aria-label="Inscribir alumno manualmente"
        className="rounded-xl border border-ink/10 bg-white p-5"
      >
        <div className="mb-3 space-y-0.5">
          <h2 className="font-display text-base font-medium text-ink">
            Inscribir alumno manualmente
          </h2>
          <p className="text-xs text-ink-soft">
            Asigna acceso inmediato a una cuenta de alumno ya registrada.
          </p>
        </div>

        {courses.length === 0 ? (
          <p className="text-sm text-ink-soft">
            Primero crea un curso en{" "}
            <Link href="/admin/lms" className="text-sage hover:text-sage-dark">
              Cursos y temario
            </Link>
            .
          </p>
        ) : (
          <form
            onSubmit={handleManualEnroll}
            className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end"
          >
            <label className="block text-sm md:col-span-4">
              <span className="text-xs font-medium text-ink">Curso</span>
              <select
                required
                value={manualCourseId}
                onChange={(e) => setManualCourseId(Number(e.target.value))}
                className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                    {c.status === "borrador" ? " (borrador)" : ""}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm md:col-span-3">
              <span className="text-xs font-medium text-ink">Correo del alumno</span>
              <input
                type="email"
                required
                value={manualEmail}
                onChange={(e) => setManualEmail(e.target.value)}
                placeholder="alumno@correo.com"
                className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
              />
            </label>

            <label className="block text-sm md:col-span-3">
              <span className="text-xs font-medium text-ink">Nota de pago (opcional)</span>
              <input
                type="text"
                maxLength={500}
                value={manualNote}
                onChange={(e) => setManualNote(e.target.value)}
                placeholder="Transferencia / folio"
                className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
              />
            </label>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={submittingManual}
                className="inline-flex h-9 w-full items-center justify-center rounded-lg bg-sage px-3 text-xs font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
              >
                {submittingManual ? "Activando…" : "Activar inscripción"}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Filtros rápidos + resumen */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Filtrar inscripciones por estado"
          className="flex flex-wrap gap-2"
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
                  "inline-flex min-h-9 items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm transition-colors",
                  active
                    ? "bg-sage font-medium text-white"
                    : "border border-ink/15 bg-white text-ink-soft hover:bg-mist hover:text-ink",
                )}
              >
                <span>{opt.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-xs tabular-nums leading-none",
                    active ? "bg-white/20 text-white" : "bg-sand text-ink-soft",
                  )}
                >
                  {opt.count}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-xs tabular-nums text-ink-soft">
          {stats.totalAlumnos}{" "}
          {stats.totalAlumnos === 1 ? "alumno registrado" : "alumnos registrados"}
        </p>
      </div>

      {/* Lista de inscripciones */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-ink/10 bg-white px-5 py-10 text-center text-sm text-ink-soft">
          No hay inscripciones en esta vista.
        </div>
      ) : (
        <>
          {/* Tarjetas en móvil (< md) para 0 overflow a 390 px */}
          <div className="space-y-3 md:hidden">
            {filtered.map((enr) => (
              <article
                key={enr.id}
                className="space-y-3 rounded-xl border border-ink/10 bg-white p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{enr.studentName}</p>
                    <p className="truncate text-xs text-ink-soft">{enr.studentEmail}</p>
                    {enr.studentPhone ? (
                      <p className="text-xs tabular-nums text-ink-soft">{enr.studentPhone}</p>
                    ) : null}
                  </div>
                  <StatusPill status={enr.status} />
                </div>

                <div className="space-y-1 border-t border-ink/10 pt-2.5 text-xs">
                  <p className="font-medium text-ink">{enr.courseTitle}</p>
                  <p className="tabular-nums text-ink-soft">
                    Solicitud: {formatDate(enr.requestedAt)}
                  </p>
                  {enr.paymentNote ? (
                    <p className="text-ink-soft">Nota: {enr.paymentNote}</p>
                  ) : null}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs tabular-nums text-ink-soft">
                    <span>Progreso</span>
                    <span>
                      {enr.completedLessons}/{enr.totalLessons} · {enr.progressPercent}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-sand">
                    <div
                      className="h-full rounded-full bg-sage transition-all"
                      style={{ width: `${enr.progressPercent}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-ink/10 pt-3">
                  {enr.status === "activa" ? (
                    confirmRevokeId === enr.id ? (
                      <>
                        <span className="text-xs text-ink-soft">¿Revocar acceso?</span>
                        <button
                          type="button"
                          disabled={busyId === enr.id}
                          onClick={() => handleSetStatus(enr, "revocada")}
                          className="inline-flex h-8 items-center rounded-lg bg-terracotta px-3 text-xs font-medium text-ink hover:bg-terracotta-dark disabled:opacity-60"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRevokeId(null)}
                          className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2.5 text-xs text-ink-soft hover:text-ink"
                        >
                          No
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRevokeId(enr.id)}
                        className="inline-flex h-9 items-center rounded-lg border border-ink/15 bg-white px-3.5 text-xs font-medium text-ink-soft transition-colors hover:border-terracotta/50 hover:text-terracotta-dark"
                      >
                        Revocar acceso
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === enr.id}
                      onClick={() => handleSetStatus(enr, "activa")}
                      className="inline-flex h-9 items-center rounded-lg bg-sage px-4 text-xs font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
                    >
                      {busyId === enr.id ? "Activando…" : "Activar acceso"}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>

          {/* Tabla limpia en escritorio (>= md) */}
          <div className="hidden overflow-hidden rounded-xl border border-ink/10 bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-ink/10 bg-sand/50 text-xs font-medium text-ink-soft">
                  <tr>
                    <th className="px-4 py-3 font-medium">Alumno</th>
                    <th className="px-4 py-3 font-medium">Curso y solicitud</th>
                    <th className="px-4 py-3 font-medium">Nota de pago</th>
                    <th className="px-4 py-3 font-medium">Progreso</th>
                    <th className="px-4 py-3 font-medium">Estado</th>
                    <th className="px-4 py-3 text-right font-medium">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/10">
                  {filtered.map((enr) => (
                    <tr key={enr.id} className="align-top hover:bg-sand/30">
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">{enr.studentName}</p>
                        <p className="text-xs text-ink-soft">{enr.studentEmail}</p>
                        {enr.studentPhone ? (
                          <p className="text-xs tabular-nums text-ink-soft">{enr.studentPhone}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">{enr.courseTitle}</p>
                        <p className="text-xs tabular-nums text-ink-soft">
                          {formatDate(enr.requestedAt)}
                        </p>
                      </td>
                      <td className="max-w-[200px] px-4 py-3 text-xs text-ink-soft">
                        {enr.paymentNote || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="w-28 space-y-1">
                          <p className="text-xs tabular-nums text-ink-soft">
                            {enr.completedLessons}/{enr.totalLessons} · {enr.progressPercent}%
                          </p>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-sand">
                            <div
                              className="h-full rounded-full bg-sage transition-all"
                              style={{ width: `${enr.progressPercent}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill status={enr.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {enr.status === "activa" ? (
                          confirmRevokeId === enr.id ? (
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={busyId === enr.id}
                                onClick={() => handleSetStatus(enr, "revocada")}
                                className="inline-flex h-8 items-center rounded-lg bg-terracotta px-2.5 text-xs font-medium text-ink hover:bg-terracotta-dark disabled:opacity-60"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRevokeId(null)}
                                className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2 text-xs text-ink-soft hover:text-ink"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmRevokeId(enr.id)}
                              className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink-soft transition-colors hover:border-terracotta/50 hover:text-terracotta-dark"
                            >
                              Revocar acceso
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === enr.id}
                            onClick={() => handleSetStatus(enr, "activa")}
                            className="inline-flex h-8 items-center rounded-lg bg-sage px-3 text-xs font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
                          >
                            {busyId === enr.id ? "Activando…" : "Activar acceso"}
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
    </div>
  );
}

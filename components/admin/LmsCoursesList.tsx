"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { saveCourseAction } from "@/lib/actions-lms";
import type { CourseSummary } from "@/lib/lms";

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

function LeafIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0 text-ink-soft"
      aria-hidden="true"
    >
      <path d="M12 21c-5 0-8-4-8-8 0-5 4-8 8-8 4 0 7 3 7 7 0 4-3 7-7 7zm0 0c0-6 2-9 6-11" />
    </svg>
  );
}

function formatCourseMeta(course: CourseSummary): string {
  const segLabel = course.moduleCount === 1 ? "segmento" : "segmentos";
  const planned = course.plannedLessonsCount || course.lessonCount;
  const examLabel = course.examCount === 1 ? "examen" : "exámenes";
  const studentLabel = course.activeEnrollments === 1 ? "alumno" : "alumnos";
  return `${course.moduleCount} ${segLabel} · ${course.countableLessonCount} de ${planned} lecciones para % · ${course.examCount} ${examLabel} · ${course.activeEnrollments} ${studentLabel}`;
}

export function LmsCoursesList({
  courses,
  openNewOnMount = false,
}: {
  courses: CourseSummary[];
  openNewOnMount?: boolean;
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(openNewOnMount);
  const [title, setTitle] = useState("");
  const [plannedLessonsCount, setPlannedLessonsCount] = useState("6");
  const [initialSegmentCount, setInitialSegmentCount] = useState("3");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (openNewOnMount) {
      setModalOpen(true);
    }
  }, [openNewOnMount]);

  useEffect(() => {
    if (!modalOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [modalOpen]);

  useEffect(() => {
    if (!modalOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeModal();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpen]);

  function openModal() {
    setError(null);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setError(null);
    if (openNewOnMount) {
      router.replace("/admin/lms/cursos");
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 3) {
      setError("El nombre del curso debe tener al menos 3 caracteres");
      return;
    }

    const parsedLessons = Number(plannedLessonsCount);
    if (!Number.isInteger(parsedLessons) || parsedLessons < 0 || parsedLessons > 500) {
      setError("La cantidad de lecciones debe ser un entero entre 0 y 500");
      return;
    }

    const parsedSegments = Number(initialSegmentCount);
    if (!Number.isInteger(parsedSegments) || parsedSegments < 1 || parsedSegments > 20) {
      setError("La cantidad de segmentos debe ser un entero entre 1 y 20");
      return;
    }

    setSubmitting(true);
    try {
      const res = await saveCourseAction({
        title: trimmedTitle,
        plannedLessonsCount: parsedLessons,
        initialSegmentCount: parsedSegments,
        description: description.trim(),
        status: "borrador",
      });
      if (!res.ok) {
        setError(res.error);
        setSubmitting(false);
        return;
      }
      setModalOpen(false);
      router.push(`/admin/lms/cursos/${res.id}`);
      router.refresh();
    } catch {
      setError("No se pudo crear el curso");
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <h1 className="font-display text-2xl font-medium text-ink sm:text-[28px]">
            Cursos
          </h1>
          <span className="text-sm tabular-nums text-ink-soft">
            {courses.length}
          </span>
        </div>

        <button
          type="button"
          onClick={openModal}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark"
        >
          <PlusIcon />
          <span>Agregar curso</span>
        </button>
      </header>

      {courses.length === 0 ? (
        <div className="rounded-xl border border-ink/10 bg-white px-6 py-12 text-center">
          <p className="text-sm text-ink-soft">Sin cursos creados</p>
          <button
            type="button"
            onClick={openModal}
            className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark"
          >
            <PlusIcon />
            <span>Agregar curso</span>
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-ink/10 bg-white">
          <div className="hidden grid-cols-12 items-center gap-4 border-b border-ink/10 bg-sand/40 px-6 py-3 text-xs font-medium text-ink-soft md:grid">
            <span className="col-span-9">Curso</span>
            <span className="col-span-3 text-right">Estado</span>
          </div>

          <ul className="divide-y divide-ink/10">
            {courses.map((course) => {
              const isPublished = course.status === "publicado";
              return (
                <li key={course.id}>
                  <Link
                    href={`/admin/lms/cursos/${course.id}`}
                    className="no-underline flex flex-col gap-3 px-6 py-4 transition-colors hover:bg-sand/50 md:grid md:grid-cols-12 md:items-center md:gap-4"
                  >
                    <div className="flex min-w-0 items-center gap-4 md:col-span-9">
                      <div className="flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-ink/10 bg-sand">
                        {course.coverImageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={course.coverImageUrl}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <LeafIcon />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">
                          {course.title}
                        </p>
                        <p className="mt-1 text-xs tabular-nums text-ink-soft">
                          {formatCourseMeta(course)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 md:col-span-3 md:justify-end">
                      <span className="inline-flex items-center gap-2 text-xs text-ink-soft">
                        <span
                          className={
                            isPublished
                              ? "h-2 w-2 shrink-0 rounded-full bg-sage"
                              : "h-2 w-2 shrink-0 rounded-full bg-ink/25"
                          }
                          aria-hidden="true"
                        />
                        {isPublished ? "Publicado" : "Borrador"}
                      </span>
                      {course.pendingExamReviews > 0 ? (
                        <span className="text-xs font-medium tabular-nums text-terracotta-dark md:ml-3">
                          {course.pendingExamReviews}{" "}
                          {course.pendingExamReviews === 1 ? "entrega" : "entregas"}
                        </span>
                      ) : null}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Modal centrado: Agregar curso */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-course-modal-title"
        >
          <div
            className="fixed inset-0 bg-ink/40"
            onClick={closeModal}
            aria-hidden="true"
          />

          <div className="relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl sm:max-h-[calc(100dvh-3rem)]">
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-ink/10 px-5 py-4 sm:px-8 sm:py-5">
              <div className="min-w-0 space-y-1">
                <h2
                  id="create-course-modal-title"
                  className="font-display text-xl font-medium text-ink"
                >
                  Agregar curso
                </h2>
                <p className="text-sm text-ink-soft">
                  Crea la estructura base y continúa editando sus segmentos
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Cerrar"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-sand hover:text-ink"
              >
                <CloseIcon />
              </button>
            </div>

            <form
              onSubmit={handleCreate}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-6 sm:px-8">
                <label className="block space-y-2">
                  <span className="block text-sm font-medium text-ink">
                    Nombre del curso
                  </span>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={140}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ej. Cuidado respiratorio en casa"
                    className="h-11 w-full rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block space-y-2">
                    <span className="block text-sm font-medium text-ink">
                      Cantidad de lecciones
                    </span>
                    <input
                      type="number"
                      required
                      min={0}
                      max={500}
                      step={1}
                      value={plannedLessonsCount}
                      onChange={(e) => setPlannedLessonsCount(e.target.value)}
                      className="h-11 w-full rounded-lg border border-ink/15 bg-white px-4 text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-2">
                    <span className="block text-sm font-medium text-ink">
                      Cantidad de segmentos
                    </span>
                    <input
                      type="number"
                      required
                      min={1}
                      max={20}
                      step={1}
                      value={initialSegmentCount}
                      onChange={(e) => setInitialSegmentCount(e.target.value)}
                      className="h-11 w-full rounded-lg border border-ink/15 bg-white px-4 text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
                    />
                  </label>
                </div>

                <label className="block space-y-2">
                  <span className="block text-sm font-medium text-ink">
                    Descripción breve
                  </span>
                  <textarea
                    rows={4}
                    maxLength={20000}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Opcional"
                    className="w-full rounded-lg border border-ink/15 bg-white px-4 py-3 text-sm leading-relaxed text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                  />
                </label>

                {error ? (
                  <p
                    role="alert"
                    className="rounded-xl border border-terracotta/40 bg-terracotta/10 px-4 py-3 text-sm text-ink"
                  >
                    {error}
                  </p>
                ) : null}
              </div>

              <div className="flex shrink-0 items-center justify-end gap-3 border-t border-ink/10 bg-white px-5 py-4 sm:px-8">
                <button
                  type="button"
                  onClick={closeModal}
                  className="inline-flex h-11 items-center rounded-lg border border-ink/15 bg-white px-4 text-sm font-medium text-ink-soft transition-colors hover:bg-sand hover:text-ink"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-11 items-center rounded-lg bg-sage px-5 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
                >
                  {submitting ? "Guardando…" : "Crear y abrir"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

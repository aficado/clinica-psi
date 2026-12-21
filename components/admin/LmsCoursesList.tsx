"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { adminSaveCourseAction } from "@/lib/actions-lms";
import type { CourseLevel, CourseSummary } from "@/lib/lms";
import { formatDurationSummary, formatPriceMxn } from "@/lib/utils";

const LEVEL_OPTIONS: Array<{ value: CourseLevel; label: string }> = [
  { value: "todos", label: "Todos los niveles" },
  { value: "principiante", label: "Principiante" },
  { value: "intermedio", label: "Intermedio" },
  { value: "avanzado", label: "Avanzado" },
];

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

function formatCourseMeta(course: CourseSummary): string {
  const mods = `${course.moduleCount} ${course.moduleCount === 1 ? "módulo" : "módulos"}`;
  const lessons = `${course.lessonCount} ${course.lessonCount === 1 ? "lección" : "lecciones"}`;
  const duration = formatDurationSummary(course.totalDurationSec);
  return duration ? `${mods} · ${lessons} · ${duration}` : `${mods} · ${lessons}`;
}

export function LmsCoursesList({
  courses,
  openNewOnMount = false,
}: {
  courses: CourseSummary[];
  openNewOnMount?: boolean;
}) {
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(openNewOnMount);
  const [title, setTitle] = useState("");
  const [level, setLevel] = useState<CourseLevel>("todos");
  const [priceMxn, setPriceMxn] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (openNewOnMount) {
      setDrawerOpen(true);
    }
  }, [openNewOnMount]);

  useEffect(() => {
    if (!drawerOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeDrawer();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  function openDrawer() {
    setError(null);
    setDrawerOpen(true);
  }

  function closeDrawer() {
    setDrawerOpen(false);
    setError(null);
    if (openNewOnMount) {
      router.replace("/admin/lms/cursos");
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    let parsedPrice: number | null = null;
    if (priceMxn.trim() !== "") {
      const n = Number(priceMxn.trim());
      if (!Number.isFinite(n) || n < 0) {
        setError("El precio debe ser mayor o igual a 0");
        return;
      }
      parsedPrice = n;
    }

    setSubmitting(true);
    try {
      const res = await adminSaveCourseAction({
        title: title.trim(),
        level,
        priceMxn: parsedPrice,
        description: description.trim(),
        status: "borrador",
      });
      if (!res.ok) {
        setError(res.error);
        setSubmitting(false);
        return;
      }
      setDrawerOpen(false);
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
          <span className="text-sm tabular-nums text-ink-soft/75">
            {courses.length}
          </span>
        </div>

        <button
          type="button"
          onClick={openDrawer}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark"
        >
          <PlusIcon />
          <span>Nuevo curso</span>
        </button>
      </header>

      {courses.length === 0 ? (
        <div className="rounded-xl border border-ink/10 bg-white px-6 py-12 text-center">
          <p className="text-sm text-ink-soft">Sin cursos creados</p>
          <button
            type="button"
            onClick={openDrawer}
            className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark"
          >
            <PlusIcon />
            <span>Nuevo curso</span>
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-ink/10 bg-white">
          {/* Encabezado escritorio */}
          <div className="hidden grid-cols-12 items-center gap-4 border-b border-ink/10 bg-sand/40 px-5 py-2.5 text-xs font-medium text-ink-soft md:grid">
            <span className="col-span-6">Curso</span>
            <span className="col-span-2">Estado</span>
            <span className="col-span-2 text-right">Precio</span>
            <span className="col-span-2 text-right">Activos</span>
          </div>

          <ul className="divide-y divide-ink/10">
            {courses.map((course) => {
              const isPublished = course.status === "publicado";
              const priceLabel = formatPriceMxn(course.priceMxn) ?? "Gratuito";
              return (
                <li key={course.id}>
                  <Link
                    href={`/admin/lms/cursos/${course.id}`}
                    className="no-underline block px-5 py-4 transition-colors hover:bg-sand/50 md:grid md:grid-cols-12 md:items-center md:gap-4"
                  >
                    {/* Curso + miniatura 16:10 */}
                    <div className="flex min-w-0 items-center gap-4 md:col-span-6">
                      <div className="h-[50px] w-20 shrink-0 overflow-hidden rounded-lg border border-ink/10 bg-sand">
                        {course.coverImageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={course.coverImageUrl}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">
                          {course.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs tabular-nums text-ink-soft">
                          {formatCourseMeta(course)}
                        </p>
                      </div>
                    </div>

                    {/* Meta móvil */}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-3 text-xs md:hidden">
                      <span className="inline-flex items-center gap-1.5 text-ink-soft">
                        <span
                          className={
                            isPublished
                              ? "h-2 w-2 rounded-full bg-sage"
                              : "h-2 w-2 rounded-full bg-ink/25"
                          }
                          aria-hidden="true"
                        />
                        {isPublished ? "Publicado" : "Borrador"}
                      </span>
                      <span className="tabular-nums text-ink">{priceLabel}</span>
                      <span className="tabular-nums text-ink-soft">
                        {course.activeEnrollments}{" "}
                        {course.activeEnrollments === 1 ? "activo" : "activos"}
                      </span>
                    </div>

                    {/* Columnas escritorio */}
                    <div className="hidden items-center gap-2 text-xs text-ink-soft md:col-span-2 md:flex">
                      <span
                        className={
                          isPublished
                            ? "h-2 w-2 shrink-0 rounded-full bg-sage"
                            : "h-2 w-2 shrink-0 rounded-full bg-ink/25"
                        }
                        aria-hidden="true"
                      />
                      <span>{isPublished ? "Publicado" : "Borrador"}</span>
                    </div>

                    <p className="hidden text-right text-sm tabular-nums text-ink md:col-span-2 md:block">
                      {priceLabel}
                    </p>

                    <p className="hidden text-right text-sm tabular-nums text-ink-soft md:col-span-2 md:block">
                      {course.activeEnrollments}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Drawer derecho: Nuevo curso (4 campos esenciales) */}
      {drawerOpen ? (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Nuevo curso"
        >
          <div
            className="fixed inset-0 bg-ink/30"
            onClick={closeDrawer}
            aria-hidden="true"
          />

          <div className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-ink/10 bg-white">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-ink/10 px-6">
              <h2 className="font-display text-lg font-medium text-ink">
                Nuevo curso
              </h2>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Cerrar"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-sand hover:text-ink"
              >
                <CloseIcon />
              </button>
            </div>

            <form
              onSubmit={handleCreate}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="flex-1 space-y-5 overflow-y-auto p-6">
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium text-ink">Título</span>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={140}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Nombre del curso"
                    className="h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-ink">Nivel</span>
                    <select
                      value={level}
                      onChange={(e) => setLevel(e.target.value as CourseLevel)}
                      className="h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
                    >
                      {LEVEL_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-ink">
                      Precio MXN
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={priceMxn}
                      onChange={(e) => setPriceMxn(e.target.value)}
                      placeholder="0"
                      className="h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                    />
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-sm font-medium text-ink">
                    Descripción
                  </span>
                  <textarea
                    required
                    minLength={20}
                    rows={5}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Qué aprenderá el alumno y a quién va dirigido"
                    className="w-full rounded-lg border border-ink/15 bg-white px-3 py-2.5 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                  />
                </label>

                {error ? (
                  <p
                    role="alert"
                    className="rounded-lg border border-terracotta/40 bg-terracotta/10 px-3 py-2 text-xs text-ink"
                  >
                    {error}
                  </p>
                ) : null}
              </div>

              <div className="flex shrink-0 items-center justify-end gap-3 border-t border-ink/10 px-6 py-4">
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="inline-flex h-9 items-center rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink-soft transition-colors hover:bg-sand hover:text-ink"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-9 items-center rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
                >
                  {submitting ? "Creando…" : "Crear curso"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

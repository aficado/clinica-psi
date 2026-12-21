"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  adminDeleteCourseAction,
  adminDeleteLessonAction,
  adminDeleteModuleAction,
  adminSaveCourseAction,
  adminSaveLessonAction,
  adminSaveModuleAction,
} from "@/lib/actions-lms";
import type {
  CourseDetail,
  CourseLessonItem,
  CourseLevel,
  CourseModuleItem,
} from "@/lib/lms";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { cn } from "@/lib/utils";

type EditorTab = "temario" | "ajustes";
type UploadPhase = "idle" | "uploading" | "processing" | "error";

const MAX_VIDEO_BYTES = 300 * 1024 * 1024;

const LEVEL_OPTIONS: Array<{ value: CourseLevel; label: string }> = [
  { value: "todos", label: "Todos los niveles" },
  { value: "principiante", label: "Principiante" },
  { value: "intermedio", label: "Intermedio" },
  { value: "avanzado", label: "Avanzado" },
];

const ICONS = {
  back: "M19 12H5m0 0 6-6m-6 6 6 6",
  plus: "M12 5v14M5 12h14",
  pencil: "M12 20h9M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z",
  trash: "M3 6h18M8 6V4h8v2m-1 0v14a1 1 0 0 1-1 1H10a1 1 0 0 1-1-1V6",
  close: "M18 6 6 18M6 6l12 12",
  upload: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12",
} as const;

function Icon({ name, className }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("h-4 w-4 shrink-0", className)}
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

function isAllowedVideoFile(file: File): boolean {
  const type = file.type.toLowerCase();
  if (type === "video/mp4" || type === "video/webm" || type === "video/quicktime") {
    return true;
  }
  const name = file.name.toLowerCase();
  return name.endsWith(".mp4") || name.endsWith(".webm") || name.endsWith(".mov");
}

function formatClock(totalSec: number): string {
  if (!Number.isFinite(totalSec) || totalSec <= 0) return "00:00";
  const rounded = Math.round(totalSec);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface LessonDraft {
  id?: number;
  moduleId: number;
  moduleTitle: string;
  title: string;
  bodyMarkdown: string;
  videoFile: string;
  videoDurationSec: number;
  videoSizeBytes: number;
  isPreview: boolean;
  position: string;
}

interface SettingsDraft {
  title: string;
  subtitle: string;
  level: CourseLevel;
  priceMxn: string;
  description: string;
  outcomesText: string;
  coverImageUrl: string;
}

function buildSettingsDraft(course: CourseDetail): SettingsDraft {
  return {
    title: course.title,
    subtitle: course.subtitle,
    level: course.level,
    priceMxn: course.priceMxn === null ? "" : String(course.priceMxn),
    description: course.description,
    outcomesText: course.outcomes.join("\n"),
    coverImageUrl: course.coverImageUrl,
  };
}

export function LmsCourseEditor({ initialCourse }: { initialCourse: CourseDetail }) {
  const router = useRouter();
  const [course, setCourse] = useState<CourseDetail>(initialCourse);
  const [tab, setTab] = useState<EditorTab>("temario");
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  // Estado de publicación
  const [togglingStatus, setTogglingStatus] = useState(false);

  // Nuevo módulo inline
  const [newModuleTitle, setNewModuleTitle] = useState("");
  const [addingModule, setAddingModule] = useState(false);

  // Edición / borrado inline de módulos
  const [editingModuleId, setEditingModuleId] = useState<number | null>(null);
  const [editingModuleTitle, setEditingModuleTitle] = useState("");
  const [savingModuleId, setSavingModuleId] = useState<number | null>(null);
  const [confirmDeleteModuleId, setConfirmDeleteModuleId] = useState<number | null>(null);

  // Slide-over de lección
  const [lessonDraft, setLessonDraft] = useState<LessonDraft | null>(null);
  const [savingLesson, setSavingLesson] = useState(false);
  const [confirmDeleteLesson, setConfirmDeleteLesson] = useState(false);
  const [lessonError, setLessonError] = useState<string | null>(null);

  // Subida de video XHR
  const videoInputRef = useRef<HTMLInputElement>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const [uploadPhase, setUploadPhase] = useState<UploadPhase>("idle");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Ajustes del curso
  const [settings, setSettings] = useState<SettingsDraft>(() => buildSettingsDraft(initialCourse));
  const [savingSettings, setSavingSettings] = useState(false);
  const [confirmDeleteCourse, setConfirmDeleteCourse] = useState(false);
  const [deletingCourse, setDeletingCourse] = useState(false);

  useEffect(() => {
    setCourse(initialCourse);
    setSettings(buildSettingsDraft(initialCourse));
  }, [initialCourse]);

  useEffect(() => {
    return () => {
      if (xhrRef.current) {
        xhrRef.current.abort();
        xhrRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!lessonDraft) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeLessonDrawer();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonDraft]);

  function abortUpload() {
    if (xhrRef.current) {
      xhrRef.current.abort();
      xhrRef.current = null;
    }
    setUploadPhase("idle");
    setUploadProgress(0);
    setUploadError(null);
  }

  function openNewLesson(mod: CourseModuleItem) {
    abortUpload();
    setLessonError(null);
    setConfirmDeleteLesson(false);
    setLessonDraft({
      moduleId: mod.id,
      moduleTitle: mod.title,
      title: "",
      bodyMarkdown: "",
      videoFile: "",
      videoDurationSec: 0,
      videoSizeBytes: 0,
      isPreview: false,
      position: "",
    });
  }

  function openEditLesson(mod: CourseModuleItem, lesson: CourseLessonItem) {
    abortUpload();
    setLessonError(null);
    setConfirmDeleteLesson(false);
    setLessonDraft({
      id: lesson.id,
      moduleId: mod.id,
      moduleTitle: mod.title,
      title: lesson.title,
      bodyMarkdown: lesson.bodyMarkdown,
      videoFile: lesson.videoFile,
      videoDurationSec: lesson.videoDurationSec,
      videoSizeBytes: lesson.videoSizeBytes,
      isPreview: lesson.isPreview,
      position: String(lesson.position),
    });
  }

  function closeLessonDrawer() {
    abortUpload();
    setLessonDraft(null);
    setLessonError(null);
    setConfirmDeleteLesson(false);
  }

  async function handleToggleStatus() {
    const nextStatus = course.status === "publicado" ? "borrador" : "publicado";
    setTogglingStatus(true);
    setFeedback(null);
    try {
      const res = await adminSaveCourseAction({
        id: course.id,
        title: course.title,
        subtitle: course.subtitle,
        description: course.description,
        outcomes: course.outcomes,
        level: course.level,
        priceMxn: course.priceMxn,
        coverImageUrl: course.coverImageUrl,
        status: nextStatus,
        position: course.position,
      });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setFeedback({
        kind: "ok",
        text: nextStatus === "publicado" ? "Curso publicado" : "Curso en borrador",
      });
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo cambiar el estado" });
    } finally {
      setTogglingStatus(false);
    }
  }

  async function handleAddModule(e: React.FormEvent) {
    e.preventDefault();
    const title = newModuleTitle.trim();
    if (!title) return;
    setAddingModule(true);
    setFeedback(null);
    try {
      const res = await adminSaveModuleAction({
        courseId: course.id,
        title,
      });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setNewModuleTitle("");
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo agregar el módulo" });
    } finally {
      setAddingModule(false);
    }
  }

  async function handleSaveModuleRename(mod: CourseModuleItem) {
    const title = editingModuleTitle.trim();
    if (!title) return;
    setSavingModuleId(mod.id);
    setFeedback(null);
    try {
      const res = await adminSaveModuleAction({
        id: mod.id,
        courseId: course.id,
        title,
        description: mod.description,
        position: mod.position,
      });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setEditingModuleId(null);
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo renombrar el módulo" });
    } finally {
      setSavingModuleId(null);
    }
  }

  async function handleDeleteModule(moduleId: number) {
    setSavingModuleId(moduleId);
    setFeedback(null);
    try {
      const res = await adminDeleteModuleAction(moduleId);
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setConfirmDeleteModuleId(null);
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo eliminar el módulo" });
    } finally {
      setSavingModuleId(null);
    }
  }

  function handleVideoFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !lessonDraft) return;

    setUploadError(null);
    setLessonError(null);

    if (!isAllowedVideoFile(file)) {
      setUploadPhase("error");
      setUploadError("Solo se permiten videos MP4 o WebM");
      if (videoInputRef.current) videoInputRef.current.value = "";
      return;
    }

    if (file.size > MAX_VIDEO_BYTES) {
      setUploadPhase("error");
      setUploadError("El archivo supera el límite de 300 MB");
      if (videoInputRef.current) videoInputRef.current.value = "";
      return;
    }

    if (xhrRef.current) {
      xhrRef.current.abort();
      xhrRef.current = null;
    }

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    setUploadPhase("uploading");
    setUploadProgress(0);

    xhr.open("POST", "/api/media/video/upload");

    xhr.upload.onprogress = (ev) => {
      if (!ev.lengthComputable) return;
      const pct = Math.min(100, Math.round((ev.loaded / ev.total) * 100));
      setUploadProgress(pct);
      if (ev.loaded >= ev.total) {
        setUploadPhase("processing");
      }
    };

    xhr.upload.onload = () => {
      setUploadProgress(100);
      setUploadPhase("processing");
    };

    xhr.onload = () => {
      xhrRef.current = null;
      if (videoInputRef.current) videoInputRef.current.value = "";

      let payload: {
        ok?: boolean;
        fileName?: string;
        durationSec?: number;
        sizeBytes?: number;
        error?: string;
      } = {};

      try {
        payload = JSON.parse(xhr.responseText);
      } catch {
        setUploadPhase("error");
        setUploadError("Respuesta inválida del servidor");
        return;
      }

      if (xhr.status >= 200 && xhr.status < 300 && payload.ok && payload.fileName) {
        setLessonDraft((prev) =>
          prev
            ? {
                ...prev,
                videoFile: payload.fileName ?? "",
                videoDurationSec: Number(payload.durationSec ?? 0),
                videoSizeBytes: Number(payload.sizeBytes ?? 0),
              }
            : prev,
        );
        setUploadPhase("idle");
        setUploadProgress(0);
        setUploadError(null);
      } else {
        setUploadPhase("error");
        setUploadProgress(0);
        setUploadError(payload.error ?? "No se pudo procesar el video");
      }
    };

    xhr.onerror = () => {
      xhrRef.current = null;
      if (videoInputRef.current) videoInputRef.current.value = "";
      setUploadPhase("error");
      setUploadProgress(0);
      setUploadError("Error de red al subir el video");
    };

    xhr.onabort = () => {
      xhrRef.current = null;
      if (videoInputRef.current) videoInputRef.current.value = "";
    };

    const formData = new FormData();
    formData.append("file", file);
    xhr.send(formData);
  }

  async function handleSaveLesson(e: React.FormEvent) {
    e.preventDefault();
    if (!lessonDraft) return;
    if (uploadPhase === "uploading" || uploadPhase === "processing") return;

    setLessonError(null);
    let parsedPosition: number | undefined;
    if (lessonDraft.position.trim() !== "") {
      const n = Number(lessonDraft.position.trim());
      if (!Number.isInteger(n) || n < 0) {
        setLessonError("El orden debe ser un entero mayor o igual a 0");
        return;
      }
      parsedPosition = n;
    }

    setSavingLesson(true);
    try {
      const res = await adminSaveLessonAction({
        id: lessonDraft.id,
        courseId: course.id,
        moduleId: lessonDraft.moduleId,
        title: lessonDraft.title.trim(),
        bodyMarkdown: lessonDraft.bodyMarkdown,
        videoFile: lessonDraft.videoFile,
        videoDurationSec: lessonDraft.videoDurationSec,
        videoSizeBytes: lessonDraft.videoSizeBytes,
        isPreview: lessonDraft.isPreview,
        position: parsedPosition,
      });
      if (!res.ok) {
        setLessonError(res.error);
        return;
      }
      closeLessonDrawer();
      router.refresh();
    } catch {
      setLessonError("No se pudo guardar la lección");
    } finally {
      setSavingLesson(false);
    }
  }

  async function handleDeleteLesson() {
    if (!lessonDraft?.id) return;
    setSavingLesson(true);
    setLessonError(null);
    try {
      const res = await adminDeleteLessonAction(lessonDraft.id);
      if (!res.ok) {
        setLessonError(res.error);
        return;
      }
      closeLessonDrawer();
      router.refresh();
    } catch {
      setLessonError("No se pudo eliminar la lección");
    } finally {
      setSavingLesson(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    let parsedPrice: number | null = null;
    if (settings.priceMxn.trim() !== "") {
      const n = Number(settings.priceMxn.trim());
      if (!Number.isFinite(n) || n < 0) {
        setFeedback({ kind: "error", text: "El precio debe ser mayor o igual a 0" });
        return;
      }
      parsedPrice = n;
    }

    const outcomes = settings.outcomesText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    setSavingSettings(true);
    try {
      const res = await adminSaveCourseAction({
        id: course.id,
        title: settings.title.trim(),
        subtitle: settings.subtitle.trim(),
        description: settings.description.trim(),
        outcomes,
        level: settings.level,
        priceMxn: parsedPrice,
        coverImageUrl: settings.coverImageUrl.trim(),
        status: course.status,
        position: course.position,
      });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setFeedback({ kind: "ok", text: "Cambios guardados" });
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudieron guardar los cambios" });
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleDeleteCourse() {
    setDeletingCourse(true);
    setFeedback(null);
    try {
      const res = await adminDeleteCourseAction(course.id);
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        setDeletingCourse(false);
        return;
      }
      router.push("/admin/lms/cursos");
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo eliminar el curso" });
      setDeletingCourse(false);
    }
  }

  const isPublished = course.status === "publicado";
  const isUploadingVideo = uploadPhase === "uploading" || uploadPhase === "processing";

  return (
    <div className="space-y-6">
      {/* Barra superior serena */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-ink/10 pb-4">
        <div className="flex min-w-0 flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          <Link
            href="/admin/lms/cursos"
            className="no-underline inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-sm text-ink-soft transition-colors hover:bg-white hover:text-ink"
          >
            <Icon name="back" />
            <span>Cursos</span>
          </Link>
          <span className="hidden text-ink/20 sm:inline" aria-hidden="true">/</span>
          <h1 className="font-display text-xl font-medium leading-snug text-ink sm:truncate sm:text-2xl">
            {course.title}
          </h1>
          <span className="inline-flex items-center gap-1.5 text-xs text-ink-soft">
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
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label="Sección del curso"
            className="inline-flex rounded-lg border border-ink/10 bg-white p-0.5"
          >
            {(["temario", "ajustes"] as const).map((id) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setTab(id);
                    setFeedback(null);
                  }}
                  className={cn(
                    "inline-flex h-8 items-center rounded-md px-3 text-sm transition-colors",
                    active
                      ? "bg-mist font-medium text-ink"
                      : "text-ink-soft hover:text-ink",
                  )}
                >
                  {id === "temario" ? "Temario" : "Ajustes"}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={togglingStatus}
            onClick={handleToggleStatus}
            className={cn(
              "inline-flex h-9 items-center rounded-lg px-4 text-sm font-medium transition-colors disabled:opacity-60",
              isPublished
                ? "border border-ink/15 bg-white text-ink hover:bg-sand"
                : "bg-sage text-white hover:bg-sage-dark",
            )}
          >
            {togglingStatus
              ? "Guardando…"
              : isPublished
                ? "Pasar a borrador"
                : "Publicar"}
          </button>
        </div>
      </header>

      {/* Aviso de estado */}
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

      {/* Vista: Temario */}
      {tab === "temario" ? (
        <div className="space-y-4">
          {course.modules.length === 0 ? (
            <div className="rounded-xl border border-ink/10 bg-white p-6">
              <p className="text-sm text-ink-soft">Sin módulos todavía</p>
              <form
                onSubmit={handleAddModule}
                className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center"
              >
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={140}
                  value={newModuleTitle}
                  onChange={(e) => setNewModuleTitle(e.target.value)}
                  placeholder="Nombre del primer módulo"
                  className="h-10 flex-1 rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={addingModule}
                  className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
                >
                  {addingModule ? "Creando…" : "Crear primer módulo"}
                </button>
              </form>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                {course.modules.map((mod) => {
                  const isRenaming = editingModuleId === mod.id;
                  const isConfirmingDelete = confirmDeleteModuleId === mod.id;
                  const isBusy = savingModuleId === mod.id;

                  return (
                    <section
                      key={mod.id}
                      className="overflow-hidden rounded-xl border border-ink/10 bg-white"
                    >
                      {/* Cabecera del módulo */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 px-5 py-3.5">
                        {isRenaming ? (
                          <div className="flex flex-1 flex-wrap items-center gap-2">
                            <input
                              type="text"
                              autoFocus
                              minLength={2}
                              maxLength={140}
                              value={editingModuleTitle}
                              onChange={(e) => setEditingModuleTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleSaveModuleRename(mod);
                                }
                                if (e.key === "Escape") {
                                  setEditingModuleId(null);
                                }
                              }}
                              className="h-8 min-w-[180px] flex-1 rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSaveModuleRename(mod)}
                              className="inline-flex h-8 items-center rounded-lg bg-sage px-3 text-xs font-medium text-white hover:bg-sage-dark disabled:opacity-60"
                            >
                              Guardar
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingModuleId(null)}
                              className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs text-ink-soft hover:text-ink"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex min-w-0 items-center gap-2.5">
                              <h2 className="truncate font-sans text-sm font-medium text-ink">
                                {mod.title}
                              </h2>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingModuleId(mod.id);
                                  setEditingModuleTitle(mod.title);
                                  setConfirmDeleteModuleId(null);
                                }}
                                aria-label={`Renombrar ${mod.title}`}
                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-soft/75 transition-colors hover:bg-sand hover:text-ink"
                              >
                                <Icon name="pencil" />
                              </button>
                            </div>

                            <div className="flex items-center gap-3">
                              <span className="text-xs tabular-nums text-ink-soft/75">
                                {mod.lessons.length}{" "}
                                {mod.lessons.length === 1 ? "lección" : "lecciones"}
                              </span>

                              {isConfirmingDelete ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleDeleteModule(mod.id)}
                                    className="inline-flex h-7 items-center rounded-md border border-terracotta/40 bg-terracotta/15 px-2.5 text-xs font-medium text-ink hover:bg-terracotta/25 disabled:opacity-60"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteModuleId(null)}
                                    className="inline-flex h-7 items-center rounded-md border border-ink/15 bg-white px-2.5 text-xs text-ink-soft hover:text-ink"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDeleteModuleId(mod.id);
                                    setEditingModuleId(null);
                                  }}
                                  aria-label={`Eliminar ${mod.title}`}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-soft/75 transition-colors hover:bg-sand hover:text-terracotta-dark"
                                >
                                  <Icon name="trash" />
                                </button>
                              )}
                            </div>
                          </>
                        )}
                      </div>

                      {/* Lista de lecciones */}
                      {mod.lessons.length > 0 ? (
                        <ul className="divide-y divide-ink/10">
                          {mod.lessons.map((lesson, idx) => (
                            <li key={lesson.id}>
                              <button
                                type="button"
                                onClick={() => openEditLesson(mod, lesson)}
                                className="flex min-h-12 w-full items-center gap-4 px-5 py-3 text-left transition-colors hover:bg-sand/50"
                              >
                                <span className="w-6 shrink-0 text-xs tabular-nums text-ink-soft/75">
                                  {String(idx + 1).padStart(2, "0")}
                                </span>
                                <span className="min-w-0 flex-1 truncate text-sm text-ink">
                                  {lesson.title}
                                </span>
                                {lesson.isPreview ? (
                                  <span className="shrink-0 text-xs text-sage">
                                    Muestra
                                  </span>
                                ) : null}
                                <span className="shrink-0 text-xs tabular-nums text-ink-soft/75">
                                  {lesson.videoFile
                                    ? formatClock(lesson.videoDurationSec)
                                    : "Sin video"}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : null}

                      {/* Pie del módulo */}
                      <div className="border-t border-ink/10 px-5 py-2.5">
                        <button
                          type="button"
                          onClick={() => openNewLesson(mod)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-ink-soft transition-colors hover:bg-sand hover:text-ink"
                        >
                          <Icon name="plus" />
                          <span>Agregar lección</span>
                        </button>
                      </div>
                    </section>
                  );
                })}
              </div>

              {/* Barra inline: Nuevo módulo */}
              <form
                onSubmit={handleAddModule}
                className="flex flex-col gap-3 rounded-xl border border-ink/10 bg-white p-4 sm:flex-row sm:items-center"
              >
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={140}
                  value={newModuleTitle}
                  onChange={(e) => setNewModuleTitle(e.target.value)}
                  placeholder="Nombre del módulo"
                  className="h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none sm:flex-1"
                />
                <button
                  type="submit"
                  disabled={addingModule}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition-colors hover:bg-sand disabled:opacity-60"
                >
                  <Icon name="plus" />
                  <span>{addingModule ? "Agregando…" : "Agregar"}</span>
                </button>
              </form>
            </>
          )}
        </div>
      ) : (
        /* Vista: Ajustes */
        <div className="space-y-6">
          <form
            onSubmit={handleSaveSettings}
            className="rounded-xl border border-ink/10 bg-white p-6"
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-ink">Título</span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={140}
                  value={settings.title}
                  onChange={(e) => setSettings((s) => ({ ...s, title: e.target.value }))}
                  className="h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-ink">Subtítulo</span>
                <input
                  type="text"
                  maxLength={240}
                  value={settings.subtitle}
                  onChange={(e) => setSettings((s) => ({ ...s, subtitle: e.target.value }))}
                  className="h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-ink">Nivel</span>
                <select
                  value={settings.level}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, level: e.target.value as CourseLevel }))
                  }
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
                <span className="text-sm font-medium text-ink">Precio MXN</span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={settings.priceMxn}
                  onChange={(e) => setSettings((s) => ({ ...s, priceMxn: e.target.value }))}
                  placeholder="0"
                  className="h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5 md:col-span-2">
                <span className="text-sm font-medium text-ink">Descripción</span>
                <textarea
                  required
                  minLength={20}
                  rows={5}
                  value={settings.description}
                  onChange={(e) => setSettings((s) => ({ ...s, description: e.target.value }))}
                  className="w-full rounded-lg border border-ink/15 bg-white px-3 py-2.5 text-sm text-ink focus:border-sage focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5 md:col-span-2">
                <span className="text-sm font-medium text-ink">Qué aprenderá</span>
                <textarea
                  rows={4}
                  value={settings.outcomesText}
                  onChange={(e) => setSettings((s) => ({ ...s, outcomesText: e.target.value }))}
                  placeholder="Un punto por línea"
                  className="w-full rounded-lg border border-ink/15 bg-white px-3 py-2.5 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                />
              </label>

              <div className="md:col-span-2">
                <ImageUploadField
                  id="course-cover-upload"
                  label="Portada"
                  value={settings.coverImageUrl}
                  onChange={(url) => setSettings((s) => ({ ...s, coverImageUrl: url }))}
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end border-t border-ink/10 pt-5">
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex h-9 items-center rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
              >
                {savingSettings ? "Guardando…" : "Guardar cambios"}
              </button>
            </div>
          </form>

          {/* Zona discreta: Eliminar curso */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-ink/10 pt-5">
            <span className="text-sm text-ink-soft">Eliminar curso</span>
            {confirmDeleteCourse ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={deletingCourse}
                  onClick={handleDeleteCourse}
                  className="inline-flex h-9 items-center rounded-lg border border-terracotta/40 bg-terracotta/15 px-4 text-sm font-medium text-ink hover:bg-terracotta/25 disabled:opacity-60"
                >
                  {deletingCourse ? "Eliminando…" : "Confirmar"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteCourse(false)}
                  className="inline-flex h-9 items-center rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink-soft hover:text-ink"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteCourse(true)}
                className="inline-flex h-9 items-center rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink-soft transition-colors hover:border-terracotta/50 hover:text-terracotta-dark"
              >
                Eliminar
              </button>
            )}
          </div>
        </div>
      )}

      {/* Slide-Over Drawer de Lección */}
      {lessonDraft ? (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={lessonDraft.id ? "Editar lección" : "Nueva lección"}
        >
          <div
            className="fixed inset-0 bg-ink/30"
            onClick={closeLessonDrawer}
            aria-hidden="true"
          />

          <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-ink/10 bg-white">
            {/* Cabecera fija */}
            <div className="flex shrink-0 items-center justify-between border-b border-ink/10 px-6 py-4">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-medium leading-tight text-ink">
                  {lessonDraft.id ? "Editar lección" : "Nueva lección"}
                </h2>
                <p className="mt-0.5 truncate text-xs text-ink-soft/75">
                  {lessonDraft.moduleTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={closeLessonDrawer}
                aria-label="Cerrar"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-sand hover:text-ink"
              >
                <Icon name="close" />
              </button>
            </div>

            <form
              onSubmit={handleSaveLesson}
              className="flex min-h-0 flex-1 flex-col"
            >
              {/* Cuerpo scrolleable */}
              <div className="flex-1 space-y-5 overflow-y-auto p-6">
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium text-ink">Título</span>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={140}
                    value={lessonDraft.title}
                    onChange={(e) =>
                      setLessonDraft((prev) => (prev ? { ...prev, title: e.target.value } : prev))
                    }
                    placeholder="Título de la lección"
                    className="h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                  />
                </label>

                {/* Video */}
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-ink">Video</span>
                  <div className="rounded-xl border border-dashed border-ink/20 bg-sand/30 p-4">
                    <input
                      ref={videoInputRef}
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                      onChange={handleVideoFileSelect}
                      className="sr-only"
                      tabIndex={-1}
                    />

                    {isUploadingVideo ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs text-ink">
                          <span>
                            {uploadPhase === "processing"
                              ? "Optimizando 720p…"
                              : `Subiendo video ${uploadProgress}%`}
                          </span>
                          <button
                            type="button"
                            onClick={abortUpload}
                            className="text-ink-soft hover:text-ink"
                          >
                            Cancelar
                          </button>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink/10">
                          <div
                            className="h-full rounded-full bg-sage"
                            style={{
                              width: `${uploadPhase === "processing" ? 100 : uploadProgress}%`,
                            }}
                          />
                        </div>
                      </div>
                    ) : lessonDraft.videoFile ? (
                      <div className="space-y-3">
                        <video
                          controls
                          preload="metadata"
                          poster={course.coverImageUrl || undefined}
                          className="aspect-video w-full rounded-lg bg-[#121917]"
                          src={`/api/media/video/${lessonDraft.videoFile}`}
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs tabular-nums text-ink-soft">
                            {formatClock(lessonDraft.videoDurationSec)}
                            {lessonDraft.videoSizeBytes > 0
                              ? ` · ${formatBytes(lessonDraft.videoSizeBytes)}`
                              : ""}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => videoInputRef.current?.click()}
                              className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-sand"
                            >
                              Cambiar
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setLessonDraft((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        videoFile: "",
                                        videoDurationSec: 0,
                                        videoSizeBytes: 0,
                                      }
                                    : prev,
                                )
                              }
                              className="inline-flex h-8 items-center rounded-lg px-2.5 text-xs text-ink-soft transition-colors hover:bg-sand hover:text-ink"
                            >
                              Quitar
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-3 py-4 text-center">
                        <Icon name="upload" className="text-ink-soft/75" />
                        <p className="text-xs text-ink-soft">
                          MP4 o WebM, máximo 300 MB
                        </p>
                        <button
                          type="button"
                          onClick={() => videoInputRef.current?.click()}
                          className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-sand"
                        >
                          Seleccionar archivo
                        </button>
                      </div>
                    )}

                    {uploadError ? (
                      <p role="alert" className="mt-2 text-xs text-terracotta-dark">
                        {uploadError}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Clase muestra gratuita */}
                <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-ink/10 px-4 py-3">
                  <span className="text-sm text-ink">Clase muestra gratuita</span>
                  <input
                    type="checkbox"
                    checked={lessonDraft.isPreview}
                    onChange={(e) =>
                      setLessonDraft((prev) =>
                        prev ? { ...prev, isPreview: e.target.checked } : prev,
                      )
                    }
                    className="h-4 w-4 rounded border-ink/25 accent-sage"
                  />
                </label>

                {/* Notas */}
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium text-ink">Notas</span>
                  <textarea
                    rows={5}
                    value={lessonDraft.bodyMarkdown}
                    onChange={(e) =>
                      setLessonDraft((prev) =>
                        prev ? { ...prev, bodyMarkdown: e.target.value } : prev,
                      )
                    }
                    placeholder="Puntos clave o ejercicios"
                    className="w-full rounded-lg border border-ink/15 bg-white px-3 py-2.5 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                  />
                </label>

                {/* Orden compacto opcional */}
                <label className="block w-28 space-y-1.5">
                  <span className="text-sm font-medium text-ink">Orden</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={lessonDraft.position}
                    onChange={(e) =>
                      setLessonDraft((prev) =>
                        prev ? { ...prev, position: e.target.value } : prev,
                      )
                    }
                    placeholder="Auto"
                    className="h-9 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                  />
                </label>

                {lessonError ? (
                  <p
                    role="alert"
                    className="rounded-lg border border-terracotta/40 bg-terracotta/10 px-3 py-2 text-xs text-ink"
                  >
                    {lessonError}
                  </p>
                ) : null}
              </div>

              {/* Pie fijo del drawer */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-ink/10 px-6 py-4">
                <div>
                  {lessonDraft.id ? (
                    confirmDeleteLesson ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={savingLesson}
                          onClick={handleDeleteLesson}
                          className="inline-flex h-9 items-center rounded-lg border border-terracotta/40 bg-terracotta/15 px-3 text-xs font-medium text-ink hover:bg-terracotta/25 disabled:opacity-60"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteLesson(false)}
                          className="inline-flex h-9 items-center rounded-lg px-2 text-xs text-ink-soft hover:text-ink"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteLesson(true)}
                        className="inline-flex h-9 items-center rounded-lg px-2 text-sm text-ink-soft transition-colors hover:text-terracotta-dark"
                      >
                        Eliminar
                      </button>
                    )
                  ) : null}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={closeLessonDrawer}
                    className="inline-flex h-9 items-center rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink-soft transition-colors hover:bg-sand hover:text-ink"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingLesson || isUploadingVideo}
                    className="inline-flex h-9 items-center rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
                  >
                    {savingLesson ? "Guardando…" : "Guardar lección"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

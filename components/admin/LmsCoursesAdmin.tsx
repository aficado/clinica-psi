"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
  CourseStatus,
  LmsStats,
} from "@/lib/lms";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { Icon } from "@/components/ui";
import { cn, formatPriceMxn } from "@/lib/utils";

type WorkspaceTab = "temario" | "datos";
type UploadPhase = "idle" | "uploading" | "processing" | "error";

const MAX_VIDEO_BYTES = 300 * 1024 * 1024;

interface CourseDraft {
  id?: number;
  title: string;
  subtitle: string;
  description: string;
  outcomesText: string;
  level: CourseLevel;
  priceMxnText: string;
  coverImageUrl: string;
  status: CourseStatus;
  position: string;
}

interface ModuleDraft {
  id?: number;
  courseId: number;
  title: string;
  description: string;
  position: string;
}

interface LessonDraft {
  id?: number;
  courseId: number;
  moduleId: number;
  title: string;
  summary: string;
  bodyMarkdown: string;
  videoFile: string;
  videoDurationSec: number;
  videoSizeBytes: number;
  isPreview: boolean;
  position: string;
}

const LEVEL_OPTIONS: Array<{ value: CourseLevel; label: string }> = [
  { value: "todos", label: "Todos los niveles" },
  { value: "principiante", label: "Principiante" },
  { value: "intermedio", label: "Intermedio" },
  { value: "avanzado", label: "Avanzado" },
];

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "";
  const total = Math.round(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isAllowedVideoFile(file: File): boolean {
  const mime = file.type.toLowerCase();
  if (mime === "video/mp4" || mime === "video/webm") return true;
  const lower = file.name.toLowerCase();
  return lower.endsWith(".mp4") || lower.endsWith(".webm");
}

function emptyCourseDraft(): CourseDraft {
  return {
    title: "",
    subtitle: "",
    description: "",
    outcomesText: "",
    level: "todos",
    priceMxnText: "",
    coverImageUrl: "",
    status: "borrador",
    position: "",
  };
}

function courseToDraft(course: CourseDetail): CourseDraft {
  return {
    id: course.id,
    title: course.title,
    subtitle: course.subtitle,
    description: course.description,
    outcomesText: course.outcomes.join("\n"),
    level: course.level,
    priceMxnText: course.priceMxn !== null ? String(course.priceMxn) : "",
    coverImageUrl: course.coverImageUrl,
    status: course.status,
    position: String(course.position),
  };
}

function emptyModuleDraft(courseId: number): ModuleDraft {
  return {
    courseId,
    title: "",
    description: "",
    position: "",
  };
}

function moduleToDraft(mod: CourseModuleItem): ModuleDraft {
  return {
    id: mod.id,
    courseId: mod.courseId,
    title: mod.title,
    description: mod.description,
    position: String(mod.position),
  };
}

function emptyLessonDraft(courseId: number, moduleId: number): LessonDraft {
  return {
    courseId,
    moduleId,
    title: "",
    summary: "",
    bodyMarkdown: "",
    videoFile: "",
    videoDurationSec: 0,
    videoSizeBytes: 0,
    isPreview: false,
    position: "",
  };
}

function lessonToDraft(lesson: CourseLessonItem): LessonDraft {
  return {
    id: lesson.id,
    courseId: lesson.courseId,
    moduleId: lesson.moduleId,
    title: lesson.title,
    summary: lesson.summary,
    bodyMarkdown: lesson.bodyMarkdown,
    videoFile: lesson.videoFile,
    videoDurationSec: lesson.videoDurationSec,
    videoSizeBytes: lesson.videoSizeBytes,
    isPreview: lesson.isPreview,
    position: String(lesson.position),
  };
}

function parseOptionalPosition(raw: string): { ok: true; value: number | undefined } | { ok: false } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: undefined };
  const n = Number(trimmed);
  if (!Number.isInteger(n) || n < 0) return { ok: false };
  return { ok: true, value: n };
}

export function LmsCoursesAdmin({
  initialCourses,
  stats,
}: {
  initialCourses: CourseDetail[];
  stats: LmsStats;
}) {
  const router = useRouter();
  const [courses, setCourses] = useState<CourseDetail[]>(initialCourses);
  const [selectedCourseId, setSelectedCourseId] = useState<number | "new" | null>(
    initialCourses[0]?.id ?? null,
  );
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("temario");

  const [courseDraft, setCourseDraft] = useState<CourseDraft>(() =>
    initialCourses[0] ? courseToDraft(initialCourses[0]) : emptyCourseDraft(),
  );
  const [moduleDraft, setModuleDraft] = useState<ModuleDraft | null>(null);
  const [lessonDraft, setLessonDraft] = useState<LessonDraft | null>(null);

  const [confirmDeleteCourseId, setConfirmDeleteCourseId] = useState<number | null>(null);
  const [confirmDeleteModuleId, setConfirmDeleteModuleId] = useState<number | null>(null);
  const [confirmDeleteLessonId, setConfirmDeleteLessonId] = useState<number | null>(null);

  const [savingCourse, setSavingCourse] = useState(false);
  const [savingModule, setSavingModule] = useState(false);
  const [savingLesson, setSavingLesson] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const videoInputRef = useRef<HTMLInputElement>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const pendingSelectIdRef = useRef<number | null>(null);
  const [uploadPhase, setUploadPhase] = useState<UploadPhase>("idle");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    setCourses(initialCourses);
    if (
      pendingSelectIdRef.current !== null &&
      initialCourses.some((c) => c.id === pendingSelectIdRef.current)
    ) {
      pendingSelectIdRef.current = null;
    }
  }, [initialCourses]);

  useEffect(() => {
    return () => {
      if (xhrRef.current) {
        xhrRef.current.abort();
        xhrRef.current = null;
      }
    };
  }, []);

  const selectedCourse = useMemo(() => {
    if (selectedCourseId === null || selectedCourseId === "new") return null;
    return courses.find((c) => c.id === selectedCourseId) ?? null;
  }, [courses, selectedCourseId]);

  useEffect(() => {
    if (selectedCourseId === "new") return;
    if (selectedCourse) {
      setCourseDraft(courseToDraft(selectedCourse));
      return;
    }
    if (pendingSelectIdRef.current !== null && selectedCourseId === pendingSelectIdRef.current) {
      return;
    }
    if (courses.length > 0) {
      setSelectedCourseId(courses[0].id);
      setCourseDraft(courseToDraft(courses[0]));
    } else {
      setSelectedCourseId(null);
      setCourseDraft(emptyCourseDraft());
    }
  }, [selectedCourseId, selectedCourse, courses]);

  function abortActiveUpload() {
    if (xhrRef.current) {
      xhrRef.current.abort();
      xhrRef.current = null;
    }
    setUploadPhase("idle");
    setUploadProgress(0);
    setUploadError(null);
    if (videoInputRef.current) videoInputRef.current.value = "";
  }

  function resetInlineEditors() {
    abortActiveUpload();
    setModuleDraft(null);
    setLessonDraft(null);
    setConfirmDeleteCourseId(null);
    setConfirmDeleteModuleId(null);
    setConfirmDeleteLessonId(null);
  }

  function selectCourse(course: CourseDetail) {
    resetInlineEditors();
    setFeedback(null);
    setSelectedCourseId(course.id);
    setCourseDraft(courseToDraft(course));
    setWorkspaceTab("temario");
  }

  function startNewCourse() {
    resetInlineEditors();
    setFeedback(null);
    setSelectedCourseId("new");
    setCourseDraft(emptyCourseDraft());
    setWorkspaceTab("datos");
  }

  function closeLessonEditor() {
    abortActiveUpload();
    setLessonDraft(null);
    setConfirmDeleteLessonId(null);
  }

  function handleVideoFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !lessonDraft) return;

    setUploadError(null);
    setFeedback(null);

    if (!isAllowedVideoFile(file)) {
      setUploadPhase("error");
      setUploadError("Solo se permiten videos en formato MP4 o WebM.");
      if (videoInputRef.current) videoInputRef.current.value = "";
      return;
    }

    if (file.size > MAX_VIDEO_BYTES) {
      setUploadPhase("error");
      setUploadError("El archivo supera el límite de 300 MB.");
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
        streamUrl?: string;
        error?: string;
      } = {};

      try {
        payload = JSON.parse(xhr.responseText);
      } catch {
        setUploadPhase("error");
        setUploadError("Respuesta inválida del servidor al subir el video.");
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
        setUploadError(payload.error ?? "No se pudo procesar el video.");
      }
    };

    xhr.onerror = () => {
      xhrRef.current = null;
      if (videoInputRef.current) videoInputRef.current.value = "";
      setUploadPhase("error");
      setUploadProgress(0);
      setUploadError("Error de red durante la subida del video.");
    };

    xhr.onabort = () => {
      xhrRef.current = null;
      if (videoInputRef.current) videoInputRef.current.value = "";
    };

    const formData = new FormData();
    formData.append("file", file);
    xhr.send(formData);
  }

  async function handleSaveCourse(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const parsedPos = parseOptionalPosition(courseDraft.position);
    if (!parsedPos.ok) {
      setFeedback({
        kind: "error",
        text: "El orden del curso debe ser un número entero mayor o igual a 0.",
      });
      return;
    }

    let priceMxn: number | null = null;
    const rawPrice = courseDraft.priceMxnText.trim();
    if (rawPrice !== "") {
      const n = Number(rawPrice);
      if (!Number.isFinite(n) || n < 0) {
        setFeedback({
          kind: "error",
          text: "El precio MXN debe ser un número válido mayor o igual a 0.",
        });
        return;
      }
      priceMxn = Math.round(n);
    }

    const outcomes = courseDraft.outcomesText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    setSavingCourse(true);
    try {
      const res = await adminSaveCourseAction({
        id: courseDraft.id,
        title: courseDraft.title,
        subtitle: courseDraft.subtitle,
        description: courseDraft.description,
        outcomes,
        level: courseDraft.level,
        priceMxn,
        coverImageUrl: courseDraft.coverImageUrl,
        status: courseDraft.id ? courseDraft.status : "borrador",
        position: parsedPos.value,
      });

      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        if (courseDraft.id) {
          const persistedStatus: CourseStatus = selectedCourse?.status ?? "borrador";
          setCourseDraft((prev) =>
            prev.id === courseDraft.id && prev.status !== persistedStatus
              ? { ...prev, status: persistedStatus }
              : prev,
          );
        }
        return;
      }

      const isNew = !courseDraft.id;
      setFeedback({
        kind: "ok",
        text: isNew
          ? "Curso creado en borrador. Ahora agrega módulos y lecciones al temario."
          : "Datos del curso actualizados.",
      });
      if (isNew) {
        const now = Math.floor(Date.now() / 1000);
        const optimisticCourse: CourseDetail = {
          id: res.id,
          slug: res.slug,
          title: courseDraft.title.trim(),
          subtitle: courseDraft.subtitle.trim(),
          description: courseDraft.description.trim(),
          outcomes,
          level: courseDraft.level,
          priceMxn,
          coverImageUrl: courseDraft.coverImageUrl.trim(),
          status: "borrador",
          position: parsedPos.value ?? courses.length + 1,
          publishedAt: null,
          createdAt: now,
          updatedAt: now,
          moduleCount: 0,
          lessonCount: 0,
          totalDurationSec: 0,
          previewLessonCount: 0,
          activeEnrollments: 0,
          pendingEnrollments: 0,
          modules: [],
        };
        pendingSelectIdRef.current = res.id;
        setCourses((prev) =>
          prev.some((c) => c.id === res.id) ? prev : [...prev, optimisticCourse],
        );
        setSelectedCourseId(res.id);
        setCourseDraft(courseToDraft(optimisticCourse));
        setWorkspaceTab("temario");
      } else {
        setSelectedCourseId(res.id);
      }
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo guardar el curso." });
    } finally {
      setSavingCourse(false);
    }
  }

  async function handleDeleteCourse(course: CourseDetail) {
    setBusyKey(`course-${course.id}`);
    setFeedback(null);
    try {
      const res = await adminDeleteCourseAction(course.id);
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      resetInlineEditors();
      setFeedback({ kind: "ok", text: `Se eliminó el curso "${course.title}".` });
      const remaining = courses.filter((c) => c.id !== course.id);
      setCourses(remaining);
      setSelectedCourseId(remaining[0]?.id ?? null);
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo eliminar el curso." });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleSaveModule(e: React.FormEvent) {
    e.preventDefault();
    if (!moduleDraft) return;
    setFeedback(null);

    const parsedPos = parseOptionalPosition(moduleDraft.position);
    if (!parsedPos.ok) {
      setFeedback({
        kind: "error",
        text: "El orden del módulo debe ser un número entero mayor o igual a 0.",
      });
      return;
    }

    setSavingModule(true);
    try {
      const res = await adminSaveModuleAction({
        id: moduleDraft.id,
        courseId: moduleDraft.courseId,
        title: moduleDraft.title,
        description: moduleDraft.description,
        position: parsedPos.value,
      });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setFeedback({
        kind: "ok",
        text: moduleDraft.id ? "Módulo actualizado." : "Módulo agregado al temario.",
      });
      setModuleDraft(null);
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo guardar el módulo." });
    } finally {
      setSavingModule(false);
    }
  }

  async function handleDeleteModule(mod: CourseModuleItem) {
    setBusyKey(`mod-${mod.id}`);
    setFeedback(null);
    try {
      const res = await adminDeleteModuleAction(mod.id);
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setConfirmDeleteModuleId(null);
      if (moduleDraft?.id === mod.id) setModuleDraft(null);
      if (lessonDraft?.moduleId === mod.id) closeLessonEditor();
      setFeedback({ kind: "ok", text: `Se eliminó el módulo "${mod.title}".` });
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo eliminar el módulo." });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleSaveLesson(e: React.FormEvent) {
    e.preventDefault();
    if (!lessonDraft) return;
    if (uploadPhase === "uploading" || uploadPhase === "processing") {
      setFeedback({
        kind: "error",
        text: "Espera a que termine la subida y optimización del video antes de guardar.",
      });
      return;
    }
    setFeedback(null);

    const parsedPos = parseOptionalPosition(lessonDraft.position);
    if (!parsedPos.ok) {
      setFeedback({
        kind: "error",
        text: "El orden de la lección debe ser un número entero mayor o igual a 0.",
      });
      return;
    }

    setSavingLesson(true);
    try {
      const res = await adminSaveLessonAction({
        id: lessonDraft.id,
        courseId: lessonDraft.courseId,
        moduleId: lessonDraft.moduleId,
        title: lessonDraft.title,
        summary: lessonDraft.summary,
        bodyMarkdown: lessonDraft.bodyMarkdown,
        videoFile: lessonDraft.videoFile,
        videoDurationSec: lessonDraft.videoDurationSec,
        videoSizeBytes: lessonDraft.videoSizeBytes,
        isPreview: lessonDraft.isPreview,
        position: parsedPos.value,
      });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setFeedback({
        kind: "ok",
        text: lessonDraft.id ? "Lección actualizada." : "Lección agregada al módulo.",
      });
      closeLessonEditor();
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo guardar la lección." });
    } finally {
      setSavingLesson(false);
    }
  }

  async function handleDeleteLesson(lesson: CourseLessonItem) {
    setBusyKey(`lesson-${lesson.id}`);
    setFeedback(null);
    try {
      const res = await adminDeleteLessonAction(lesson.id);
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setConfirmDeleteLessonId(null);
      if (lessonDraft?.id === lesson.id) closeLessonEditor();
      setFeedback({ kind: "ok", text: `Se eliminó la lección "${lesson.title}".` });
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo eliminar la lección." });
    } finally {
      setBusyKey(null);
    }
  }

  const isUploadingVideo = uploadPhase === "uploading" || uploadPhase === "processing";

  function renderLessonEditor(modules: CourseModuleItem[]) {
    if (!lessonDraft) return null;

    return (
      <form
        onSubmit={handleSaveLesson}
        className="space-y-4 rounded-xl border border-sage/40 bg-sand/30 p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/10 pb-2.5">
          <h4 className="font-display text-base font-medium text-ink">
            {lessonDraft.id ? "Editar lección" : "Nueva lección"}
          </h4>
          <button
            type="button"
            onClick={closeLessonEditor}
            className="text-xs text-ink-soft hover:text-ink"
          >
            Cancelar
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm sm:col-span-2">
            <span className="font-medium text-ink">Título de la lección</span>
            <input
              type="text"
              required
              minLength={3}
              maxLength={140}
              value={lessonDraft.title}
              onChange={(e) => setLessonDraft({ ...lessonDraft, title: e.target.value })}
              placeholder="Ej. Cómo preparar tu espacio antes de iniciar"
              className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
            />
          </label>

          {modules.length > 1 ? (
            <label className="block text-sm">
              <span className="font-medium text-ink">Módulo</span>
              <select
                value={lessonDraft.moduleId}
                onChange={(e) =>
                  setLessonDraft({ ...lessonDraft, moduleId: Number(e.target.value) })
                }
                className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
              >
                {modules.map((m, idx) => (
                  <option key={m.id} value={m.id}>
                    Módulo {idx + 1}: {m.title}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label className={cn("block text-sm", modules.length <= 1 && "sm:col-span-2")}>
            <span className="font-medium text-ink">Orden (numérico)</span>
            <input
              type="number"
              min={0}
              step={1}
              value={lessonDraft.position}
              onChange={(e) => setLessonDraft({ ...lessonDraft, position: e.target.value })}
              placeholder="Automático"
              className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
            />
          </label>
        </div>

        <label className="block text-sm">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-medium text-ink">Resumen breve</span>
            <span className="text-xs tabular-nums text-ink-soft">
              {lessonDraft.summary.length}/400
            </span>
          </div>
          <textarea
            rows={2}
            maxLength={400}
            value={lessonDraft.summary}
            onChange={(e) => setLessonDraft({ ...lessonDraft, summary: e.target.value })}
            placeholder="Qué se trabaja en esta clase."
            className="mt-1.5 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
          />
        </label>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-ink/10 bg-white px-3.5 py-3">
          <input
            type="checkbox"
            checked={lessonDraft.isPreview}
            onChange={(e) => setLessonDraft({ ...lessonDraft, isPreview: e.target.checked })}
            className="mt-0.5 h-4 w-4 rounded border-ink/30 text-sage focus:ring-sage"
          />
          <span className="text-sm">
            <span className="block font-medium text-ink">
              Clase muestra gratuita (vista previa en catálogo)
            </span>
            <span className="block text-xs text-ink-soft">
              Permite que visitantes sin inscripción reproduzcan el video desde la página pública
              del curso.
            </span>
          </span>
        </label>

        {/* Uploader de video */}
        <div className="space-y-3 rounded-xl border border-ink/10 bg-white p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-sm font-medium text-ink">Video de la lección</span>
            <span className="text-xs text-ink-soft">MP4/WebM · máx. 300 MB</span>
          </div>

          <input
            ref={videoInputRef}
            type="file"
            accept="video/mp4,video/webm,.mp4,.webm"
            onChange={handleVideoFileSelect}
            className="sr-only"
            tabIndex={-1}
          />

          {isUploadingVideo ? (
            <div className="space-y-2 rounded-lg border border-ink/10 bg-sand/40 p-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-ink">
                  {uploadPhase === "processing"
                    ? "Optimizando video (720p)..."
                    : `Subiendo video (${uploadProgress}%)`}
                </span>
                <button
                  type="button"
                  onClick={abortActiveUpload}
                  className="text-ink-soft hover:text-terracotta-dark"
                >
                  Cancelar
                </button>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white">
                <div
                  className={cn(
                    "h-full rounded-full bg-sage transition-all duration-150",
                    uploadPhase === "processing" && "animate-pulse",
                  )}
                  style={{
                    width: `${uploadPhase === "processing" ? 100 : uploadProgress}%`,
                  }}
                />
              </div>
            </div>
          ) : lessonDraft.videoFile ? (
            <div className="space-y-3">
              <video
                key={lessonDraft.videoFile}
                controls
                preload="metadata"
                src={`/api/media/video/${lessonDraft.videoFile}`}
                className="aspect-video w-full max-w-lg rounded-lg border border-ink/10 bg-black"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="min-w-0 truncate text-xs tabular-nums text-ink-soft">
                  <span className="font-medium text-ink">{lessonDraft.videoFile}</span>
                  {formatDuration(lessonDraft.videoDurationSec)
                    ? ` · ${formatDuration(lessonDraft.videoDurationSec)}`
                    : ""}
                  {formatFileSize(lessonDraft.videoSizeBytes)
                    ? ` · ${formatFileSize(lessonDraft.videoSizeBytes)}`
                    : ""}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => videoInputRef.current?.click()}
                    className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-mist"
                  >
                    Reemplazar video
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUploadError(null);
                      setLessonDraft({
                        ...lessonDraft,
                        videoFile: "",
                        videoDurationSec: 0,
                        videoSizeBytes: 0,
                      });
                    }}
                    className="inline-flex h-8 items-center rounded-lg px-2.5 text-xs text-ink-soft transition-colors hover:bg-mist hover:text-terracotta-dark"
                  >
                    Quitar video
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="inline-flex h-9 items-center rounded-lg border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition-colors hover:bg-mist"
              >
                Seleccionar video
              </button>
              <span className="text-xs text-ink-soft">
                Se optimiza automáticamente a 720p y se sirve de forma privada al aula.
              </span>
            </div>
          )}

          {uploadError ? (
            <p role="alert" className="text-xs text-terracotta-dark">
              {uploadError}
            </p>
          ) : null}
        </div>

        {/* Notas en Markdown */}
        <label className="block text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-medium text-ink">Notas y material (Markdown)</span>
            <span className="text-xs text-ink-soft">## Subtítulo y - lista</span>
          </div>
          <textarea
            rows={5}
            value={lessonDraft.bodyMarkdown}
            onChange={(e) => setLessonDraft({ ...lessonDraft, bodyMarkdown: e.target.value })}
            placeholder={"## Puntos clave\n\n- Primer ejercicio\n- Observa tu respiración"}
            className="mt-1.5 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={savingLesson || isUploadingVideo}
              className="inline-flex h-9 items-center justify-center rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
            >
              {savingLesson
                ? "Guardando…"
                : lessonDraft.id
                  ? "Guardar lección"
                  : "Agregar lección"}
            </button>
            <button
              type="button"
              onClick={closeLessonEditor}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-ink/15 bg-white px-3.5 text-sm text-ink-soft hover:text-ink"
            >
              Cancelar
            </button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      {/* Barra compacta de métricas */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm tabular-nums text-ink-soft">
          {stats.cursosPublicados}{" "}
          {stats.cursosPublicados === 1 ? "publicado" : "publicados"} · {stats.cursosBorrador}{" "}
          {stats.cursosBorrador === 1 ? "borrador" : "borradores"} ·{" "}
          {stats.inscripcionesActivas} activas · {stats.inscripcionesPendientes} pendientes
        </p>

        <button
          type="button"
          onClick={startNewCourse}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark"
        >
          <Icon name="plus" className="h-4 w-4" />
          Nuevo curso
        </button>
      </div>

      {/* Feedback global */}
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

      {/* Studio Master-Detail */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Lista / selector de cursos */}
        <aside aria-label="Lista de cursos" className="space-y-3 lg:col-span-4">
          {courses.length === 0 ? (
            <div className="rounded-xl border border-dashed border-ink/20 bg-white p-6 text-center">
              <p className="font-display text-base font-medium text-ink">Aún no hay cursos</p>
              <p className="mt-1 text-sm text-ink-soft">
                Crea tu primer curso para empezar a armar módulos y lecciones.
              </p>
              <button
                type="button"
                onClick={startNewCourse}
                className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark"
              >
                <Icon name="plus" className="h-4 w-4" />
                Crear primer curso
              </button>
            </div>
          ) : (
            courses.map((course) => {
              const selected = selectedCourseId === course.id;
              const priceLabel = formatPriceMxn(course.priceMxn);
              return (
                <div
                  key={course.id}
                  className={cn(
                    "rounded-xl border bg-white p-4 transition-colors",
                    selected
                      ? "border-sage bg-mist/35"
                      : "border-ink/10 hover:border-ink/25",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => selectCourse(course)}
                    className="w-full text-left"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                          course.status === "publicado"
                            ? "bg-mist text-sage-dark"
                            : "border border-ink/15 bg-sand text-ink-soft",
                        )}
                      >
                        {course.status === "publicado" ? "Publicado" : "Borrador"}
                      </span>
                      <span className="text-xs font-medium tabular-nums text-ink">
                        {priceLabel ?? "Sin precio"}
                      </span>
                    </div>

                    <h2 className="mt-2 font-display text-base font-medium leading-snug text-ink">
                      {course.title}
                    </h2>

                    <p className="mt-1.5 text-xs tabular-nums text-ink-soft">
                      {course.moduleCount}{" "}
                      {course.moduleCount === 1 ? "módulo" : "módulos"} ·{" "}
                      {course.lessonCount}{" "}
                      {course.lessonCount === 1 ? "lección" : "lecciones"}
                    </p>

                    <p className="mt-1 text-xs tabular-nums text-ink-soft">
                      {course.activeEnrollments} activos
                      {course.pendingEnrollments > 0
                        ? ` · ${course.pendingEnrollments} pendientes`
                        : ""}
                    </p>
                  </button>

                  <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-ink/10 pt-2.5">
                    <a
                      href={`/aula/${course.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-sage hover:text-sage-dark"
                    >
                      Previsualizar en Aula
                    </a>
                    {course.status === "publicado" ? (
                      <a
                        href={`/cursos/${course.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-ink-soft hover:text-ink"
                      >
                        Ver catálogo
                      </a>
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
        </aside>

        {/* Área de trabajo del curso seleccionado o nuevo */}
        <section className="min-w-0 space-y-5 lg:col-span-8">
          {selectedCourseId === "new" ? (
            <form
              onSubmit={handleSaveCourse}
              className="space-y-5 rounded-xl border border-ink/15 bg-white p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/10 pb-3">
                <div>
                  <h2 className="font-display text-lg font-medium text-ink">Nuevo curso</h2>
                  <p className="text-xs text-ink-soft">
                    Se guarda primero en borrador para que puedas agregar módulos y lecciones.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (courses[0]) {
                      selectCourse(courses[0]);
                    } else {
                      setSelectedCourseId(null);
                    }
                  }}
                  className="text-xs text-ink-soft hover:text-ink"
                >
                  Cancelar
                </button>
              </div>

              <CourseFields
                draft={courseDraft}
                onChange={setCourseDraft}
                isNew
              />

              <div className="flex flex-wrap items-center gap-3 border-t border-ink/10 pt-4">
                <button
                  type="submit"
                  disabled={savingCourse}
                  className="inline-flex h-10 items-center justify-center rounded-lg bg-sage px-5 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
                >
                  {savingCourse ? "Creando…" : "Crear curso en borrador"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (courses[0]) selectCourse(courses[0]);
                    else setSelectedCourseId(null);
                  }}
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink-soft hover:text-ink"
                >
                  Cancelar
                </button>
              </div>
            </form>
          ) : selectedCourse ? (
            <div className="space-y-5">
              {/* Cabecera del curso seleccionado */}
              <div className="rounded-xl border border-ink/10 bg-white p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
                          selectedCourse.status === "publicado"
                            ? "bg-mist text-sage-dark"
                            : "border border-ink/15 bg-sand text-ink-soft",
                        )}
                      >
                        {selectedCourse.status === "publicado" ? "Publicado" : "Borrador"}
                      </span>
                      <span className="text-xs tabular-nums text-ink-soft">
                        {formatPriceMxn(selectedCourse.priceMxn) ?? "Sin precio"} ·{" "}
                        {selectedCourse.moduleCount}{" "}
                        {selectedCourse.moduleCount === 1 ? "módulo" : "módulos"} ·{" "}
                        {selectedCourse.lessonCount}{" "}
                        {selectedCourse.lessonCount === 1 ? "lección" : "lecciones"}
                        {formatDuration(selectedCourse.totalDurationSec)
                          ? ` · ${formatDuration(selectedCourse.totalDurationSec)}`
                          : ""}
                      </span>
                    </div>
                    <h2 className="font-display text-xl font-medium text-ink">
                      {selectedCourse.title}
                    </h2>
                    {selectedCourse.subtitle ? (
                      <p className="text-sm text-ink-soft">{selectedCourse.subtitle}</p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <a
                      href={`/aula/${selectedCourse.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="no-underline inline-flex h-9 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-mist"
                    >
                      Previsualizar en Aula
                    </a>
                  </div>
                </div>

                {/* Sub-pestañas del curso */}
                <div
                  role="tablist"
                  aria-label="Opciones del curso"
                  className="mt-4 flex flex-wrap gap-2 border-t border-ink/10 pt-3"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={workspaceTab === "temario"}
                    onClick={() => setWorkspaceTab("temario")}
                    className={cn(
                      "inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm transition-colors",
                      workspaceTab === "temario"
                        ? "bg-sage font-medium text-white"
                        : "border border-ink/15 bg-white text-ink-soft hover:bg-mist hover:text-ink",
                    )}
                  >
                    <span>Temario</span>
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-xs tabular-nums leading-none",
                        workspaceTab === "temario"
                          ? "bg-white/20 text-white"
                          : "bg-sand text-ink-soft",
                      )}
                    >
                      {selectedCourse.lessonCount}
                    </span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={workspaceTab === "datos"}
                    onClick={() => {
                      closeLessonEditor();
                      setWorkspaceTab("datos");
                    }}
                    className={cn(
                      "inline-flex h-9 items-center rounded-lg px-3.5 text-sm transition-colors",
                      workspaceTab === "datos"
                        ? "bg-sage font-medium text-white"
                        : "border border-ink/15 bg-white text-ink-soft hover:bg-mist hover:text-ink",
                    )}
                  >
                    Datos del curso
                  </button>
                </div>
              </div>

              {workspaceTab === "datos" ? (
                <form
                  onSubmit={handleSaveCourse}
                  className="space-y-5 rounded-xl border border-ink/10 bg-white p-5 sm:p-6"
                >
                  <CourseFields draft={courseDraft} onChange={setCourseDraft} isNew={false} />

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-4">
                    <button
                      type="submit"
                      disabled={savingCourse}
                      className="inline-flex h-10 items-center justify-center rounded-lg bg-sage px-5 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
                    >
                      {savingCourse ? "Guardando…" : "Guardar cambios"}
                    </button>

                    {confirmDeleteCourseId === selectedCourse.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-ink-soft">
                          ¿Eliminar este curso y todo su temario?
                        </span>
                        <button
                          type="button"
                          disabled={busyKey === `course-${selectedCourse.id}`}
                          onClick={() => handleDeleteCourse(selectedCourse)}
                          className="inline-flex h-9 items-center rounded-lg bg-terracotta px-3 text-xs font-medium text-ink transition-colors hover:bg-terracotta-dark disabled:opacity-60"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCourseId(null)}
                          className="inline-flex h-9 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs text-ink-soft hover:text-ink"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCourseId(selectedCourse.id)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink-soft transition-colors hover:border-terracotta/50 hover:text-terracotta-dark"
                      >
                        <Icon name="trash" className="h-3.5 w-3.5" />
                        Eliminar curso
                      </button>
                    )}
                  </div>
                </form>
              ) : (
                /* Constructor de temario */
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-display text-lg font-medium text-ink">
                      Módulos y lecciones
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        closeLessonEditor();
                        setConfirmDeleteModuleId(null);
                        setModuleDraft(emptyModuleDraft(selectedCourse.id));
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-ink/15 bg-white px-3.5 text-sm font-medium text-ink transition-colors hover:bg-mist"
                    >
                      <Icon name="plus" className="h-4 w-4 text-sage" />
                      Agregar módulo
                    </button>
                  </div>

                  {/* Formulario inline para crear módulo nuevo */}
                  {moduleDraft && !moduleDraft.id && moduleDraft.courseId === selectedCourse.id ? (
                    <ModuleForm
                      draft={moduleDraft}
                      saving={savingModule}
                      onChange={setModuleDraft}
                      onSubmit={handleSaveModule}
                      onCancel={() => setModuleDraft(null)}
                    />
                  ) : null}

                  {selectedCourse.modules.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-ink/20 bg-white p-8 text-center">
                      <p className="font-display text-base font-medium text-ink">
                        Este curso todavía no tiene módulos
                      </p>
                      <p className="mt-1 text-sm text-ink-soft">
                        Agrega el primer módulo y sus lecciones en video antes de publicar.
                      </p>
                    </div>
                  ) : (
                    selectedCourse.modules.map((mod, modIndex) => {
                      const isEditingThisMod = moduleDraft?.id === mod.id;
                      const isAddingLessonHere =
                        lessonDraft !== null &&
                        !lessonDraft.id &&
                        lessonDraft.moduleId === mod.id;

                      return (
                        <div
                          key={mod.id}
                          className="overflow-hidden rounded-xl border border-ink/10 bg-white"
                        >
                          {/* Cabecera del módulo */}
                          <div className="border-b border-ink/10 bg-sand/40 p-4">
                            {isEditingThisMod && moduleDraft ? (
                              <ModuleForm
                                draft={moduleDraft}
                                saving={savingModule}
                                onChange={setModuleDraft}
                                onSubmit={handleSaveModule}
                                onCancel={() => setModuleDraft(null)}
                              />
                            ) : (
                              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                <div className="min-w-0">
                                  <p className="text-xs font-medium tabular-nums text-sage">
                                    Módulo {modIndex + 1} · Orden {mod.position}
                                  </p>
                                  <h4 className="mt-0.5 font-display text-base font-medium text-ink">
                                    {mod.title}
                                  </h4>
                                  {mod.description ? (
                                    <p className="mt-1 text-xs text-ink-soft">
                                      {mod.description}
                                    </p>
                                  ) : null}
                                </div>

                                <div className="flex shrink-0 flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      abortActiveUpload();
                                      setModuleDraft(null);
                                      setConfirmDeleteLessonId(null);
                                      setLessonDraft(emptyLessonDraft(selectedCourse.id, mod.id));
                                    }}
                                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-sage px-2.5 text-xs font-medium text-white transition-colors hover:bg-sage-dark"
                                  >
                                    <Icon name="plus" className="h-3.5 w-3.5" />
                                    Agregar lección
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      closeLessonEditor();
                                      setConfirmDeleteModuleId(null);
                                      setModuleDraft(moduleToDraft(mod));
                                    }}
                                    className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2.5 text-xs font-medium text-ink transition-colors hover:bg-mist"
                                  >
                                    Editar
                                  </button>

                                  {confirmDeleteModuleId === mod.id ? (
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        disabled={busyKey === `mod-${mod.id}`}
                                        onClick={() => handleDeleteModule(mod)}
                                        className="inline-flex h-8 items-center rounded-lg bg-terracotta px-2.5 text-xs font-medium text-ink hover:bg-terracotta-dark disabled:opacity-60"
                                      >
                                        Confirmar
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteModuleId(null)}
                                        className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2 text-xs text-ink-soft hover:text-ink"
                                      >
                                        No
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteModuleId(mod.id)}
                                      className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2.5 text-xs text-ink-soft transition-colors hover:border-terracotta/50 hover:text-terracotta-dark"
                                    >
                                      Eliminar
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Lecciones del módulo */}
                          <div className="divide-y divide-ink/10">
                            {mod.lessons.length === 0 && !isAddingLessonHere ? (
                              <p className="px-4 py-5 text-center text-xs text-ink-soft">
                                Sin lecciones en este módulo todavía.
                              </p>
                            ) : (
                              mod.lessons.map((lesson, lessonIndex) => {
                                const isEditingThisLesson = lessonDraft?.id === lesson.id;
                                return (
                                  <div key={lesson.id} className="p-4">
                                    {isEditingThisLesson ? (
                                      renderLessonEditor(selectedCourse.modules)
                                    ) : (
                                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="min-w-0 space-y-1">
                                          <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-xs font-medium tabular-nums text-ink-soft">
                                              {modIndex + 1}.{lessonIndex + 1}
                                            </span>
                                            <p className="font-medium text-sm text-ink">
                                              {lesson.title}
                                            </p>
                                            {lesson.isPreview ? (
                                              <span className="inline-flex items-center rounded-full bg-mist px-2 py-0.5 text-[11px] font-medium text-sage-dark">
                                                Muestra gratuita
                                              </span>
                                            ) : null}
                                          </div>
                                          <p className="text-xs tabular-nums text-ink-soft">
                                            {lesson.videoFile ? "Con video" : "Sin video"}
                                            {formatDuration(lesson.videoDurationSec)
                                              ? ` · ${formatDuration(lesson.videoDurationSec)}`
                                              : ""}
                                            {formatFileSize(lesson.videoSizeBytes)
                                              ? ` · ${formatFileSize(lesson.videoSizeBytes)}`
                                              : ""}
                                            {` · Orden ${lesson.position}`}
                                          </p>
                                        </div>

                                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              abortActiveUpload();
                                              setModuleDraft(null);
                                              setConfirmDeleteLessonId(null);
                                              setLessonDraft(lessonToDraft(lesson));
                                            }}
                                            className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2.5 text-xs font-medium text-ink transition-colors hover:bg-mist"
                                          >
                                            Editar
                                          </button>

                                          {confirmDeleteLessonId === lesson.id ? (
                                            <div className="flex items-center gap-1.5">
                                              <button
                                                type="button"
                                                disabled={busyKey === `lesson-${lesson.id}`}
                                                onClick={() => handleDeleteLesson(lesson)}
                                                className="inline-flex h-8 items-center rounded-lg bg-terracotta px-2.5 text-xs font-medium text-ink hover:bg-terracotta-dark disabled:opacity-60"
                                              >
                                                Confirmar
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => setConfirmDeleteLessonId(null)}
                                                className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2 text-xs text-ink-soft hover:text-ink"
                                              >
                                                No
                                              </button>
                                            </div>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => setConfirmDeleteLessonId(lesson.id)}
                                              className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2.5 text-xs text-ink-soft transition-colors hover:border-terracotta/50 hover:text-terracotta-dark"
                                            >
                                              Eliminar
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })
                            )}

                            {isAddingLessonHere ? (
                              <div className="p-4">{renderLessonEditor(selectedCourse.modules)}</div>
                            ) : null}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-ink/10 bg-white p-8 text-center text-sm text-ink-soft">
              Selecciona un curso de la lista o crea uno nuevo.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function CourseFields({
  draft,
  onChange,
  isNew,
}: {
  draft: CourseDraft;
  onChange: (next: CourseDraft) => void;
  isNew: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block text-sm sm:col-span-2">
          <span className="font-medium text-ink">Título del curso</span>
          <input
            type="text"
            required
            minLength={3}
            maxLength={140}
            value={draft.title}
            onChange={(e) => onChange({ ...draft, title: e.target.value })}
            placeholder="Ej. Regulación del estrés en la vida diaria"
            className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
          />
        </label>

        <label className="block text-sm sm:col-span-2">
          <span className="font-medium text-ink">Subtítulo</span>
          <input
            type="text"
            maxLength={240}
            value={draft.subtitle}
            onChange={(e) => onChange({ ...draft, subtitle: e.target.value })}
            placeholder="Frase breve que resume el propósito del curso."
            className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
          />
        </label>

        <label className="block text-sm">
          <span className="font-medium text-ink">Nivel</span>
          <select
            value={draft.level}
            onChange={(e) => onChange({ ...draft, level: e.target.value as CourseLevel })}
            className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none"
          >
            {LEVEL_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          <span className="font-medium text-ink">Precio MXN (opcional)</span>
          <input
            type="number"
            min={0}
            step={1}
            value={draft.priceMxnText}
            onChange={(e) => onChange({ ...draft, priceMxnText: e.target.value })}
            placeholder="Ej. 890"
            className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
          />
        </label>

        <label className="block text-sm">
          <span className="font-medium text-ink">Estado</span>
          <select
            value={isNew ? "borrador" : draft.status}
            disabled={isNew}
            onChange={(e) =>
              onChange({
                ...draft,
                status: e.target.value === "publicado" ? "publicado" : "borrador",
              })
            }
            className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none disabled:bg-sand/50 disabled:text-ink-soft"
          >
            <option value="borrador">Borrador (solo visible en admin)</option>
            <option value="publicado">Publicado (visible en catálogo)</option>
          </select>
          {isNew ? (
            <span className="mt-1 block text-xs text-ink-soft">
              Podrás publicarlo después de agregar al menos un módulo con una lección.
            </span>
          ) : null}
        </label>

        <label className="block text-sm">
          <span className="font-medium text-ink">Orden (numérico)</span>
          <input
            type="number"
            min={0}
            step={1}
            value={draft.position}
            onChange={(e) => onChange({ ...draft, position: e.target.value })}
            placeholder="Automático"
            className="mt-1.5 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
          />
        </label>
      </div>

      <label className="block text-sm">
        <span className="font-medium text-ink">Descripción</span>
        <textarea
          rows={4}
          required
          minLength={20}
          value={draft.description}
          onChange={(e) => onChange({ ...draft, description: e.target.value })}
          placeholder="Explica a quién va dirigido este curso, el ritmo sugerido y qué incluye."
          className="mt-1.5 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
        />
      </label>

      <label className="block text-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-medium text-ink">Qué aprenderá (1 por línea)</span>
          <span className="text-xs text-ink-soft">Máx. 20 puntos</span>
        </div>
        <textarea
          rows={4}
          value={draft.outcomesText}
          onChange={(e) => onChange({ ...draft, outcomesText: e.target.value })}
          placeholder={"Identificar detonantes de tensión\nPracticar pausas breves durante el día"}
          className="mt-1.5 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
        />
      </label>

      <ImageUploadField
        id="lms-course-cover"
        label="Portada del curso (opcional)"
        hint="JPG, PNG o WebP (máx. 5 MB)"
        value={draft.coverImageUrl}
        onChange={(url) => onChange({ ...draft, coverImageUrl: url })}
      />
    </div>
  );
}

function ModuleForm({
  draft,
  saving,
  onChange,
  onSubmit,
  onCancel,
}: {
  draft: ModuleDraft;
  saving: boolean;
  onChange: (next: ModuleDraft) => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}) {
  return (
    <form
      onSubmit={onSubmit}
      className="space-y-3 rounded-xl border border-sage/40 bg-white p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-display text-sm font-medium text-ink">
          {draft.id ? "Editar módulo" : "Nuevo módulo"}
        </h4>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs text-ink-soft hover:text-ink"
        >
          Cancelar
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <label className="block text-sm sm:col-span-3">
          <span className="font-medium text-ink">Título del módulo</span>
          <input
            type="text"
            required
            minLength={2}
            maxLength={140}
            value={draft.title}
            onChange={(e) => onChange({ ...draft, title: e.target.value })}
            placeholder="Ej. Fundamentos y punto de partida"
            className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-ink">Orden</span>
          <input
            type="number"
            min={0}
            step={1}
            value={draft.position}
            onChange={(e) => onChange({ ...draft, position: e.target.value })}
            placeholder="Auto"
            className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
          />
        </label>
      </div>

      <label className="block text-sm">
        <span className="font-medium text-ink">Descripción corta (opcional)</span>
        <input
          type="text"
          maxLength={500}
          value={draft.description}
          onChange={(e) => onChange({ ...draft, description: e.target.value })}
          placeholder="Resumen breve del enfoque de este módulo."
          className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
        />
      </label>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-8 items-center rounded-lg bg-sage px-3.5 text-xs font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
        >
          {saving ? "Guardando…" : draft.id ? "Guardar módulo" : "Crear módulo"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs text-ink-soft hover:text-ink"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}

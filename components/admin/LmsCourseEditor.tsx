"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  addLessonResourceAction,
  adminSaveModuleAction,
  deleteCourseAction,
  deleteCourseExamAction,
  deleteLessonAction,
  deleteLessonResourceAction,
  deleteModuleAction,
  saveCourseAction,
  saveCourseExamAction,
  saveLessonAction,
  setCourseSegmentCountAction,
  toggleLessonCountsForProgressAction,
} from "@/lib/actions-lms";
import type {
  CourseDetail,
  CourseExamItem,
  CourseLessonItem,
  CourseLevel,
  CourseModuleItem,
  CourseStatus,
  ExamQuestionInput,
  LessonResourceItem,
  LessonResourceKind,
} from "@/lib/lms";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { cn } from "@/lib/utils";

type EditorTab = "temario" | "configuracion";
type UploadPhase = "idle" | "uploading" | "processing" | "error";

const MAX_VIDEO_BYTES = 300 * 1024 * 1024;
const MAX_PDF_BYTES = 25 * 1024 * 1024;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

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
  up: "m18 15-6-6-6 6",
  down: "m6 9 6 6 6-6",
  video: "M23 7l-7 5 7 5V7zM14 5H3a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z",
  pdf: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5",
  image: "M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 21",
  link: "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
  exam: "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2M9 12h6M9 16h4",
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

function stripExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  if (idx <= 0) return name.trim();
  return name.slice(0, idx).trim();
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

interface StagedResource {
  tempId: string;
  kind: LessonResourceKind;
  title: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  url?: string;
}

interface LessonDraft {
  id?: number;
  moduleId: number;
  title: string;
  summary: string;
  bodyMarkdown: string;
  videoFile: string;
  videoDurationSec: number;
  videoSizeBytes: number;
  isPreview: boolean;
  countsForProgress: boolean;
  position: number;
  resources: LessonResourceItem[];
}

interface ExamQuestionDraft {
  localId: string;
  kind: "opcion_multiple" | "abierta";
  prompt: string;
  options: string[];
  correctOptionIndex: number;
}

interface ExamDraft {
  id?: number;
  moduleId: number;
  title: string;
  instructions: string;
  passingScoreText: string;
  attachmentFile: string;
  attachmentName: string;
  attachmentMime: string;
  attachmentSizeBytes: number;
  externalUrl: string;
  questions: ExamQuestionDraft[];
}

interface SettingsDraft {
  title: string;
  plannedLessonsCount: string;
  description: string;
  level: CourseLevel;
  coverImageUrl: string;
}

function buildSettingsDraft(course: CourseDetail): SettingsDraft {
  return {
    title: course.title,
    plannedLessonsCount: String(course.plannedLessonsCount ?? 0),
    description: course.description,
    level: course.level,
    coverImageUrl: course.coverImageUrl,
  };
}

function makeLocalId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function LmsCourseEditor({ initialCourse }: { initialCourse: CourseDetail }) {
  const router = useRouter();
  const [course, setCourse] = useState<CourseDetail>(initialCourse);
  const [tab, setTab] = useState<EditorTab>("temario");
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  // Estado del curso
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Control rápido de cantidad de segmentos
  const [segmentCountInput, setSegmentCountInput] = useState(
    String(Math.max(1, initialCourse.modules.length)),
  );
  const [applyingSegmentCount, setApplyingSegmentCount] = useState(false);
  const [addingSegment, setAddingSegment] = useState(false);

  // Edición / borrado / reorden de segmentos
  const [editingModuleId, setEditingModuleId] = useState<number | null>(null);
  const [editingModuleTitle, setEditingModuleTitle] = useState("");
  const [savingModuleId, setSavingModuleId] = useState<number | null>(null);
  const [confirmDeleteModuleId, setConfirmDeleteModuleId] = useState<number | null>(null);
  const [reordering, setReordering] = useState(false);

  // Acciones rápidas sobre lecciones y exámenes
  const [togglingLessonId, setTogglingLessonId] = useState<number | null>(null);
  const [confirmDeleteLessonRowId, setConfirmDeleteLessonRowId] = useState<number | null>(null);
  const [confirmDeleteExamRowId, setConfirmDeleteExamRowId] = useState<number | null>(null);
  const [deletingRowBusy, setDeletingRowBusy] = useState(false);

  // Modal de lección
  const [lessonDraft, setLessonDraft] = useState<LessonDraft | null>(null);
  const [stagedResources, setStagedResources] = useState<StagedResource[]>([]);
  const [savingLesson, setSavingLesson] = useState(false);
  const [confirmDeleteLessonModal, setConfirmDeleteLessonModal] = useState(false);
  const [lessonError, setLessonError] = useState<string | null>(null);

  // Recursos de lección (PDF / imagen / enlace)
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);
  const [resourceTitleInput, setResourceTitleInput] = useState("");
  const [uploadingResourceKind, setUploadingResourceKind] = useState<"pdf" | "imagen" | null>(null);
  const [resourceError, setResourceError] = useState<string | null>(null);
  const [linkTitleInput, setLinkTitleInput] = useState("");
  const [linkUrlInput, setLinkUrlInput] = useState("");
  const [addingLink, setAddingLink] = useState(false);
  const [deletingResourceKey, setDeletingResourceKey] = useState<string | null>(null);

  // Video XHR
  const videoInputRef = useRef<HTMLInputElement>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const [uploadPhase, setUploadPhase] = useState<UploadPhase>("idle");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Modal de examen
  const [examDraft, setExamDraft] = useState<ExamDraft | null>(null);
  const [savingExam, setSavingExam] = useState(false);
  const [confirmDeleteExamDrawer, setConfirmDeleteExamDrawer] = useState(false);
  const [examError, setExamError] = useState<string | null>(null);
  const examFileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingExamFile, setUploadingExamFile] = useState(false);
  const [examFileError, setExamFileError] = useState<string | null>(null);

  // Configuración del curso
  const [settings, setSettings] = useState<SettingsDraft>(() => buildSettingsDraft(initialCourse));
  const [savingSettings, setSavingSettings] = useState(false);
  const [confirmDeleteCourse, setConfirmDeleteCourse] = useState(false);
  const [deletingCourse, setDeletingCourse] = useState(false);

  useEffect(() => {
    setCourse(initialCourse);
    setSettings(buildSettingsDraft(initialCourse));
    setSegmentCountInput(String(Math.max(1, initialCourse.modules.length)));
  }, [initialCourse]);

  useEffect(() => {
    return () => {
      if (xhrRef.current) {
        xhrRef.current.abort();
        xhrRef.current = null;
      }
    };
  }, []);

  const isAnyModalOpen = Boolean(lessonDraft || examDraft);

  useEffect(() => {
    if (!isAnyModalOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isAnyModalOpen]);

  useEffect(() => {
    if (!lessonDraft && !examDraft) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (lessonDraft) closeLessonModal();
      else if (examDraft) closeExamModal();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonDraft, examDraft]);

  // Totales de progreso del curso
  const allLessons = course.modules.flatMap((m) => m.lessons);
  const countableCount = allLessons.filter((l) => l.countsForProgress).length;
  const optionalCount = allLessons.length - countableCount;
  const examCount = course.modules.reduce((sum, m) => sum + m.exams.length, 0);

  function abortUpload() {
    if (xhrRef.current) {
      xhrRef.current.abort();
      xhrRef.current = null;
    }
    setUploadPhase("idle");
    setUploadProgress(0);
    setUploadError(null);
  }

  function resetLessonAuxInputs() {
    setResourceTitleInput("");
    setResourceError(null);
    setLinkTitleInput("");
    setLinkUrlInput("");
    setStagedResources([]);
    setConfirmDeleteLessonModal(false);
    setLessonError(null);
  }

  function openNewLesson(mod: CourseModuleItem) {
    abortUpload();
    resetLessonAuxInputs();
    const maxPos = mod.lessons.reduce((m, l) => Math.max(m, l.position), 0);
    setLessonDraft({
      moduleId: mod.id,
      title: "",
      summary: "",
      bodyMarkdown: "",
      videoFile: "",
      videoDurationSec: 0,
      videoSizeBytes: 0,
      isPreview: false,
      countsForProgress: true,
      position: maxPos + 10,
      resources: [],
    });
  }

  function openEditLesson(lesson: CourseLessonItem) {
    abortUpload();
    resetLessonAuxInputs();
    setLessonDraft({
      id: lesson.id,
      moduleId: lesson.moduleId,
      title: lesson.title,
      summary: lesson.summary,
      bodyMarkdown: lesson.bodyMarkdown,
      videoFile: lesson.videoFile,
      videoDurationSec: lesson.videoDurationSec,
      videoSizeBytes: lesson.videoSizeBytes,
      isPreview: lesson.isPreview,
      countsForProgress: lesson.countsForProgress,
      position: lesson.position,
      resources: [...lesson.resources],
    });
  }

  function closeLessonModal() {
    abortUpload();
    setLessonDraft(null);
    resetLessonAuxInputs();
  }

  function openNewExam(mod: CourseModuleItem) {
    setExamError(null);
    setExamFileError(null);
    setConfirmDeleteExamDrawer(false);
    setExamDraft({
      moduleId: mod.id,
      title: "",
      instructions: "",
      passingScoreText: "70",
      attachmentFile: "",
      attachmentName: "",
      attachmentMime: "",
      attachmentSizeBytes: 0,
      externalUrl: "",
      questions: [],
    });
  }

  function openEditExam(exam: CourseExamItem) {
    setExamError(null);
    setExamFileError(null);
    setConfirmDeleteExamDrawer(false);
    setExamDraft({
      id: exam.id,
      moduleId: exam.moduleId,
      title: exam.title,
      instructions: exam.instructions,
      passingScoreText: String(exam.passingScore),
      attachmentFile: exam.attachmentFile,
      attachmentName: exam.attachmentName,
      attachmentMime: exam.attachmentMime,
      attachmentSizeBytes: exam.attachmentSizeBytes,
      externalUrl: exam.externalUrl,
      questions: exam.questions.map((q) => {
        if (q.kind === "opcion_multiple") {
          const paddedOptions = [...q.options];
          while (paddedOptions.length < 3) {
            paddedOptions.push("");
          }
          return {
            localId: `q-${q.id}`,
            kind: q.kind,
            prompt: q.prompt,
            options: paddedOptions,
            correctOptionIndex:
              q.correctOptionIndex !== null &&
              q.correctOptionIndex >= 0 &&
              q.correctOptionIndex < paddedOptions.length
                ? q.correctOptionIndex
                : 0,
          };
        }
        return {
          localId: `q-${q.id}`,
          kind: q.kind,
          prompt: q.prompt,
          options: [],
          correctOptionIndex: 0,
        };
      }),
    });
  }

  function closeExamModal() {
    setExamDraft(null);
    setExamError(null);
    setExamFileError(null);
    setConfirmDeleteExamDrawer(false);
  }

  async function handleStatusChange(nextStatus: CourseStatus) {
    if (nextStatus === course.status) return;
    setUpdatingStatus(true);
    setFeedback(null);
    try {
      const res = await saveCourseAction({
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
        plannedLessonsCount: course.plannedLessonsCount,
      });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setCourse((prev) => ({ ...prev, status: nextStatus }));
      setFeedback({
        kind: "ok",
        text: nextStatus === "publicado" ? "Curso publicado" : "Curso guardado como borrador",
      });
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo cambiar el estado" });
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleApplySegmentCount(e: React.FormEvent) {
    e.preventDefault();
    const desired = Number(segmentCountInput);
    if (!Number.isInteger(desired) || desired < 1 || desired > 20) {
      setFeedback({ kind: "error", text: "Ingresa un número de segmentos entre 1 y 20" });
      return;
    }
    setApplyingSegmentCount(true);
    setFeedback(null);
    try {
      const res = await setCourseSegmentCountAction(course.id, desired);
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setFeedback({
        kind: "ok",
        text: `Segmentos ajustados a ${res.segmentCount}`,
      });
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo actualizar la cantidad de segmentos" });
    } finally {
      setApplyingSegmentCount(false);
    }
  }

  async function handleAddSegment() {
    setAddingSegment(true);
    setFeedback(null);
    const nextIndex = course.modules.length + 1;
    try {
      const res = await adminSaveModuleAction({
        courseId: course.id,
        title: `Segmento ${nextIndex}`,
      });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo agregar el segmento" });
    } finally {
      setAddingSegment(false);
    }
  }

  async function handleSaveModuleRename(mod: CourseModuleItem) {
    const title = editingModuleTitle.trim();
    if (title.length < 2) {
      setFeedback({ kind: "error", text: "El nombre del segmento debe tener al menos 2 caracteres" });
      return;
    }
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
      setFeedback({ kind: "error", text: "No se pudo renombrar el segmento" });
    } finally {
      setSavingModuleId(null);
    }
  }

  async function handleMoveModule(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= course.modules.length) return;
    setReordering(true);
    setFeedback(null);
    const reordered = [...course.modules];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);

    try {
      for (let i = 0; i < reordered.length; i++) {
        const mod = reordered[i];
        const desiredPos = (i + 1) * 10;
        if (mod.position !== desiredPos) {
          const res = await adminSaveModuleAction({
            id: mod.id,
            courseId: course.id,
            title: mod.title,
            description: mod.description,
            position: desiredPos,
          });
          if (!res.ok) {
            setFeedback({ kind: "error", text: res.error });
            setReordering(false);
            return;
          }
        }
      }
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo cambiar el orden de segmentos" });
    } finally {
      setReordering(false);
    }
  }

  async function handleDeleteModule(moduleId: number) {
    setSavingModuleId(moduleId);
    setFeedback(null);
    try {
      const res = await deleteModuleAction(moduleId);
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setConfirmDeleteModuleId(null);
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo eliminar el segmento" });
    } finally {
      setSavingModuleId(null);
    }
  }

  async function handleToggleCountsForProgress(lesson: CourseLessonItem) {
    const nextValue = !lesson.countsForProgress;
    setTogglingLessonId(lesson.id);
    setFeedback(null);
    try {
      const res = await toggleLessonCountsForProgressAction(
        lesson.id,
        course.id,
        nextValue,
      );
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo actualizar el cálculo de la lección" });
    } finally {
      setTogglingLessonId(null);
    }
  }

  async function handleMoveLesson(mod: CourseModuleItem, index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= mod.lessons.length) return;
    setReordering(true);
    setFeedback(null);
    const reordered = [...mod.lessons];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);

    try {
      for (let i = 0; i < reordered.length; i++) {
        const lesson = reordered[i];
        const desiredPos = (i + 1) * 10;
        if (lesson.position !== desiredPos) {
          const res = await saveLessonAction({
            id: lesson.id,
            courseId: course.id,
            moduleId: lesson.moduleId,
            title: lesson.title,
            summary: lesson.summary,
            bodyMarkdown: lesson.bodyMarkdown,
            videoFile: lesson.videoFile,
            videoDurationSec: lesson.videoDurationSec,
            videoSizeBytes: lesson.videoSizeBytes,
            isPreview: lesson.isPreview,
            countsForProgress: lesson.countsForProgress,
            position: desiredPos,
          });
          if (!res.ok) {
            setFeedback({ kind: "error", text: res.error });
            setReordering(false);
            return;
          }
        }
      }
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo cambiar el orden de lecciones" });
    } finally {
      setReordering(false);
    }
  }

  async function handleDeleteLessonRow(lessonId: number) {
    setDeletingRowBusy(true);
    setFeedback(null);
    try {
      const res = await deleteLessonAction(lessonId);
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setConfirmDeleteLessonRowId(null);
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo eliminar la lección" });
    } finally {
      setDeletingRowBusy(false);
    }
  }

  async function handleDeleteExamRow(examId: number) {
    setDeletingRowBusy(true);
    setFeedback(null);
    try {
      const res = await deleteCourseExamAction(examId, course.id);
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setConfirmDeleteExamRowId(null);
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo eliminar el examen" });
    } finally {
      setDeletingRowBusy(false);
    }
  }

  // Video upload via XHR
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

  // Subida de PDF o imagen de recurso de lección
  async function handleResourceFileSelect(
    kind: "pdf" | "imagen",
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = e.target.files?.[0];
    if (!file || !lessonDraft) return;
    setResourceError(null);

    const maxBytes = kind === "pdf" ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
    if (file.size > maxBytes) {
      setResourceError(
        kind === "pdf"
          ? "El PDF supera el límite de 25 MB"
          : "La imagen supera el límite de 10 MB",
      );
      if (e.target) e.target.value = "";
      return;
    }

    const chosenTitle = (
      resourceTitleInput.trim() ||
      stripExtension(file.name) ||
      (kind === "pdf" ? "Documento PDF" : "Imagen")
    ).slice(0, 160);

    setUploadingResourceKind(kind);
    try {
      const formData = new FormData();
      formData.append("kind", kind);
      formData.append("file", file);

      const res = await fetch("/api/lms/upload/resource", {
        method: "POST",
        body: formData,
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        fileName?: string;
        kind?: LessonResourceKind;
        mimeType?: string;
        sizeBytes?: number;
        error?: string;
      };

      if (!res.ok || !payload.ok || !payload.fileName) {
        setResourceError(payload.error ?? "No se pudo subir el archivo");
        return;
      }

      if (lessonDraft.id) {
        const added = await addLessonResourceAction({
          lessonId: lessonDraft.id,
          courseId: course.id,
          kind,
          title: chosenTitle,
          fileName: payload.fileName,
          mimeType: payload.mimeType ?? "",
          sizeBytes: payload.sizeBytes ?? file.size,
        });
        if (!added.ok) {
          setResourceError(added.error);
          return;
        }
        setLessonDraft((prev) =>
          prev ? { ...prev, resources: [...prev.resources, added.resource] } : prev,
        );
        router.refresh();
      } else {
        setStagedResources((prev) => [
          ...prev,
          {
            tempId: makeLocalId("res"),
            kind,
            title: chosenTitle,
            fileName: payload.fileName,
            mimeType: payload.mimeType ?? "",
            sizeBytes: payload.sizeBytes ?? file.size,
          },
        ]);
      }

      setResourceTitleInput("");
    } catch {
      setResourceError("Error de red al subir el archivo");
    } finally {
      setUploadingResourceKind(null);
      if (pdfInputRef.current) pdfInputRef.current.value = "";
      if (imgInputRef.current) imgInputRef.current.value = "";
    }
  }

  async function handleAddLinkResource() {
    if (!lessonDraft) return;
    setResourceError(null);
    const title = linkTitleInput.trim();
    const url = linkUrlInput.trim();
    if (!title) {
      setResourceError("Escribe el título del enlace");
      return;
    }
    if (!/^https?:\/\//i.test(url)) {
      setResourceError("La URL debe iniciar con https:// o http://");
      return;
    }

    if (lessonDraft.id) {
      setAddingLink(true);
      try {
        const added = await addLessonResourceAction({
          lessonId: lessonDraft.id,
          courseId: course.id,
          kind: "enlace",
          title,
          url,
        });
        if (!added.ok) {
          setResourceError(added.error);
          return;
        }
        setLessonDraft((prev) =>
          prev ? { ...prev, resources: [...prev.resources, added.resource] } : prev,
        );
        setLinkTitleInput("");
        setLinkUrlInput("");
        router.refresh();
      } catch {
        setResourceError("No se pudo agregar el enlace");
      } finally {
        setAddingLink(false);
      }
    } else {
      setStagedResources((prev) => [
        ...prev,
        {
          tempId: makeLocalId("lnk"),
          kind: "enlace",
          title,
          url,
        },
      ]);
      setLinkTitleInput("");
      setLinkUrlInput("");
    }
  }

  async function handleRemoveExistingResource(resourceId: number) {
    setDeletingResourceKey(`db-${resourceId}`);
    setResourceError(null);
    try {
      const res = await deleteLessonResourceAction(resourceId, course.id);
      if (!res.ok) {
        setResourceError(res.error);
        return;
      }
      setLessonDraft((prev) =>
        prev
          ? { ...prev, resources: prev.resources.filter((r) => r.id !== resourceId) }
          : prev,
      );
      router.refresh();
    } catch {
      setResourceError("No se pudo quitar el recurso");
    } finally {
      setDeletingResourceKey(null);
    }
  }

  function handleRemoveStagedResource(tempId: string) {
    setStagedResources((prev) => prev.filter((item) => item.tempId !== tempId));
  }

  async function handleSaveLesson(e: React.FormEvent) {
    e.preventDefault();
    if (!lessonDraft) return;
    if (uploadPhase === "uploading" || uploadPhase === "processing") return;
    setLessonError(null);

    const isNew = !lessonDraft.id;
    setSavingLesson(true);
    try {
      const res = await saveLessonAction({
        id: lessonDraft.id,
        courseId: course.id,
        moduleId: lessonDraft.moduleId,
        title: lessonDraft.title.trim(),
        summary: lessonDraft.summary.trim(),
        bodyMarkdown: lessonDraft.bodyMarkdown,
        videoFile: lessonDraft.videoFile,
        videoDurationSec: lessonDraft.videoDurationSec,
        videoSizeBytes: lessonDraft.videoSizeBytes,
        isPreview: lessonDraft.isPreview,
        countsForProgress: lessonDraft.countsForProgress,
        position: lessonDraft.position,
      });

      if (!res.ok) {
        setLessonError(res.error);
        setSavingLesson(false);
        return;
      }

      // Si es lección nueva y hay recursos temporales, guardarlos con res.id
      if (isNew && stagedResources.length > 0) {
        const failedTitles: string[] = [];
        for (const item of stagedResources) {
          const r = await addLessonResourceAction({
            lessonId: res.id,
            courseId: course.id,
            kind: item.kind,
            title: item.title,
            fileName: item.fileName,
            mimeType: item.mimeType,
            sizeBytes: item.sizeBytes,
            url: item.url,
          });
          if (!r.ok) {
            failedTitles.push(item.title);
          }
        }
        if (failedTitles.length > 0) {
          setFeedback({
            kind: "error",
            text: `Lección creada, pero fallaron estos recursos: ${failedTitles.join(", ")}`,
          });
        }
      }

      closeLessonModal();
      router.refresh();
    } catch {
      setLessonError("No se pudo guardar la lección");
    } finally {
      setSavingLesson(false);
    }
  }

  async function handleDeleteLessonFromModal() {
    if (!lessonDraft?.id) return;
    setSavingLesson(true);
    setLessonError(null);
    try {
      const res = await deleteLessonAction(lessonDraft.id);
      if (!res.ok) {
        setLessonError(res.error);
        return;
      }
      closeLessonModal();
      router.refresh();
    } catch {
      setLessonError("No se pudo eliminar la lección");
    } finally {
      setSavingLesson(false);
    }
  }

  // Subida de archivo del examen
  async function handleExamFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !examDraft) return;
    setExamFileError(null);

    if (file.size > MAX_PDF_BYTES) {
      setExamFileError("El archivo supera el límite de 25 MB");
      if (examFileInputRef.current) examFileInputRef.current.value = "";
      return;
    }

    setUploadingExamFile(true);
    try {
      const formData = new FormData();
      formData.append("kind", "any");
      formData.append("file", file);

      const res = await fetch("/api/lms/upload/resource", {
        method: "POST",
        body: formData,
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        fileName?: string;
        mimeType?: string;
        sizeBytes?: number;
        originalName?: string;
        error?: string;
      };

      if (!res.ok || !payload.ok || !payload.fileName) {
        setExamFileError(payload.error ?? "No se pudo subir el archivo");
        return;
      }

      setExamDraft((prev) =>
        prev
          ? {
              ...prev,
              attachmentFile: payload.fileName ?? "",
              attachmentName: payload.originalName || file.name,
              attachmentMime: payload.mimeType ?? "",
              attachmentSizeBytes: payload.sizeBytes ?? file.size,
            }
          : prev,
      );
    } catch {
      setExamFileError("Error de red al subir el archivo");
    } finally {
      setUploadingExamFile(false);
      if (examFileInputRef.current) examFileInputRef.current.value = "";
    }
  }

  // Manipulación de preguntas del examen
  function addExamQuestion(kind: "opcion_multiple" | "abierta") {
    setExamDraft((prev) => {
      if (!prev) return prev;
      const newQ: ExamQuestionDraft =
        kind === "opcion_multiple"
          ? {
              localId: makeLocalId("q"),
              kind,
              prompt: "",
              options: ["", "", ""],
              correctOptionIndex: 0,
            }
          : {
              localId: makeLocalId("q"),
              kind,
              prompt: "",
              options: [],
              correctOptionIndex: 0,
            };
      return { ...prev, questions: [...prev.questions, newQ] };
    });
  }

  function moveExamQuestion(index: number, direction: -1 | 1) {
    setExamDraft((prev) => {
      if (!prev) return prev;
      const target = index + direction;
      if (target < 0 || target >= prev.questions.length) return prev;
      const next = [...prev.questions];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return { ...prev, questions: next };
    });
  }

  function removeExamQuestion(localId: string) {
    setExamDraft((prev) =>
      prev
        ? { ...prev, questions: prev.questions.filter((q) => q.localId !== localId) }
        : prev,
    );
  }

  function updateExamQuestion(
    localId: string,
    updater: (q: ExamQuestionDraft) => ExamQuestionDraft,
  ) {
    setExamDraft((prev) =>
      prev
        ? {
            ...prev,
            questions: prev.questions.map((q) => (q.localId === localId ? updater(q) : q)),
          }
        : prev,
    );
  }

  async function handleSaveExam(e: React.FormEvent) {
    e.preventDefault();
    if (!examDraft) return;
    setExamError(null);

    const trimmedScore = examDraft.passingScoreText.trim();
    if (trimmedScore === "") {
      setExamError("Escribe la calificación mínima (0 a 100).");
      return;
    }

    const parsedScore = Number(trimmedScore);
    if (!Number.isInteger(parsedScore) || parsedScore < 0 || parsedScore > 100) {
      setExamError("Escribe la calificación mínima (0 a 100).");
      return;
    }

    const questionsPayload: ExamQuestionInput[] = [];
    for (let idx = 0; idx < examDraft.questions.length; idx++) {
      const q = examDraft.questions[idx];
      if (q.kind === "opcion_multiple") {
        const nonEmptyEntries = q.options
          .map((opt, origIdx) => ({ text: opt.trim(), origIdx }))
          .filter((entry) => entry.text.length > 0);
        if (nonEmptyEntries.length < 3) {
          setExamError(`La pregunta ${idx + 1} necesita al menos 3 opciones.`);
          return;
        }
        const mappedCorrect = nonEmptyEntries.findIndex(
          (entry) => entry.origIdx === q.correctOptionIndex,
        );
        questionsPayload.push({
          kind: "opcion_multiple",
          prompt: q.prompt.trim(),
          options: nonEmptyEntries.map((entry) => entry.text),
          correctOptionIndex: mappedCorrect >= 0 ? mappedCorrect : 0,
        });
      } else {
        questionsPayload.push({
          kind: "abierta",
          prompt: q.prompt.trim(),
        });
      }
    }

    setSavingExam(true);
    try {
      const res = await saveCourseExamAction({
        id: examDraft.id,
        courseId: course.id,
        moduleId: examDraft.moduleId,
        title: examDraft.title.trim(),
        instructions: examDraft.instructions.trim(),
        passingScore: parsedScore,
        attachmentFile: examDraft.attachmentFile,
        attachmentName: examDraft.attachmentName,
        attachmentMime: examDraft.attachmentMime,
        attachmentSizeBytes: examDraft.attachmentSizeBytes,
        externalUrl: examDraft.externalUrl.trim(),
        questions: questionsPayload,
      });

      if (!res.ok) {
        setExamError(res.error);
        return;
      }
      closeExamModal();
      router.refresh();
    } catch {
      setExamError("No se pudo guardar el examen");
    } finally {
      setSavingExam(false);
    }
  }

  async function handleDeleteExamFromDrawer() {
    if (!examDraft?.id) return;
    setSavingExam(true);
    setExamError(null);
    try {
      const res = await deleteCourseExamAction(examDraft.id, course.id);
      if (!res.ok) {
        setExamError(res.error);
        return;
      }
      closeExamModal();
      router.refresh();
    } catch {
      setExamError("No se pudo eliminar el examen");
    } finally {
      setSavingExam(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const parsedPlanned = Number(settings.plannedLessonsCount);
    if (!Number.isInteger(parsedPlanned) || parsedPlanned < 0 || parsedPlanned > 500) {
      setFeedback({
        kind: "error",
        text: "La cantidad de lecciones planeadas debe ser un entero entre 0 y 500",
      });
      return;
    }

    setSavingSettings(true);
    try {
      const res = await saveCourseAction({
        id: course.id,
        title: settings.title.trim(),
        subtitle: course.subtitle,
        description: settings.description.trim(),
        outcomes: course.outcomes,
        level: settings.level,
        priceMxn: course.priceMxn,
        coverImageUrl: settings.coverImageUrl.trim(),
        status: course.status,
        position: course.position,
        plannedLessonsCount: parsedPlanned,
      });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setFeedback({ kind: "ok", text: "Configuración guardada" });
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "No se pudo guardar la configuración" });
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleDeleteCourse() {
    setDeletingCourse(true);
    setFeedback(null);
    try {
      const res = await deleteCourseAction(course.id);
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

  const isUploadingVideo = uploadPhase === "uploading" || uploadPhase === "processing";

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <header className="flex flex-col gap-3 border-b border-ink/10 pb-4">
        <div>
          <Link
            href="/admin/lms/cursos"
            className="no-underline inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-sm text-ink-soft transition-colors hover:bg-white hover:text-ink"
          >
            <Icon name="back" />
            <span>Cursos</span>
          </Link>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <h1 className="min-w-0 font-display text-xl font-medium leading-snug text-ink sm:text-2xl lg:truncate">
            {course.title}
          </h1>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {course.status === "borrador" ? (
              <>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-ink-soft">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-ink/25" aria-hidden="true" />
                  Borrador
                </span>
                <button
                  type="button"
                  disabled={updatingStatus}
                  onClick={() => handleStatusChange("publicado")}
                  className="inline-flex h-9 items-center whitespace-nowrap rounded-lg bg-sage px-3.5 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
                >
                  Publicar curso
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => handleStatusChange("borrador")}
                className="inline-flex h-9 items-center whitespace-nowrap rounded-lg border border-ink/15 bg-white px-3.5 text-sm text-ink-soft transition-colors hover:border-ink/30 hover:text-ink disabled:opacity-60"
              >
                Guardar como borrador
              </button>
            )}

            <div
              role="tablist"
              aria-label="Secciones del editor"
              className="inline-flex shrink-0 rounded-lg border border-ink/10 bg-white p-1"
            >
              {(
                [
                  { id: "temario", label: "Temario y exámenes" },
                  { id: "configuracion", label: "Configuración" },
                ] as const
              ).map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setTab(item.id);
                      setFeedback(null);
                    }}
                    className={cn(
                      "inline-flex h-8 items-center whitespace-nowrap rounded-md px-3 text-sm transition-colors",
                      active ? "bg-mist font-medium text-ink" : "text-ink-soft hover:text-ink",
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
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

      {/* Pestaña: Temario y exámenes */}
      {tab === "temario" ? (
        <div className="space-y-6">
          {/* Barra superior compacta de resumen y segmentos */}
          <div className="flex flex-col gap-4 rounded-xl border border-ink/10 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs tabular-nums text-ink-soft">
              <span>
                <strong className="font-medium text-ink">{course.modules.length}</strong>{" "}
                {course.modules.length === 1 ? "segmento" : "segmentos"}
              </span>
              <span>
                <strong className="font-medium text-ink">{countableCount}</strong>{" "}
                {countableCount === 1 ? "lección para %" : "lecciones para %"}
              </span>
              <span>
                <strong className="font-medium text-ink">{optionalCount}</strong>{" "}
                {optionalCount === 1 ? "opcional" : "opcionales"}
              </span>
              <span>
                <strong className="font-medium text-ink">{examCount}</strong>{" "}
                {examCount === 1 ? "examen" : "exámenes"}
              </span>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <form
                onSubmit={handleApplySegmentCount}
                className="flex flex-wrap items-center gap-2"
              >
                <label className="inline-flex items-center gap-2 text-xs text-ink-soft">
                  <span>Segmentos</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    step={1}
                    value={segmentCountInput}
                    onChange={(e) => setSegmentCountInput(e.target.value)}
                    className="h-9 w-16 rounded-lg border border-ink/15 bg-white px-2 text-center text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  disabled={applyingSegmentCount}
                  className="inline-flex h-9 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-sand disabled:opacity-60"
                >
                  {applyingSegmentCount ? "Aplicando…" : "Aplicar"}
                </button>
              </form>

              <button
                type="button"
                disabled={addingSegment}
                onClick={handleAddSegment}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-sage px-3 text-xs font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
              >
                <Icon name="plus" />
                <span>{addingSegment ? "Agregando…" : "Agregar segmento"}</span>
              </button>
            </div>
          </div>

          {/* Lista de segmentos */}
          {course.modules.length === 0 ? (
            <div className="rounded-xl border border-ink/10 bg-white px-6 py-10 text-center">
              <p className="text-sm text-ink-soft">Sin segmentos todavía</p>
              <button
                type="button"
                disabled={addingSegment}
                onClick={handleAddSegment}
                className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
              >
                <Icon name="plus" />
                <span>Agregar segmento</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {course.modules.map((mod, modIndex) => {
                const isRenaming = editingModuleId === mod.id;
                const isConfirmingDelete = confirmDeleteModuleId === mod.id;
                const isBusy = savingModuleId === mod.id;
                const segCountable = mod.lessons.filter((l) => l.countsForProgress).length;
                const segWeight =
                  countableCount > 0 ? Math.round((segCountable / countableCount) * 100) : 0;
                const hasContent = mod.lessons.length > 0 || mod.exams.length > 0;

                return (
                  <section
                    key={mod.id}
                    className={cn(
                      "overflow-hidden rounded-xl border border-ink/10 bg-white border-l-2",
                      hasContent ? "border-l-sage" : "border-l-ink/15",
                    )}
                  >
                    {/* Cabecera del segmento */}
                    <div className="flex flex-col gap-3 border-b border-ink/10 px-6 py-4 md:flex-row md:items-center md:justify-between">
                      {isRenaming ? (
                        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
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
                            className="h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none sm:flex-1"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSaveModuleRename(mod)}
                              className="inline-flex h-9 items-center rounded-lg bg-sage px-3 text-xs font-medium text-white hover:bg-sage-dark disabled:opacity-60"
                            >
                              Guardar
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingModuleId(null)}
                              className="inline-flex h-9 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs text-ink-soft hover:text-ink"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex min-w-0 items-start gap-3">
                            <span
                              className={cn(
                                "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full",
                                hasContent ? "bg-sage" : "bg-ink/20",
                              )}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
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
                                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-soft transition-colors hover:bg-sand hover:text-ink"
                                >
                                  <Icon name="pencil" />
                                </button>
                              </div>
                              <p className="mt-0.5 text-xs tabular-nums text-ink-soft">
                                {segWeight}% del curso · {segCountable}{" "}
                                {segCountable === 1
                                  ? "lección contable"
                                  : "lecciones contables"}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={reordering || modIndex === 0}
                              onClick={() => handleMoveModule(modIndex, -1)}
                              aria-label={`Subir ${mod.title}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-sand hover:text-ink disabled:opacity-35"
                            >
                              <Icon name="up" />
                            </button>
                            <button
                              type="button"
                              disabled={reordering || modIndex === course.modules.length - 1}
                              onClick={() => handleMoveModule(modIndex, 1)}
                              aria-label={`Bajar ${mod.title}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-sand hover:text-ink disabled:opacity-35"
                            >
                              <Icon name="down" />
                            </button>

                            {isConfirmingDelete ? (
                              <div className="ml-2 flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleDeleteModule(mod.id)}
                                  className="inline-flex h-8 items-center rounded-lg border border-terracotta/40 bg-terracotta/15 px-3 text-xs font-medium text-ink hover:bg-terracotta/25 disabled:opacity-60"
                                >
                                  Confirmar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteModuleId(null)}
                                  className="inline-flex h-8 items-center rounded-lg border border-ink/15 bg-white px-2 text-xs text-ink-soft hover:text-ink"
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
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-sand hover:text-terracotta-dark"
                              >
                                <Icon name="trash" />
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    {/* Lista de lecciones del segmento */}
                    {mod.lessons.length > 0 ? (
                      <ul className="divide-y divide-ink/10">
                        {mod.lessons.map((lesson, lIdx) => {
                          const pdfCount = lesson.resources.filter((r) => r.kind === "pdf").length;
                          const imgCount = lesson.resources.filter(
                            (r) => r.kind === "imagen",
                          ).length;
                          const linkCount = lesson.resources.filter(
                            (r) => r.kind === "enlace",
                          ).length;
                          const isConfirmingDel = confirmDeleteLessonRowId === lesson.id;

                          return (
                            <li
                              key={lesson.id}
                              className="flex flex-col gap-3 px-6 py-3 md:flex-row md:items-center md:justify-between"
                            >
                              <div className="flex min-w-0 flex-1 items-start gap-3 md:items-center">
                                <label
                                  title="Cuenta para el porcentaje del curso"
                                  className="mt-0.5 inline-flex shrink-0 cursor-pointer items-center gap-2 text-xs text-ink-soft md:mt-0"
                                >
                                  <input
                                    type="checkbox"
                                    checked={lesson.countsForProgress}
                                    disabled={togglingLessonId === lesson.id}
                                    onChange={() => handleToggleCountsForProgress(lesson)}
                                    className="h-4 w-4 rounded border-ink/25 accent-sage"
                                  />
                                  <span className="hidden whitespace-nowrap sm:inline">
                                    Cuenta para %
                                  </span>
                                </label>

                                <div className="min-w-0 flex-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditLesson(lesson)}
                                    className="truncate text-left text-sm font-medium text-ink transition-colors hover:text-sage"
                                  >
                                    {lesson.title}
                                  </button>

                                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs tabular-nums text-ink-soft">
                                    {!lesson.countsForProgress ? (
                                      <span>Opcional</span>
                                    ) : null}
                                    {lesson.videoFile ? (
                                      <span className="inline-flex items-center gap-1">
                                        <Icon name="video" />
                                        <span>Video {formatClock(lesson.videoDurationSec)}</span>
                                      </span>
                                    ) : null}
                                    {pdfCount > 0 ? (
                                      <span className="inline-flex items-center gap-1">
                                        <Icon name="pdf" />
                                        <span>{pdfCount} PDF</span>
                                      </span>
                                    ) : null}
                                    {imgCount > 0 ? (
                                      <span className="inline-flex items-center gap-1">
                                        <Icon name="image" />
                                        <span>{imgCount} img</span>
                                      </span>
                                    ) : null}
                                    {linkCount > 0 ? (
                                      <span className="inline-flex items-center gap-1">
                                        <Icon name="link" />
                                        <span>
                                          {linkCount} {linkCount === 1 ? "enlace" : "enlaces"}
                                        </span>
                                      </span>
                                    ) : null}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 pl-7 md:pl-0">
                                <button
                                  type="button"
                                  onClick={() => openEditLesson(lesson)}
                                  className="inline-flex h-8 items-center rounded-lg px-2 text-xs font-medium text-ink-soft transition-colors hover:bg-sand hover:text-ink"
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  disabled={reordering || lIdx === 0}
                                  onClick={() => handleMoveLesson(mod, lIdx, -1)}
                                  aria-label={`Subir ${lesson.title}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-sand hover:text-ink disabled:opacity-35"
                                >
                                  <Icon name="up" />
                                </button>
                                <button
                                  type="button"
                                  disabled={reordering || lIdx === mod.lessons.length - 1}
                                  onClick={() => handleMoveLesson(mod, lIdx, 1)}
                                  aria-label={`Bajar ${lesson.title}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-sand hover:text-ink disabled:opacity-35"
                                >
                                  <Icon name="down" />
                                </button>
                                {isConfirmingDel ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={deletingRowBusy}
                                      onClick={() => handleDeleteLessonRow(lesson.id)}
                                      className="inline-flex h-8 items-center rounded-lg border border-terracotta/40 bg-terracotta/15 px-2 text-xs font-medium text-ink hover:bg-terracotta/25 disabled:opacity-60"
                                    >
                                      Confirmar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteLessonRowId(null)}
                                      className="inline-flex h-8 items-center rounded-lg px-2 text-xs text-ink-soft hover:text-ink"
                                    >
                                      Cancelar
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteLessonRowId(lesson.id)}
                                    aria-label={`Eliminar ${lesson.title}`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-sand hover:text-terracotta-dark"
                                  >
                                    <Icon name="trash" />
                                  </button>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}

                    {/* Bloque de exámenes al cierre del segmento */}
                    {mod.exams.length > 0 ? (
                      <div className="border-t border-ink/10 bg-sand/30">
                        <div className="px-6 pt-3 pb-1 text-xs font-medium text-ink-soft">
                          Exámenes del segmento
                        </div>
                        <ul className="divide-y divide-ink/10">
                          {mod.exams.map((exam) => {
                            const mcCount = exam.questions.filter(
                              (q) => q.kind === "opcion_multiple",
                            ).length;
                            const openCount = exam.questions.filter(
                              (q) => q.kind === "abierta",
                            ).length;
                            const isConfirmingDel = confirmDeleteExamRowId === exam.id;

                            return (
                              <li
                                key={exam.id}
                                className="flex flex-col gap-3 px-6 py-3 md:flex-row md:items-center md:justify-between"
                              >
                                <div className="flex min-w-0 items-start gap-3">
                                  <Icon name="exam" className="mt-0.5 text-sage" />
                                  <div className="min-w-0">
                                    <button
                                      type="button"
                                      onClick={() => openEditExam(exam)}
                                      className="truncate text-left text-sm font-medium text-ink transition-colors hover:text-sage"
                                    >
                                      {exam.title}
                                    </button>
                                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs tabular-nums text-ink-soft">
                                      {mcCount > 0 ? (
                                        <span>{mcCount} opción múltiple</span>
                                      ) : null}
                                      {openCount > 0 ? (
                                        <span>
                                          {openCount}{" "}
                                          {openCount === 1 ? "abierta" : "abiertas"}
                                        </span>
                                      ) : null}
                                      {exam.attachmentFile ? <span>PDF</span> : null}
                                      {exam.externalUrl ? <span>Enlace</span> : null}
                                      <span>Mínima {exam.passingScore}%</span>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 pl-7 md:pl-0">
                                  <button
                                    type="button"
                                    onClick={() => openEditExam(exam)}
                                    className="inline-flex h-8 items-center rounded-lg px-2 text-xs font-medium text-ink-soft transition-colors hover:bg-white hover:text-ink"
                                  >
                                    Editar
                                  </button>
                                  {isConfirmingDel ? (
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={deletingRowBusy}
                                        onClick={() => handleDeleteExamRow(exam.id)}
                                        className="inline-flex h-8 items-center rounded-lg border border-terracotta/40 bg-terracotta/15 px-2 text-xs font-medium text-ink hover:bg-terracotta/25 disabled:opacity-60"
                                      >
                                        Confirmar
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteExamRowId(null)}
                                        className="inline-flex h-8 items-center rounded-lg px-2 text-xs text-ink-soft hover:text-ink"
                                      >
                                        Cancelar
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteExamRowId(exam.id)}
                                      aria-label={`Eliminar ${exam.title}`}
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-white hover:text-terracotta-dark"
                                    >
                                      <Icon name="trash" />
                                    </button>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ) : null}

                    {/* Pie del segmento */}
                    <div className="flex flex-wrap items-center gap-2 border-t border-ink/10 px-6 py-3">
                      <button
                        type="button"
                        onClick={() => openNewLesson(mod)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-sand"
                      >
                        <Icon name="plus" />
                        <span>Agregar lección</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openNewExam(mod)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink-soft transition-colors hover:bg-sand hover:text-ink"
                      >
                        <Icon name="plus" />
                        <span>Agregar examen</span>
                      </button>
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Pestaña: Configuración */
        <div className="space-y-6">
          <form
            onSubmit={handleSaveSettings}
            className="rounded-xl border border-ink/10 bg-white p-6"
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <label className="block space-y-2 md:col-span-2">
                <span className="text-sm font-medium text-ink">
                  Nombre del curso
                </span>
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

              <label className="block space-y-2">
                <span className="text-sm font-medium text-ink">
                  Cantidad de lecciones planeadas
                </span>
                <input
                  type="number"
                  required
                  min={0}
                  max={500}
                  step={1}
                  value={settings.plannedLessonsCount}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, plannedLessonsCount: e.target.value }))
                  }
                  className="h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
                />
              </label>

              <label className="block space-y-2">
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

              <label className="block space-y-2 md:col-span-2">
                <span className="text-sm font-medium text-ink">Descripción</span>
                <textarea
                  rows={5}
                  value={settings.description}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, description: e.target.value }))
                  }
                  className="w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink focus:border-sage focus:outline-none"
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

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-ink/10 pt-5">
              {course.status === "borrador" ? (
                <button
                  type="button"
                  disabled={updatingStatus || savingSettings}
                  onClick={() => handleStatusChange("publicado")}
                  className="inline-flex h-10 items-center rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink-soft transition-colors hover:border-ink/30 hover:text-ink disabled:opacity-60"
                >
                  Publicar curso
                </button>
              ) : (
                <button
                  type="button"
                  disabled={updatingStatus || savingSettings}
                  onClick={() => handleStatusChange("borrador")}
                  className="inline-flex h-10 items-center rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink-soft transition-colors hover:border-ink/30 hover:text-ink disabled:opacity-60"
                >
                  Guardar como borrador
                </button>
              )}
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex h-10 items-center rounded-lg bg-sage px-4 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
              >
                {savingSettings ? "Guardando…" : "Guardar configuración"}
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-ink/10 pt-5">
            <span className="text-sm text-ink-soft">
              Eliminar este curso y todo su contenido
            </span>
            {confirmDeleteCourse ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={deletingCourse}
                  onClick={handleDeleteCourse}
                  className="inline-flex h-9 items-center rounded-lg border border-terracotta/40 bg-terracotta/15 px-4 text-sm font-medium text-ink hover:bg-terracotta/25 disabled:opacity-60"
                >
                  {deletingCourse ? "Eliminando…" : "Confirmar eliminación"}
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
                Eliminar curso
              </button>
            )}
          </div>
        </div>
      )}

      {/* Modal de Lección */}
      {lessonDraft ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lesson-modal-title"
        >
          <div
            className="fixed inset-0 bg-ink/40"
            onClick={closeLessonModal}
            aria-hidden="true"
          />

          <div className="relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl sm:max-h-[calc(100dvh-3rem)]">
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-ink/10 px-5 py-4 sm:px-8 sm:py-5">
              <div className="min-w-0 space-y-1">
                <h2
                  id="lesson-modal-title"
                  className="font-display text-xl font-medium text-ink"
                >
                  {lessonDraft.id ? "Editar lección" : "Agregar lección"}
                </h2>
                <p className="text-sm text-ink-soft">
                  Configura el video, las instrucciones y los materiales descargables de esta lección
                </p>
              </div>
              <button
                type="button"
                onClick={closeLessonModal}
                aria-label="Cerrar"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-sand hover:text-ink"
              >
                <Icon name="close" />
              </button>
            </div>

            <form
              onSubmit={handleSaveLesson}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="min-h-0 flex-1 space-y-8 overflow-y-auto overscroll-contain px-5 py-6 sm:px-8">
                {/* 1. Datos generales */}
                <section className="space-y-4">
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-medium text-ink">
                      Datos generales
                    </h3>
                    <p className="text-xs text-ink-soft">
                      Nombre visible para los alumnos y segmento al que pertenece
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block space-y-2">
                      <span className="block text-sm font-medium text-ink">
                        Título
                      </span>
                      <input
                        type="text"
                        required
                        minLength={3}
                        maxLength={140}
                        value={lessonDraft.title}
                        onChange={(e) =>
                          setLessonDraft((prev) =>
                            prev ? { ...prev, title: e.target.value } : prev,
                          )
                        }
                        placeholder="Nombre de la lección"
                        className="h-11 w-full rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                      />
                    </label>

                    <label className="block space-y-2">
                      <span className="block text-sm font-medium text-ink">
                        Segmento asignado
                      </span>
                      <select
                        value={lessonDraft.moduleId}
                        onChange={(e) =>
                          setLessonDraft((prev) =>
                            prev ? { ...prev, moduleId: Number(e.target.value) } : prev,
                          )
                        }
                        className="h-11 w-full rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink focus:border-sage focus:outline-none"
                      >
                        {course.modules.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-ink/10 px-4 py-3">
                    <span className="text-sm text-ink">
                      Cuenta para el porcentaje del curso
                    </span>
                    <input
                      type="checkbox"
                      checked={lessonDraft.countsForProgress}
                      onChange={(e) =>
                        setLessonDraft((prev) =>
                          prev ? { ...prev, countsForProgress: e.target.checked } : prev,
                        )
                      }
                      className="h-4 w-4 rounded border-ink/25 accent-sage"
                    />
                  </label>
                </section>

                {/* 2. Contenido e instrucciones */}
                <section className="space-y-4 border-t border-ink/10 pt-8">
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-medium text-ink">
                      Contenido e instrucciones
                    </h3>
                    <p className="text-xs text-ink-soft">
                      Resumen breve e indicaciones visibles junto a la lección
                    </p>
                  </div>

                  <label className="block space-y-2">
                    <span className="block text-sm font-medium text-ink">
                      Descripción breve
                    </span>
                    <input
                      type="text"
                      maxLength={400}
                      value={lessonDraft.summary}
                      onChange={(e) =>
                        setLessonDraft((prev) =>
                          prev ? { ...prev, summary: e.target.value } : prev,
                        )
                      }
                      placeholder="Opcional"
                      className="h-11 w-full rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-2">
                    <span className="block text-sm font-medium text-ink">
                      Instrucciones y notas
                    </span>
                    <textarea
                      rows={4}
                      value={lessonDraft.bodyMarkdown}
                      onChange={(e) =>
                        setLessonDraft((prev) =>
                          prev ? { ...prev, bodyMarkdown: e.target.value } : prev,
                        )
                      }
                      placeholder="Indicaciones o puntos clave para el alumno"
                      className="w-full rounded-lg border border-ink/15 bg-white px-4 py-3 text-sm leading-relaxed text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                    />
                  </label>
                </section>

                {/* 3. Video de la lección */}
                <section className="space-y-4 border-t border-ink/10 pt-8">
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-medium text-ink">
                      Video de la lección
                    </h3>
                    <p className="text-xs text-ink-soft">
                      MP4 o WebM, máximo 300 MB. Reproducción sin descarga para alumnos
                    </p>
                  </div>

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
                          <span className="tabular-nums">
                            {uploadPhase === "processing"
                              ? "Procesando video…"
                              : `Subiendo ${uploadProgress}%`}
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
                          controlsList="nodownload"
                          disablePictureInPicture
                          preload="metadata"
                          poster={course.coverImageUrl || undefined}
                          className="aspect-video w-full rounded-lg bg-[#0f1512]"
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
                              className="inline-flex h-9 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-sand"
                            >
                              Reemplazar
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
                              className="inline-flex h-9 items-center rounded-lg px-2 text-xs text-ink-soft transition-colors hover:bg-sand hover:text-terracotta-dark"
                            >
                              Quitar video
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-3 py-4 text-center">
                        <Icon name="upload" className="text-ink-soft" />
                        <p className="text-xs text-ink-soft">
                          MP4 o WebM, máximo 300 MB. Sin descarga para alumnos
                        </p>
                        <button
                          type="button"
                          onClick={() => videoInputRef.current?.click()}
                          className="inline-flex h-9 items-center rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-sand"
                        >
                          Subir video
                        </button>
                      </div>
                    )}

                    {uploadError ? (
                      <p role="alert" className="mt-2 text-xs text-terracotta-dark">
                        {uploadError}
                      </p>
                    ) : null}
                  </div>
                </section>

                {/* 4. Archivos descargables y enlaces */}
                <section className="space-y-4 border-t border-ink/10 pt-8">
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-medium text-ink">
                      Archivos descargables y enlaces
                    </h3>
                    <p className="text-xs text-ink-soft">
                      Material de apoyo descargable (PDF o imagen) y enlaces externos
                    </p>
                  </div>

                  <div className="space-y-3 rounded-xl border border-ink/10 bg-sand/30 p-4">
                    <label className="block space-y-2">
                      <span className="block text-sm font-medium text-ink">
                        Título del archivo
                      </span>
                      <input
                        type="text"
                        maxLength={160}
                        value={resourceTitleInput}
                        onChange={(e) => setResourceTitleInput(e.target.value)}
                        placeholder="Opcional, usa el nombre del archivo por defecto"
                        className="h-11 w-full rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                      />
                    </label>

                    <input
                      ref={pdfInputRef}
                      type="file"
                      accept="application/pdf,.pdf"
                      onChange={(e) => handleResourceFileSelect("pdf", e)}
                      className="sr-only"
                      tabIndex={-1}
                    />
                    <input
                      ref={imgInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => handleResourceFileSelect("imagen", e)}
                      className="sr-only"
                      tabIndex={-1}
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={uploadingResourceKind !== null}
                        onClick={() => pdfInputRef.current?.click()}
                        className="inline-flex h-9 items-center gap-2 rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-sand disabled:opacity-60"
                      >
                        <Icon name="pdf" />
                        <span>
                          {uploadingResourceKind === "pdf"
                            ? "Subiendo PDF…"
                            : "PDF (máx. 25 MB)"}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={uploadingResourceKind !== null}
                        onClick={() => imgInputRef.current?.click()}
                        className="inline-flex h-9 items-center gap-2 rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-sand disabled:opacity-60"
                      >
                        <Icon name="image" />
                        <span>
                          {uploadingResourceKind === "imagen"
                            ? "Subiendo imagen…"
                            : "Imagen (máx. 10 MB)"}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Enlaces externos */}
                  <div className="space-y-3 rounded-xl border border-ink/10 bg-sand/30 p-4">
                    <span className="block text-sm font-medium text-ink">
                      Enlaces externos
                    </span>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        maxLength={160}
                        value={linkTitleInput}
                        onChange={(e) => setLinkTitleInput(e.target.value)}
                        placeholder="Título del enlace"
                        aria-label="Título del enlace"
                        className="h-11 w-full rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                      />
                      <input
                        type="url"
                        maxLength={2000}
                        value={linkUrlInput}
                        onChange={(e) => setLinkUrlInput(e.target.value)}
                        placeholder="https://..."
                        aria-label="URL del enlace"
                        className="h-11 w-full rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={addingLink}
                      onClick={handleAddLinkResource}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-sand disabled:opacity-60"
                    >
                      <Icon name="plus" />
                      <span>{addingLink ? "Añadiendo…" : "Añadir enlace"}</span>
                    </button>
                  </div>

                  {resourceError ? (
                    <p role="alert" className="text-xs text-terracotta-dark">
                      {resourceError}
                    </p>
                  ) : null}

                  {/* Lista combinada de recursos guardados y temporales */}
                  {lessonDraft.resources.length > 0 || stagedResources.length > 0 ? (
                    <ul className="divide-y divide-ink/10 rounded-xl border border-ink/10 bg-white">
                      {lessonDraft.resources.map((res) => {
                        const iconName =
                          res.kind === "pdf"
                            ? "pdf"
                            : res.kind === "imagen"
                              ? "image"
                              : "link";
                        const busy = deletingResourceKey === `db-${res.id}`;
                        return (
                          <li
                            key={`db-${res.id}`}
                            className="flex items-center justify-between gap-3 px-4 py-3"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <Icon name={iconName} className="text-ink-soft" />
                              <div className="min-w-0">
                                <p className="truncate text-sm text-ink">{res.title}</p>
                                <p className="truncate text-xs tabular-nums text-ink-soft">
                                  {res.kind === "enlace"
                                    ? res.url
                                    : formatBytes(res.sizeBytes)}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRemoveExistingResource(res.id)}
                              className="inline-flex h-8 shrink-0 items-center rounded-lg px-2 text-xs text-ink-soft transition-colors hover:bg-sand hover:text-terracotta-dark disabled:opacity-60"
                            >
                              Quitar
                            </button>
                          </li>
                        );
                      })}

                      {stagedResources.map((res) => {
                        const iconName =
                          res.kind === "pdf"
                            ? "pdf"
                            : res.kind === "imagen"
                              ? "image"
                              : "link";
                        return (
                          <li
                            key={res.tempId}
                            className="flex items-center justify-between gap-3 px-4 py-3"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <Icon name={iconName} className="text-ink-soft" />
                              <div className="min-w-0">
                                <p className="truncate text-sm text-ink">{res.title}</p>
                                <p className="truncate text-xs tabular-nums text-ink-soft">
                                  {res.kind === "enlace"
                                    ? res.url
                                    : formatBytes(res.sizeBytes ?? 0)}{" "}
                                  · Pendiente de guardar
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveStagedResource(res.tempId)}
                              className="inline-flex h-8 shrink-0 items-center rounded-lg px-2 text-xs text-ink-soft transition-colors hover:bg-sand hover:text-terracotta-dark"
                            >
                              Quitar
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                </section>

                {lessonError ? (
                  <p
                    role="alert"
                    className="rounded-xl border border-terracotta/40 bg-terracotta/10 px-4 py-3 text-sm text-ink"
                  >
                    {lessonError}
                  </p>
                ) : null}
              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-ink/10 bg-white px-5 py-4 sm:px-8">
                <div>
                  {lessonDraft.id ? (
                    confirmDeleteLessonModal ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={savingLesson}
                          onClick={handleDeleteLessonFromModal}
                          className="inline-flex h-10 items-center rounded-lg border border-terracotta/40 bg-terracotta/15 px-3 text-xs font-medium text-ink transition-colors hover:bg-terracotta/25 disabled:opacity-60"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteLessonModal(false)}
                          className="inline-flex h-10 items-center rounded-lg px-3 text-xs text-ink-soft transition-colors hover:text-ink"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteLessonModal(true)}
                        className="inline-flex h-10 items-center rounded-lg px-3 text-sm text-ink-soft transition-colors hover:text-terracotta-dark"
                      >
                        Eliminar
                      </button>
                    )
                  ) : null}
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={closeLessonModal}
                    className="inline-flex h-11 items-center rounded-lg border border-ink/15 bg-white px-4 text-sm font-medium text-ink-soft transition-colors hover:bg-sand hover:text-ink"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingLesson || isUploadingVideo || uploadingResourceKind !== null}
                    className="inline-flex h-11 items-center rounded-lg bg-sage px-5 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
                  >
                    {savingLesson ? "Guardando…" : "Guardar lección"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Modal de Examen / Prueba */}
      {examDraft ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exam-modal-title"
        >
          <div
            className="fixed inset-0 bg-ink/40"
            onClick={closeExamModal}
            aria-hidden="true"
          />

          <div className="relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl sm:max-h-[calc(100dvh-3rem)]">
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-ink/10 px-5 py-4 sm:px-8 sm:py-5">
              <div className="min-w-0 space-y-1">
                <h2
                  id="exam-modal-title"
                  className="font-display text-xl font-medium text-ink"
                >
                  {examDraft.id ? "Editar examen" : "Agregar examen"}
                </h2>
                <p className="text-sm text-ink-soft">
                  Configura las preguntas, la calificación mínima y los recursos de esta evaluación
                </p>
              </div>
              <button
                type="button"
                onClick={closeExamModal}
                aria-label="Cerrar"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-sand hover:text-ink"
              >
                <Icon name="close" />
              </button>
            </div>

            <form
              onSubmit={handleSaveExam}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="min-h-0 flex-1 space-y-8 overflow-y-auto overscroll-contain px-5 py-6 sm:px-8">
                {/* 1. Datos generales */}
                <section className="space-y-4">
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-medium text-ink">
                      Datos generales
                    </h3>
                    <p className="text-xs text-ink-soft">
                      Nombre visible para los alumnos y segmento al que pertenece
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block space-y-2">
                      <span className="block text-sm font-medium text-ink">
                        Título del examen
                      </span>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={160}
                        value={examDraft.title}
                        onChange={(e) =>
                          setExamDraft((prev) =>
                            prev ? { ...prev, title: e.target.value } : prev,
                          )
                        }
                        placeholder="Ej. Evaluación del segmento"
                        className="h-11 w-full rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                      />
                    </label>

                    <label className="block space-y-2">
                      <span className="block text-sm font-medium text-ink">
                        Segmento
                      </span>
                      <select
                        value={examDraft.moduleId}
                        onChange={(e) =>
                          setExamDraft((prev) =>
                            prev ? { ...prev, moduleId: Number(e.target.value) } : prev,
                          )
                        }
                        className="h-11 w-full rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink focus:border-sage focus:outline-none"
                      >
                        {course.modules.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-2">
                    <span className="block text-sm font-medium text-ink">
                      Instrucciones
                    </span>
                    <textarea
                      rows={3}
                      maxLength={10000}
                      value={examDraft.instructions}
                      onChange={(e) =>
                        setExamDraft((prev) =>
                          prev ? { ...prev, instructions: e.target.value } : prev,
                        )
                      }
                      placeholder="Indicaciones para completar la prueba"
                      className="w-full rounded-lg border border-ink/15 bg-white px-4 py-3 text-sm leading-relaxed text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                    />
                    <span className="block text-xs text-ink-soft">
                      Se muestran al alumno antes de iniciar el examen
                    </span>
                  </label>
                </section>

                {/* 2. Calificación mínima */}
                <section className="space-y-4 border-t border-ink/10 pt-8">
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-medium text-ink">
                      Calificación
                    </h3>
                    <p className="text-xs text-ink-soft">
                      Define el puntaje necesario para aprobar las preguntas de opción múltiple
                    </p>
                  </div>

                  <label className="block max-w-xs space-y-2">
                    <span className="block text-sm font-medium text-ink">
                      Calificación mínima (%)
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={3}
                      value={examDraft.passingScoreText}
                      onChange={(e) => {
                        const next = e.target.value.replace(/\D/g, "");
                        if (next !== "" && Number(next) > 100) return;
                        setExamDraft((prev) =>
                          prev ? { ...prev, passingScoreText: next } : prev,
                        );
                      }}
                      className="h-11 w-32 rounded-lg border border-ink/15 bg-white px-4 text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
                    />
                    <span className="block text-xs text-ink-soft">
                      Escribe un número entero entre 0 y 100
                    </span>
                  </label>

                  <p className="rounded-xl border border-ink/10 bg-sand/40 px-4 py-3 text-xs leading-relaxed text-ink-soft">
                    Las preguntas abiertas, archivos y formularios externos se revisan manualmente en Entregas.
                  </p>
                </section>

                {/* 3. Preguntas */}
                <section className="space-y-4 border-t border-ink/10 pt-8">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h3 className="font-display text-base font-medium text-ink">
                        Preguntas
                      </h3>
                      <p className="text-xs text-ink-soft">
                        Combina preguntas de opción múltiple y preguntas abiertas
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => addExamQuestion("opcion_multiple")}
                        className="inline-flex h-9 items-center gap-2 rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-sand"
                      >
                        <Icon name="plus" />
                        <span>Opción múltiple</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => addExamQuestion("abierta")}
                        className="inline-flex h-9 items-center gap-2 rounded-lg border border-ink/15 bg-white px-3 text-xs font-medium text-ink-soft transition-colors hover:bg-sand hover:text-ink"
                      >
                        <Icon name="plus" />
                        <span>Pregunta abierta</span>
                      </button>
                    </div>
                  </div>

                  {examDraft.questions.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-ink/15 bg-sand/30 px-4 py-5 text-xs leading-relaxed text-ink-soft">
                      Aún no hay preguntas añadidas. Puedes agregar preguntas o usar un archivo o enlace externo
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {examDraft.questions.map((q, qIdx) => (
                        <div
                          key={q.localId}
                          className="space-y-4 rounded-xl border border-ink/10 bg-sand/40 p-4 sm:p-5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium tabular-nums text-ink-soft">
                              Pregunta {qIdx + 1} ·{" "}
                              {q.kind === "opcion_multiple" ? "Opción múltiple" : "Abierta"}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={qIdx === 0}
                                onClick={() => moveExamQuestion(qIdx, -1)}
                                aria-label="Subir pregunta"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-white hover:text-ink disabled:opacity-35"
                              >
                                <Icon name="up" />
                              </button>
                              <button
                                type="button"
                                disabled={qIdx === examDraft.questions.length - 1}
                                onClick={() => moveExamQuestion(qIdx, 1)}
                                aria-label="Bajar pregunta"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-white hover:text-ink disabled:opacity-35"
                              >
                                <Icon name="down" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeExamQuestion(q.localId)}
                                aria-label="Eliminar pregunta"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-white hover:text-terracotta-dark"
                              >
                                <Icon name="trash" />
                              </button>
                            </div>
                          </div>

                          <label className="block space-y-2">
                            <span className="block text-sm font-medium text-ink">
                              Enunciado
                            </span>
                            <input
                              type="text"
                              required
                              minLength={2}
                              maxLength={2000}
                              value={q.prompt}
                              onChange={(e) =>
                                updateExamQuestion(q.localId, (prev) => ({
                                  ...prev,
                                  prompt: e.target.value,
                                }))
                              }
                              placeholder="Escribe la pregunta para el alumno"
                              className="h-11 w-full rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                            />
                          </label>

                          {q.kind === "opcion_multiple" ? (
                            <div className="space-y-3">
                              <p className="text-xs text-ink-soft">
                                Marca el círculo de la respuesta correcta (mínimo 3 opciones)
                              </p>

                              <div className="space-y-2">
                                {q.options.map((opt, optIdx) => (
                                  <div key={optIdx} className="flex items-center gap-3">
                                    <input
                                      type="radio"
                                      name={`correct-${q.localId}`}
                                      checked={q.correctOptionIndex === optIdx}
                                      onChange={() =>
                                        updateExamQuestion(q.localId, (prev) => ({
                                          ...prev,
                                          correctOptionIndex: optIdx,
                                        }))
                                      }
                                      aria-label={`Marcar opción ${optIdx + 1} como correcta`}
                                      className="h-4 w-4 shrink-0 accent-sage"
                                    />
                                    <input
                                      type="text"
                                      required
                                      maxLength={500}
                                      value={opt}
                                      onChange={(e) =>
                                        updateExamQuestion(q.localId, (prev) => {
                                          const options = [...prev.options];
                                          options[optIdx] = e.target.value;
                                          return { ...prev, options };
                                        })
                                      }
                                      placeholder={`Opción ${optIdx + 1}`}
                                      className="h-11 min-w-0 flex-1 rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                                    />
                                    {q.options.length > 3 ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateExamQuestion(q.localId, (prev) => {
                                            if (prev.options.length <= 3) return prev;
                                            const options = prev.options.filter(
                                              (_, i) => i !== optIdx,
                                            );
                                            const nextCorrect =
                                              prev.correctOptionIndex === optIdx
                                                ? 0
                                                : prev.correctOptionIndex > optIdx
                                                  ? prev.correctOptionIndex - 1
                                                  : prev.correctOptionIndex;
                                            return {
                                              ...prev,
                                              options,
                                              correctOptionIndex: Math.min(
                                                nextCorrect,
                                                Math.max(0, options.length - 1),
                                              ),
                                            };
                                          })
                                        }
                                        aria-label="Quitar opción"
                                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-white hover:text-terracotta-dark"
                                      >
                                        <Icon name="close" />
                                      </button>
                                    ) : null}
                                  </div>
                                ))}
                              </div>

                              {q.options.length < 6 ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateExamQuestion(q.localId, (prev) => ({
                                      ...prev,
                                      options: [...prev.options, ""],
                                    }))
                                  }
                                  className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-medium text-ink-soft transition-colors hover:bg-white hover:text-ink"
                                >
                                  <Icon name="plus" />
                                  <span>Agregar opción</span>
                                </button>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* 4. Archivo adjunto */}
                <section className="space-y-4 border-t border-ink/10 pt-8">
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-medium text-ink">
                      Archivo adjunto
                    </h3>
                    <p className="text-xs text-ink-soft">
                      Documento PDF o imagen de apoyo opcional (máx. 25 MB)
                    </p>
                  </div>

                  <input
                    ref={examFileInputRef}
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp,image/gif,.pdf"
                    onChange={handleExamFileSelect}
                    className="sr-only"
                    tabIndex={-1}
                  />
                  {examDraft.attachmentFile ? (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-ink/10 bg-sand/40 px-4 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Icon name="pdf" className="text-ink-soft" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink">
                            {examDraft.attachmentName || examDraft.attachmentFile}
                          </p>
                          {examDraft.attachmentSizeBytes > 0 ? (
                            <p className="text-xs tabular-nums text-ink-soft">
                              {formatBytes(examDraft.attachmentSizeBytes)}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setExamDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  attachmentFile: "",
                                  attachmentName: "",
                                  attachmentMime: "",
                                  attachmentSizeBytes: 0,
                                }
                              : prev,
                          )
                        }
                        className="inline-flex h-9 shrink-0 items-center rounded-lg px-3 text-xs font-medium text-ink-soft transition-colors hover:bg-white hover:text-terracotta-dark"
                      >
                        Quitar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={uploadingExamFile}
                      onClick={() => examFileInputRef.current?.click()}
                      className="inline-flex h-11 items-center gap-2 rounded-lg border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition-colors hover:bg-sand disabled:opacity-60"
                    >
                      <Icon name="upload" />
                      <span>
                        {uploadingExamFile
                          ? "Subiendo archivo…"
                          : "Subir PDF o imagen"}
                      </span>
                    </button>
                  )}
                  {examFileError ? (
                    <p role="alert" className="text-xs text-terracotta-dark">
                      {examFileError}
                    </p>
                  ) : null}
                </section>

                {/* 5. Formulario externo */}
                <section className="space-y-4 border-t border-ink/10 pt-8">
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-medium text-ink">
                      Formulario externo
                    </h3>
                    <p className="text-xs text-ink-soft">
                      Útil si la actividad se responde fuera de la plataforma
                    </p>
                  </div>

                  <label className="block space-y-2">
                    <span className="block text-sm font-medium text-ink">
                      Enlace al formulario externo (opcional)
                    </span>
                    <input
                      type="url"
                      maxLength={2000}
                      value={examDraft.externalUrl}
                      onChange={(e) =>
                        setExamDraft((prev) =>
                          prev ? { ...prev, externalUrl: e.target.value } : prev,
                        )
                      }
                      placeholder="https://..."
                      className="h-11 w-full rounded-lg border border-ink/15 bg-white px-4 text-sm text-ink placeholder:text-ink-soft/60 focus:border-sage focus:outline-none"
                    />
                    <span className="block text-xs text-ink-soft">
                      Pega la dirección completa del formulario o actividad externa
                    </span>
                  </label>
                </section>

                {examError ? (
                  <p
                    role="alert"
                    className="rounded-xl border border-terracotta/40 bg-terracotta/10 px-4 py-3 text-sm text-ink"
                  >
                    {examError}
                  </p>
                ) : null}
              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-ink/10 bg-white px-5 py-4 sm:px-8">
                <div>
                  {examDraft.id ? (
                    confirmDeleteExamDrawer ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={savingExam}
                          onClick={handleDeleteExamFromDrawer}
                          className="inline-flex h-10 items-center rounded-lg border border-terracotta/40 bg-terracotta/15 px-3 text-xs font-medium text-ink transition-colors hover:bg-terracotta/25 disabled:opacity-60"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteExamDrawer(false)}
                          className="inline-flex h-10 items-center rounded-lg px-3 text-xs text-ink-soft transition-colors hover:text-ink"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteExamDrawer(true)}
                        className="inline-flex h-10 items-center rounded-lg px-3 text-sm text-ink-soft transition-colors hover:text-terracotta-dark"
                      >
                        Eliminar
                      </button>
                    )
                  ) : null}
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={closeExamModal}
                    className="inline-flex h-11 items-center rounded-lg border border-ink/15 bg-white px-4 text-sm font-medium text-ink-soft transition-colors hover:bg-sand hover:text-ink"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingExam || uploadingExamFile}
                    className="inline-flex h-11 items-center rounded-lg bg-sage px-5 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:opacity-60"
                  >
                    {savingExam ? "Guardando…" : "Guardar examen"}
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

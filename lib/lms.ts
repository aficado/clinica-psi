import { findUserByEmail, type AuthUser } from "@/lib/auth-core";
import { getDb } from "@/lib/db";
import { isValidLmsFileName } from "@/lib/media";
import { slugify } from "@/lib/utils";

/**
 * Dominio LMS v2 (Cursos, segmentos, lecciones, adjuntos, exámenes híbridos, inscripciones y progreso).
 * Módulo puro Node (cero imports `next/*`) para ejecutar directo en seed y tests.
 */

export type CourseLevel = "principiante" | "intermedio" | "avanzado" | "todos";
export type CourseStatus = "borrador" | "publicado";
export type EnrollmentStatus = "pendiente" | "activa" | "revocada";
export type LessonResourceKind = "pdf" | "imagen" | "enlace";
export type ExamQuestionKind = "opcion_multiple" | "abierta";
export type ExamAttemptStatus = "aprobado" | "pendiente_revision" | "reprobado";

export interface LessonResourceItem {
  id: number;
  lessonId: number;
  courseId: number;
  kind: LessonResourceKind;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  position: number;
  createdAt: number;
}

export interface ExamQuestionItem {
  id: number;
  examId: number;
  kind: ExamQuestionKind;
  prompt: string;
  options: string[];
  correctOptionIndex: number | null;
  position: number;
  createdAt: number;
}

export interface CourseExamItem {
  id: number;
  courseId: number;
  moduleId: number;
  title: string;
  instructions: string;
  passingScore: number;
  autoApproveExternal: boolean;
  attachmentFile: string;
  attachmentName: string;
  attachmentMime: string;
  attachmentSizeBytes: number;
  externalUrl: string;
  externalLabel: string;
  position: number;
  createdAt: number;
  updatedAt: number;
  questions: ExamQuestionItem[];
}

export interface ExamAttemptRecord {
  id: number;
  examId: number;
  courseId: number;
  userId: number;
  answers: Record<string, string | number>;
  studentNote: string;
  submissionFile: string;
  submissionName: string;
  submissionMime: string;
  submissionSizeBytes: number;
  mcCorrect: number;
  mcTotal: number;
  scorePercent: number | null;
  status: ExamAttemptStatus;
  reviewerNote: string;
  submittedAt: number;
  reviewedAt: number | null;
  studentName?: string;
  studentEmail?: string;
  courseTitle?: string;
  courseSlug?: string;
  segmentTitle?: string;
  examTitle?: string;
}

export interface CourseSummary {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  outcomes: string[];
  level: CourseLevel;
  priceMxn: number | null;
  coverImageUrl: string;
  status: CourseStatus;
  position: number;
  publishedAt: number | null;
  createdAt: number;
  updatedAt: number;
  plannedLessonsCount: number;
  countableLessonCount: number;
  moduleCount: number;
  lessonCount: number;
  examCount: number;
  pendingExamReviews: number;
  totalDurationSec: number;
  previewLessonCount: number;
  activeEnrollments: number;
  pendingEnrollments: number;
}

export interface CourseLessonItem {
  id: number;
  courseId: number;
  moduleId: number;
  slug: string;
  title: string;
  summary: string;
  bodyMarkdown: string;
  videoFile: string;
  videoDurationSec: number;
  videoSizeBytes: number;
  isPreview: boolean;
  countsForProgress: boolean;
  position: number;
  createdAt: number;
  updatedAt: number;
  resources: LessonResourceItem[];
}

export interface CourseModuleItem {
  id: number;
  courseId: number;
  title: string;
  description: string;
  position: number;
  createdAt: number;
  updatedAt: number;
  lessons: CourseLessonItem[];
  exams: CourseExamItem[];
}

export interface CourseDetail extends CourseSummary {
  modules: CourseModuleItem[];
}

export interface SegmentProgressSummary {
  moduleId: number;
  title: string;
  totalLessons: number;
  countableLessons: number;
  completedCountableLessons: number;
  hasExams: boolean;
  totalExams: number;
  approvedExams: number;
  pendingReviewExams: number;
  examsApproved: boolean;
  consolidatedLessons: number;
  segmentLessonsPercent: number;
  contributionPercent: number;
  consolidatedPercent: number;
}

export interface CourseProgressSummary {
  totalCountableLessons: number;
  totalCompletedCountableLessons: number;
  totalConsolidatedLessons: number;
  progressPercent: number;
  segments: SegmentProgressSummary[];
}

export interface EnrollmentRecord {
  id: number;
  userId: number;
  courseId: number;
  status: EnrollmentStatus;
  paymentNote: string;
  lastLessonId: number | null;
  requestedAt: number;
  activatedAt: number | null;
  revokedAt: number | null;
  updatedAt: number;
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  courseTitle: string;
  courseSlug: string;
  completedLessons: number;
  totalLessons: number;
  progressPercent: number;
}

export interface StudentCourseCard {
  enrollmentId: number;
  courseId: number;
  courseSlug: string;
  courseTitle: string;
  courseSubtitle: string;
  coverImageUrl: string;
  level: CourseLevel;
  enrollmentStatus: EnrollmentStatus;
  requestedAt: number;
  activatedAt: number | null;
  totalLessons: number;
  completedLessons: number;
  progressPercent: number;
  totalDurationSec: number;
  lastLessonId: number | null;
  nextLessonSlug: string | null;
  nextLessonTitle: string | null;
}

export interface LmsStats {
  cursosPublicados: number;
  cursosBorrador: number;
  inscripcionesPendientes: number;
  inscripcionesActivas: number;
  totalAlumnos: number;
  entregasPendientes: number;
}

export interface UpsertCourseInput {
  id?: number;
  title: string;
  slug?: string;
  subtitle?: string;
  description?: string;
  outcomes?: string[];
  level?: CourseLevel;
  priceMxn?: number | null;
  coverImageUrl?: string;
  status?: CourseStatus;
  position?: number;
  plannedLessonsCount?: number;
  initialSegmentCount?: number;
}

export interface UpsertModuleInput {
  id?: number;
  courseId: number;
  title: string;
  description?: string;
  position?: number;
}

export interface UpsertLessonInput {
  id?: number;
  courseId: number;
  moduleId: number;
  title: string;
  slug?: string;
  summary?: string;
  bodyMarkdown?: string;
  videoFile?: string;
  videoDurationSec?: number;
  videoSizeBytes?: number;
  isPreview?: boolean;
  countsForProgress?: boolean;
  position?: number;
}

export interface ExamQuestionInput {
  kind: ExamQuestionKind;
  prompt: string;
  options?: string[];
  correctOptionIndex?: number | null;
}

export interface UpsertCourseExamInput {
  id?: number;
  courseId: number;
  moduleId: number;
  title: string;
  instructions?: string;
  passingScore?: number;
  autoApproveExternal?: boolean;
  attachmentFile?: string;
  attachmentName?: string;
  attachmentMime?: string;
  attachmentSizeBytes?: number;
  externalUrl?: string;
  externalLabel?: string;
  position?: number;
  questions?: ExamQuestionInput[];
}

export interface AddLessonResourceInput {
  lessonId: number;
  courseId: number;
  kind: LessonResourceKind;
  title: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  url?: string;
}

export interface SubmitExamAttemptInput {
  userId: number;
  examId: number;
  answers: Record<string, string | number>;
  studentNote?: string;
  submissionFile?: string;
  submissionName?: string;
  submissionMime?: string;
  submissionSizeBytes?: number;
}

const VALID_LEVELS = new Set<CourseLevel>(["principiante", "intermedio", "avanzado", "todos"]);
const VALID_RESOURCE_KINDS = new Set<LessonResourceKind>(["pdf", "imagen", "enlace"]);
const VALID_QUESTION_KINDS = new Set<ExamQuestionKind>(["opcion_multiple", "abierta"]);

function parseLevel(raw: unknown): CourseLevel {
  const s = String(raw ?? "todos");
  return VALID_LEVELS.has(s as CourseLevel) ? (s as CourseLevel) : "todos";
}

function parseStatus(raw: unknown): CourseStatus {
  return raw === "publicado" ? "publicado" : "borrador";
}

function parseEnrollmentStatus(raw: unknown): EnrollmentStatus {
  if (raw === "activa") return "activa";
  if (raw === "revocada") return "revocada";
  return "pendiente";
}

function parseResourceKind(raw: unknown): LessonResourceKind {
  const s = String(raw ?? "enlace");
  return VALID_RESOURCE_KINDS.has(s as LessonResourceKind) ? (s as LessonResourceKind) : "enlace";
}

function parseQuestionKind(raw: unknown): ExamQuestionKind {
  const s = String(raw ?? "abierta");
  return VALID_QUESTION_KINDS.has(s as ExamQuestionKind) ? (s as ExamQuestionKind) : "abierta";
}

function parseAttemptStatus(raw: unknown): ExamAttemptStatus {
  if (raw === "aprobado") return "aprobado";
  if (raw === "reprobado") return "reprobado";
  return "pendiente_revision";
}

function parseOutcomes(raw: unknown): string[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((v) => String(v).trim()).filter(Boolean);
  } catch {
    return [];
  }
}

function parseStringArray(raw: unknown): string[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((v) => String(v));
  } catch {
    return [];
  }
}

function parseAnswersObject(raw: unknown): Record<string, string | number> {
  if (typeof raw !== "string" || !raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "number" || typeof v === "string") {
        out[k] = v;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function normalizeOutcomes(input?: string[]): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((v) => String(v).trim().slice(0, 160))
    .filter(Boolean)
    .slice(0, 20);
}

function normalizeHttpUrl(raw: string | undefined): string | null {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  try {
    const u = new URL(trimmed);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString();
  } catch {
    return null;
  }
}

function mapCourseSummary(row: Record<string, unknown>): CourseSummary {
  const rawPrice = row.price_mxn;
  const priceMxn =
    rawPrice === null || rawPrice === undefined
      ? null
      : Number.isFinite(Number(rawPrice))
        ? Number(rawPrice)
        : null;

  return {
    id: Number(row.id),
    slug: String(row.slug),
    title: String(row.title),
    subtitle: String(row.subtitle ?? ""),
    description: String(row.description ?? ""),
    outcomes: parseOutcomes(row.outcomes_json),
    level: parseLevel(row.level),
    priceMxn,
    coverImageUrl: String(row.cover_image_url ?? ""),
    status: parseStatus(row.status),
    position: Number(row.position ?? 0),
    publishedAt:
      row.published_at === null || row.published_at === undefined ? null : Number(row.published_at),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    plannedLessonsCount: Number(row.planned_lessons_count ?? 0),
    countableLessonCount: Number(row.countable_lesson_count ?? 0),
    moduleCount: Number(row.module_count ?? 0),
    lessonCount: Number(row.lesson_count ?? 0),
    examCount: Number(row.exam_count ?? 0),
    pendingExamReviews: Number(row.pending_exam_reviews ?? 0),
    totalDurationSec: Number(row.total_duration_sec ?? 0),
    previewLessonCount: Number(row.preview_lesson_count ?? 0),
    activeEnrollments: Number(row.active_enrollments ?? 0),
    pendingEnrollments: Number(row.pending_enrollments ?? 0),
  };
}

function mapLessonResource(row: Record<string, unknown>): LessonResourceItem {
  return {
    id: Number(row.id),
    lessonId: Number(row.lesson_id),
    courseId: Number(row.course_id),
    kind: parseResourceKind(row.kind),
    title: String(row.title),
    fileName: String(row.file_name ?? ""),
    mimeType: String(row.mime_type ?? ""),
    sizeBytes: Number(row.size_bytes ?? 0),
    url: String(row.url ?? ""),
    position: Number(row.position ?? 0),
    createdAt: Number(row.created_at),
  };
}

function mapExamQuestion(row: Record<string, unknown>): ExamQuestionItem {
  const rawIdx = row.correct_option_index;
  return {
    id: Number(row.id),
    examId: Number(row.exam_id),
    kind: parseQuestionKind(row.kind),
    prompt: String(row.prompt),
    options: parseStringArray(row.options_json),
    correctOptionIndex:
      rawIdx === null || rawIdx === undefined ? null : Number(rawIdx),
    position: Number(row.position ?? 0),
    createdAt: Number(row.created_at),
  };
}

function mapCourseExam(
  row: Record<string, unknown>,
  questions: ExamQuestionItem[],
): CourseExamItem {
  return {
    id: Number(row.id),
    courseId: Number(row.course_id),
    moduleId: Number(row.module_id),
    title: String(row.title),
    instructions: String(row.instructions ?? ""),
    passingScore: Number(row.passing_score ?? 70),
    autoApproveExternal: Number(row.auto_approve_external ?? 0) === 1,
    attachmentFile: String(row.attachment_file ?? ""),
    attachmentName: String(row.attachment_name ?? ""),
    attachmentMime: String(row.attachment_mime ?? ""),
    attachmentSizeBytes: Number(row.attachment_size_bytes ?? 0),
    externalUrl: String(row.external_url ?? ""),
    externalLabel: String(row.external_label ?? ""),
    position: Number(row.position ?? 0),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    questions,
  };
}

function mapExamAttempt(row: Record<string, unknown>): ExamAttemptRecord {
  const rawScore = row.score_percent;
  const rawReviewed = row.reviewed_at;
  const item: ExamAttemptRecord = {
    id: Number(row.id),
    examId: Number(row.exam_id),
    courseId: Number(row.course_id),
    userId: Number(row.user_id),
    answers: parseAnswersObject(row.answers_json),
    studentNote: String(row.student_note ?? ""),
    submissionFile: String(row.submission_file ?? ""),
    submissionName: String(row.submission_name ?? ""),
    submissionMime: String(row.submission_mime ?? ""),
    submissionSizeBytes: Number(row.submission_size_bytes ?? 0),
    mcCorrect: Number(row.mc_correct ?? 0),
    mcTotal: Number(row.mc_total ?? 0),
    scorePercent: rawScore === null || rawScore === undefined ? null : Number(rawScore),
    status: parseAttemptStatus(row.status),
    reviewerNote: String(row.reviewer_note ?? ""),
    submittedAt: Number(row.submitted_at),
    reviewedAt: rawReviewed === null || rawReviewed === undefined ? null : Number(rawReviewed),
  };

  if (row.student_name !== undefined) item.studentName = String(row.student_name ?? "");
  if (row.student_email !== undefined) item.studentEmail = String(row.student_email ?? "");
  if (row.course_title !== undefined) item.courseTitle = String(row.course_title ?? "");
  if (row.course_slug !== undefined) item.courseSlug = String(row.course_slug ?? "");
  if (row.segment_title !== undefined) item.segmentTitle = String(row.segment_title ?? "");
  if (row.exam_title !== undefined) item.examTitle = String(row.exam_title ?? "");

  return item;
}

function mapLesson(
  row: Record<string, unknown>,
  resources: LessonResourceItem[] = [],
): CourseLessonItem {
  return {
    id: Number(row.id),
    courseId: Number(row.course_id),
    moduleId: Number(row.module_id),
    slug: String(row.slug),
    title: String(row.title),
    summary: String(row.summary ?? ""),
    bodyMarkdown: String(row.body_markdown ?? ""),
    videoFile: String(row.video_file ?? ""),
    videoDurationSec: Number(row.video_duration_sec ?? 0),
    videoSizeBytes: Number(row.video_size_bytes ?? 0),
    isPreview: Number(row.is_preview ?? 0) === 1,
    countsForProgress: Number(row.counts_for_progress ?? 1) === 1,
    position: Number(row.position ?? 0),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    resources,
  };
}

function mapModule(
  row: Record<string, unknown>,
  lessons: CourseLessonItem[],
  exams: CourseExamItem[],
): CourseModuleItem {
  return {
    id: Number(row.id),
    courseId: Number(row.course_id),
    title: String(row.title),
    description: String(row.description ?? ""),
    position: Number(row.position ?? 0),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    lessons,
    exams,
  };
}

function mapEnrollment(
  row: Record<string, unknown>,
  progress?: { completedLessons: number; totalLessons: number; progressPercent: number },
): EnrollmentRecord {
  const completedLessons = progress ? progress.completedLessons : Number(row.completed_lessons ?? 0);
  const totalLessons = progress ? progress.totalLessons : Number(row.total_lessons ?? 0);
  const progressPercent = progress
    ? progress.progressPercent
    : totalLessons > 0
      ? Math.min(100, Math.round((completedLessons / totalLessons) * 100))
      : 0;

  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    courseId: Number(row.course_id),
    status: parseEnrollmentStatus(row.status),
    paymentNote: String(row.payment_note ?? ""),
    lastLessonId:
      row.last_lesson_id === null || row.last_lesson_id === undefined
        ? null
        : Number(row.last_lesson_id),
    requestedAt: Number(row.requested_at),
    activatedAt:
      row.activated_at === null || row.activated_at === undefined ? null : Number(row.activated_at),
    revokedAt:
      row.revoked_at === null || row.revoked_at === undefined ? null : Number(row.revoked_at),
    updatedAt: Number(row.updated_at),
    studentName: String(row.student_name ?? ""),
    studentEmail: String(row.student_email ?? ""),
    studentPhone: String(row.student_phone ?? ""),
    courseTitle: String(row.course_title ?? ""),
    courseSlug: String(row.course_slug ?? ""),
    completedLessons,
    totalLessons,
    progressPercent,
  };
}

function uniqueCourseSlug(desired: string, excludeId?: number): string {
  const base = slugify(desired) || "curso";
  const db = getDb();
  let candidate = base;
  let n = 2;
  while (true) {
    const existing = excludeId
      ? db
          .prepare("SELECT id FROM courses WHERE slug = ? AND id != ? LIMIT 1")
          .get(candidate, excludeId)
      : db.prepare("SELECT id FROM courses WHERE slug = ? LIMIT 1").get(candidate);
    if (!existing) return candidate;
    candidate = `${base}-${n++}`;
  }
}

function uniqueLessonSlug(courseId: number, desired: string, excludeId?: number): string {
  const base = slugify(desired) || "leccion";
  const db = getDb();
  let candidate = base;
  let n = 2;
  while (true) {
    const existing = excludeId
      ? db
          .prepare("SELECT id FROM course_lessons WHERE course_id = ? AND slug = ? AND id != ? LIMIT 1")
          .get(courseId, candidate, excludeId)
      : db
          .prepare("SELECT id FROM course_lessons WHERE course_id = ? AND slug = ? LIMIT 1")
          .get(courseId, candidate);
    if (!existing) return candidate;
    candidate = `${base}-${n++}`;
  }
}

export function isMediaFileReferencedAnywhere(kind: "video" | "cover", ref: string): boolean {
  const trimmed = ref.trim();
  if (!trimmed) return false;
  const db = getDb();

  if (kind === "video") {
    const inContent = db
      .prepare("SELECT 1 FROM content_items WHERE video_file = ? LIMIT 1")
      .get(trimmed);
    if (inContent) return true;
    const inLessons = db
      .prepare("SELECT 1 FROM course_lessons WHERE video_file = ? LIMIT 1")
      .get(trimmed);
    return Boolean(inLessons);
  }

  const inContent = db
    .prepare("SELECT 1 FROM content_items WHERE cover_image_url = ? LIMIT 1")
    .get(trimmed);
  if (inContent) return true;
  const inCourses = db
    .prepare("SELECT 1 FROM courses WHERE cover_image_url = ? LIMIT 1")
    .get(trimmed);
  return Boolean(inCourses);
}

export function isLmsFileReferencedAnywhere(fileName: string): boolean {
  const trimmed = fileName.trim();
  if (!trimmed) return false;
  const db = getDb();

  const inResources = db
    .prepare("SELECT 1 FROM lesson_resources WHERE file_name = ? LIMIT 1")
    .get(trimmed);
  if (inResources) return true;

  const inExams = db
    .prepare("SELECT 1 FROM course_exams WHERE attachment_file = ? LIMIT 1")
    .get(trimmed);
  if (inExams) return true;

  const inAttempts = db
    .prepare("SELECT 1 FROM exam_attempts WHERE submission_file = ? LIMIT 1")
    .get(trimmed);
  return Boolean(inAttempts);
}

const COURSE_SUMMARY_SQL = `
  SELECT
    c.*,
    (SELECT COUNT(*) FROM course_modules m WHERE m.course_id = c.id) AS module_count,
    (SELECT COUNT(*) FROM course_lessons l WHERE l.course_id = c.id) AS lesson_count,
    (SELECT COUNT(*) FROM course_lessons l WHERE l.course_id = c.id AND l.counts_for_progress = 1) AS countable_lesson_count,
    (SELECT COUNT(*) FROM course_exams ex WHERE ex.course_id = c.id) AS exam_count,
    (SELECT COUNT(*) FROM exam_attempts ea WHERE ea.course_id = c.id AND ea.status = 'pendiente_revision') AS pending_exam_reviews,
    (SELECT COALESCE(SUM(l.video_duration_sec), 0) FROM course_lessons l WHERE l.course_id = c.id) AS total_duration_sec,
    (SELECT COUNT(*) FROM course_lessons l WHERE l.course_id = c.id AND l.is_preview = 1) AS preview_lesson_count,
    (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status = 'activa') AS active_enrollments,
    (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status = 'pendiente') AS pending_enrollments
  FROM courses c
`;

function loadModulesAndLessons(courseId: number): CourseModuleItem[] {
  const db = getDb();
  const moduleRows = db
    .prepare(
      `SELECT * FROM course_modules
       WHERE course_id = ?
       ORDER BY position ASC, id ASC`,
    )
    .all(courseId) as Array<Record<string, unknown>>;

  const lessonRows = db
    .prepare(
      `SELECT * FROM course_lessons
       WHERE course_id = ?
       ORDER BY position ASC, id ASC`,
    )
    .all(courseId) as Array<Record<string, unknown>>;

  const resourceRows = db
    .prepare(
      `SELECT * FROM lesson_resources
       WHERE course_id = ?
       ORDER BY position ASC, id ASC`,
    )
    .all(courseId) as Array<Record<string, unknown>>;

  const examRows = db
    .prepare(
      `SELECT * FROM course_exams
       WHERE course_id = ?
       ORDER BY position ASC, id ASC`,
    )
    .all(courseId) as Array<Record<string, unknown>>;

  const questionRows = db
    .prepare(
      `SELECT q.*
       FROM exam_questions q
       JOIN course_exams e ON e.id = q.exam_id
       WHERE e.course_id = ?
       ORDER BY q.position ASC, q.id ASC`,
    )
    .all(courseId) as Array<Record<string, unknown>>;

  const resourcesByLesson = new Map<number, LessonResourceItem[]>();
  for (const row of resourceRows) {
    const resource = mapLessonResource(row);
    const list = resourcesByLesson.get(resource.lessonId) ?? [];
    list.push(resource);
    resourcesByLesson.set(resource.lessonId, list);
  }

  const questionsByExam = new Map<number, ExamQuestionItem[]>();
  for (const row of questionRows) {
    const question = mapExamQuestion(row);
    const list = questionsByExam.get(question.examId) ?? [];
    list.push(question);
    questionsByExam.set(question.examId, list);
  }

  const lessonsByModule = new Map<number, CourseLessonItem[]>();
  for (const row of lessonRows) {
    const lessonId = Number(row.id);
    const lesson = mapLesson(row, resourcesByLesson.get(lessonId) ?? []);
    const list = lessonsByModule.get(lesson.moduleId) ?? [];
    list.push(lesson);
    lessonsByModule.set(lesson.moduleId, list);
  }

  const examsByModule = new Map<number, CourseExamItem[]>();
  for (const row of examRows) {
    const examId = Number(row.id);
    const exam = mapCourseExam(row, questionsByExam.get(examId) ?? []);
    const list = examsByModule.get(exam.moduleId) ?? [];
    list.push(exam);
    examsByModule.set(exam.moduleId, list);
  }

  return moduleRows.map((row) => {
    const modId = Number(row.id);
    return mapModule(row, lessonsByModule.get(modId) ?? [], examsByModule.get(modId) ?? []);
  });
}

function getCourseSummaryById(courseId: number): CourseSummary | null {
  const row = getDb()
    .prepare(`${COURSE_SUMMARY_SQL} WHERE c.id = ? LIMIT 1`)
    .get(courseId) as Record<string, unknown> | undefined;
  return row ? mapCourseSummary(row) : null;
}

function getCourseSummaryBySlug(slug: string): CourseSummary | null {
  const row = getDb()
    .prepare(`${COURSE_SUMMARY_SQL} WHERE c.slug = ? LIMIT 1`)
    .get(slug.trim()) as Record<string, unknown> | undefined;
  return row ? mapCourseSummary(row) : null;
}

function getUserCompletedLessonIdSet(userId: number, courseId: number): Set<number> {
  const rows = getDb()
    .prepare(
      `SELECT lp.lesson_id
       FROM lesson_progress lp
       JOIN course_lessons l ON l.id = lp.lesson_id AND l.course_id = ?
       WHERE lp.user_id = ? AND lp.course_id = ?`,
    )
    .all(courseId, userId, courseId) as Array<{ lesson_id: number }>;
  return new Set(rows.map((r) => Number(r.lesson_id)));
}

function getUserExamStatusSets(
  userId: number,
  courseId: number,
): { approvedExamIds: Set<number>; pendingExamIds: Set<number> } {
  const rows = getDb()
    .prepare(
      `SELECT exam_id, status
       FROM exam_attempts
       WHERE user_id = ? AND course_id = ?`,
    )
    .all(userId, courseId) as Array<{ exam_id: number; status: string }>;

  const approvedExamIds = new Set<number>();
  const rawPending = new Set<number>();
  for (const r of rows) {
    const id = Number(r.exam_id);
    if (r.status === "aprobado") approvedExamIds.add(id);
    else if (r.status === "pendiente_revision") rawPending.add(id);
  }

  const pendingExamIds = new Set<number>();
  for (const id of rawPending) {
    if (!approvedExamIds.has(id)) pendingExamIds.add(id);
  }

  return { approvedExamIds, pendingExamIds };
}

export function computeCourseProgress(
  course: CourseDetail,
  completedLessonIds: Set<number>,
  approvedExamIds: Set<number>,
  pendingExamIds: Set<number> = new Set(),
): CourseProgressSummary {
  let totalCountableLessons = 0;
  for (const mod of course.modules) {
    totalCountableLessons += mod.lessons.filter((l) => l.countsForProgress).length;
  }

  let totalCompletedCountableLessons = 0;
  let totalConsolidatedLessons = 0;
  const segments: SegmentProgressSummary[] = [];

  for (const mod of course.modules) {
    const countable = mod.lessons.filter((l) => l.countsForProgress);
    const completedCountableLessons = countable.filter((l) =>
      completedLessonIds.has(l.id),
    ).length;

    const totalExams = mod.exams.length;
    const hasExams = totalExams > 0;
    const approvedExams = mod.exams.filter((e) => approvedExamIds.has(e.id)).length;
    const pendingReviewExams = mod.exams.filter(
      (e) => !approvedExamIds.has(e.id) && pendingExamIds.has(e.id),
    ).length;
    const examsApproved = !hasExams || approvedExams === totalExams;
    const consolidatedLessons = examsApproved ? completedCountableLessons : 0;

    totalCompletedCountableLessons += completedCountableLessons;
    totalConsolidatedLessons += consolidatedLessons;

    const contributionPercent =
      totalCountableLessons > 0
        ? Math.round((countable.length / totalCountableLessons) * 100)
        : 0;
    const consolidatedPercent =
      totalCountableLessons > 0
        ? Math.round((consolidatedLessons / totalCountableLessons) * 100)
        : 0;
    const segmentLessonsPercent =
      countable.length > 0
        ? Math.round((completedCountableLessons / countable.length) * 100)
        : examsApproved
          ? 100
          : 0;

    segments.push({
      moduleId: mod.id,
      title: mod.title,
      totalLessons: mod.lessons.length,
      countableLessons: countable.length,
      completedCountableLessons,
      hasExams,
      totalExams,
      approvedExams,
      pendingReviewExams,
      examsApproved,
      consolidatedLessons,
      segmentLessonsPercent,
      contributionPercent,
      consolidatedPercent,
    });
  }

  const progressPercent =
    totalCountableLessons > 0
      ? Math.min(100, Math.round((totalConsolidatedLessons / totalCountableLessons) * 100))
      : 0;

  return {
    totalCountableLessons,
    totalCompletedCountableLessons,
    totalConsolidatedLessons,
    progressPercent,
    segments,
  };
}

function getEnrollmentRecordByUserAndCourse(
  userId: number,
  courseId: number,
): EnrollmentRecord | null {
  const row = getDb()
    .prepare(
      `SELECT
        e.*,
        u.full_name AS student_name,
        u.email AS student_email,
        u.phone AS student_phone,
        c.title AS course_title,
        c.slug AS course_slug
       FROM enrollments e
       JOIN users u ON u.id = e.user_id
       JOIN courses c ON c.id = e.course_id
       WHERE e.user_id = ? AND e.course_id = ?
       LIMIT 1`,
    )
    .get(userId, courseId) as Record<string, unknown> | undefined;

  if (!row) return null;
  const detail = getCourseDetailById(courseId);
  if (!detail) return mapEnrollment(row);

  const completedSet = getUserCompletedLessonIdSet(userId, courseId);
  const { approvedExamIds, pendingExamIds } = getUserExamStatusSets(userId, courseId);
  const progress = computeCourseProgress(detail, completedSet, approvedExamIds, pendingExamIds);

  return mapEnrollment(row, {
    completedLessons: progress.totalConsolidatedLessons,
    totalLessons: progress.totalCountableLessons,
    progressPercent: progress.progressPercent,
  });
}

// ============================================================
// Cursos (público y admin)
// ============================================================

export function listPublicCourses(): CourseSummary[] {
  const rows = getDb()
    .prepare(
      `${COURSE_SUMMARY_SQL}
       WHERE c.status = 'publicado'
       ORDER BY c.position ASC, COALESCE(c.published_at, c.created_at) DESC`,
    )
    .all() as Array<Record<string, unknown>>;

  return rows.map((row) => ({
    ...mapCourseSummary(row),
    activeEnrollments: 0,
    pendingEnrollments: 0,
    pendingExamReviews: 0,
  }));
}

export function getPublicCourseBySlug(slug: string): CourseDetail | null {
  const summary = getCourseSummaryBySlug(slug);
  if (!summary || summary.status !== "publicado") return null;

  const modules = loadModulesAndLessons(summary.id).map((mod) => ({
    ...mod,
    lessons: mod.lessons.map((lesson) =>
      lesson.isPreview
        ? lesson
        : {
            ...lesson,
            videoFile: "",
            bodyMarkdown: "",
            resources: [],
          },
    ),
    exams: mod.exams.map((exam) => ({
      ...exam,
      attachmentFile: "",
      externalUrl: "",
      questions: exam.questions.map((q) => ({
        ...q,
        correctOptionIndex: null,
      })),
    })),
  }));

  return {
    ...summary,
    activeEnrollments: 0,
    pendingEnrollments: 0,
    pendingExamReviews: 0,
    modules,
  };
}

export function listAllCourses(): CourseSummary[] {
  const rows = getDb()
    .prepare(
      `${COURSE_SUMMARY_SQL}
       ORDER BY c.position ASC, c.updated_at DESC`,
    )
    .all() as Array<Record<string, unknown>>;

  return rows.map(mapCourseSummary);
}

export function getCourseDetailById(courseId: number): CourseDetail | null {
  const summary = getCourseSummaryById(courseId);
  if (!summary) return null;
  return {
    ...summary,
    modules: loadModulesAndLessons(summary.id),
  };
}

export function getCourseDetailBySlugForUser(
  slug: string,
  user: AuthUser,
): {
  course: CourseDetail;
  enrollment: EnrollmentRecord | null;
  completedLessonIds: number[];
  progressPercent: number;
  progress: CourseProgressSummary;
  examAttempts: ExamAttemptRecord[];
  isAdminPreview: boolean;
} | null {
  const summary = getCourseSummaryBySlug(slug);
  if (!summary) return null;

  const enrollment = getEnrollmentRecordByUserAndCourse(user.id, summary.id);
  const isAdminPreview = user.role === "admin";

  if (!isAdminPreview) {
    if (summary.status !== "publicado") return null;
    if (!enrollment || enrollment.status !== "activa") return null;
  }

  const rawModules = loadModulesAndLessons(summary.id);
  const fullCourse: CourseDetail = {
    ...summary,
    modules: rawModules,
  };

  const completedSet = getUserCompletedLessonIdSet(user.id, summary.id);
  const { approvedExamIds, pendingExamIds } = getUserExamStatusSets(user.id, summary.id);
  const progress = computeCourseProgress(fullCourse, completedSet, approvedExamIds, pendingExamIds);
  const examAttempts = listUserExamAttemptsForCourse(user.id, summary.id);

  // Ocultar claves de respuesta a alumnos en la carga del aula
  const modules = isAdminPreview
    ? rawModules
    : rawModules.map((mod) => ({
        ...mod,
        exams: mod.exams.map((exam) => ({
          ...exam,
          questions: exam.questions.map((q) => ({
            ...q,
            correctOptionIndex: null,
          })),
        })),
      }));

  return {
    course: {
      ...summary,
      modules,
    },
    enrollment,
    completedLessonIds: Array.from(completedSet),
    progressPercent: progress.progressPercent,
    progress,
    examAttempts,
    isAdminPreview,
  };
}

export function upsertCourse(
  input: UpsertCourseInput,
): { ok: true; id: number; slug: string; replacedCoverUrl: string } | { ok: false; error: string } {
  const title = input.title.trim();
  if (title.length < 3 || title.length > 140) {
    return { ok: false, error: "El título del curso debe tener entre 3 y 140 caracteres." };
  }

  const level: CourseLevel = input.level ? parseLevel(input.level) : "todos";
  const status: CourseStatus = input.status === "publicado" ? "publicado" : "borrador";
  const subtitle = (input.subtitle ?? "").trim().slice(0, 240);
  const outcomes = normalizeOutcomes(input.outcomes);
  const coverImageUrl = (input.coverImageUrl ?? "").trim();

  let plannedLessonsCount: number | undefined;
  if (input.plannedLessonsCount !== undefined) {
    const parsed = Number(input.plannedLessonsCount);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return { ok: false, error: "La meta de lecciones debe ser un número entero mayor o igual a 0." };
    }
    plannedLessonsCount = Math.round(parsed);
  }

  let initialSegmentCount = 0;
  if (!input.id && input.initialSegmentCount !== undefined) {
    const parsedSeg = Number(input.initialSegmentCount);
    if (!Number.isInteger(parsedSeg) || parsedSeg < 0 || parsedSeg > 20) {
      return { ok: false, error: "La cantidad inicial de segmentos debe estar entre 0 y 20." };
    }
    initialSegmentCount = parsedSeg;
  }

  let priceMxn: number | null = null;
  if (input.priceMxn !== null && input.priceMxn !== undefined) {
    const parsedPrice = Number(input.priceMxn);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      return { ok: false, error: "El precio debe ser un número válido mayor o igual a 0." };
    }
    priceMxn = Math.round(parsedPrice);
  }

  const db = getDb();
  const now = Date.now();

  if (status === "publicado") {
    if (!input.id) {
      return {
        ok: false,
        error: "Crea el curso en borrador y agrega al menos un segmento con una lección antes de publicarlo.",
      };
    }
    const counts = db
      .prepare(
        `SELECT COUNT(DISTINCT m.id) AS modules, COUNT(l.id) AS lessons
         FROM course_modules m
         LEFT JOIN course_lessons l ON l.module_id = m.id
         WHERE m.course_id = ?`,
      )
      .get(input.id) as { modules: number; lessons: number };

    if (Number(counts.modules) < 1 || Number(counts.lessons) < 1) {
      return {
        ok: false,
        error: "Agrega al menos un segmento con una lección antes de publicar el curso.",
      };
    }
  }

  if (input.id) {
    const existing = getCourseSummaryById(input.id);
    if (!existing) return { ok: false, error: "Curso no encontrado." };

    const slug = uniqueCourseSlug(input.slug?.trim() || title, existing.id);
    const position = input.position ?? existing.position;
    const description = (input.description ?? existing.description).trim();
    const finalPlannedLessonsCount = plannedLessonsCount ?? existing.plannedLessonsCount;
    const publishedAt =
      status === "publicado" ? (existing.publishedAt ?? now) : existing.publishedAt;

    db.prepare(
      `UPDATE courses
       SET slug = ?, title = ?, subtitle = ?, description = ?, outcomes_json = ?,
           level = ?, price_mxn = ?, cover_image_url = ?, status = ?, position = ?,
           planned_lessons_count = ?, published_at = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      slug,
      title,
      subtitle,
      description,
      JSON.stringify(outcomes),
      level,
      priceMxn,
      coverImageUrl,
      status,
      position,
      finalPlannedLessonsCount,
      publishedAt,
      now,
      existing.id,
    );

    const replacedCoverUrl =
      existing.coverImageUrl &&
      existing.coverImageUrl !== coverImageUrl &&
      !isMediaFileReferencedAnywhere("cover", existing.coverImageUrl)
        ? existing.coverImageUrl
        : "";

    return { ok: true, id: existing.id, slug, replacedCoverUrl };
  }

  const description = (input.description ?? "").trim();
  const slug = uniqueCourseSlug(input.slug?.trim() || title);
  const maxPos = (
    db.prepare("SELECT COALESCE(MAX(position), 0) AS m FROM courses").get() as { m: number }
  ).m;
  const position = input.position ?? maxPos + 10;

  db.exec("BEGIN IMMEDIATE");
  let courseId = 0;
  try {
    const res = db
      .prepare(
        `INSERT INTO courses (
          slug, title, subtitle, description, outcomes_json,
          level, price_mxn, cover_image_url, status, position,
          planned_lessons_count, published_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        slug,
        title,
        subtitle,
        description,
        JSON.stringify(outcomes),
        level,
        priceMxn,
        coverImageUrl,
        status,
        position,
        plannedLessonsCount ?? 0,
        null,
        now,
        now,
      );
    courseId = Number(res.lastInsertRowid);

    if (initialSegmentCount > 0) {
      const insertSeg = db.prepare(
        `INSERT INTO course_modules (course_id, title, description, position, created_at, updated_at)
         VALUES (?, ?, '', ?, ?, ?)`,
      );
      for (let i = 1; i <= initialSegmentCount; i++) {
        insertSeg.run(courseId, `Segmento ${i}`, i * 10, now, now);
      }
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return { ok: true, id: courseId, slug, replacedCoverUrl: "" };
}

export function setCourseSegmentCount(
  courseId: number,
  desiredCount: number,
):
  | { ok: true; segmentCount: number; createdCount: number; removedCount: number }
  | { ok: false; error: string } {
  if (!Number.isInteger(desiredCount) || desiredCount < 1 || desiredCount > 20) {
    return { ok: false, error: "La cantidad de segmentos debe ser un número entero entre 1 y 20." };
  }

  const db = getDb();
  const course = db.prepare("SELECT id FROM courses WHERE id = ? LIMIT 1").get(courseId);
  if (!course) return { ok: false, error: "Curso no encontrado." };

  const current = db
    .prepare(
      `SELECT id, position FROM course_modules
       WHERE course_id = ?
       ORDER BY position ASC, id ASC`,
    )
    .all(courseId) as Array<{ id: number; position: number }>;

  if (desiredCount === current.length) {
    return { ok: true, segmentCount: current.length, createdCount: 0, removedCount: 0 };
  }

  const now = Date.now();
  if (desiredCount > current.length) {
    const toCreate = desiredCount - current.length;
    const maxPos = current.reduce((max, m) => Math.max(max, Number(m.position)), 0);

    db.exec("BEGIN IMMEDIATE");
    try {
      const stmt = db.prepare(
        `INSERT INTO course_modules (course_id, title, description, position, created_at, updated_at)
         VALUES (?, ?, '', ?, ?, ?)`,
      );
      for (let i = 1; i <= toCreate; i++) {
        stmt.run(courseId, `Segmento ${current.length + i}`, maxPos + i * 10, now, now);
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    return { ok: true, segmentCount: desiredCount, createdCount: toCreate, removedCount: 0 };
  }

  const toRemove = current.slice(desiredCount);
  const removeIds = toRemove.map((m) => Number(m.id));
  const placeholders = removeIds.map(() => "?").join(", ");

  const lessonsCount = (
    db
      .prepare(`SELECT COUNT(*) AS c FROM course_lessons WHERE module_id IN (${placeholders})`)
      .get(...removeIds) as { c: number }
  ).c;
  const examsCount = (
    db
      .prepare(`SELECT COUNT(*) AS c FROM course_exams WHERE module_id IN (${placeholders})`)
      .get(...removeIds) as { c: number }
  ).c;

  if (Number(lessonsCount) > 0 || Number(examsCount) > 0) {
    return {
      ok: false,
      error: "Mueve o elimina las lecciones y exámenes de los últimos segmentos antes de reducir la cantidad.",
    };
  }

  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(`DELETE FROM course_modules WHERE id IN (${placeholders})`).run(...removeIds);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return { ok: true, segmentCount: desiredCount, createdCount: 0, removedCount: removeIds.length };
}

export function deleteCourse(
  courseId: number,
):
  | {
      ok: true;
      deletedCoverUrl: string;
      deletedVideoFiles: string[];
      deletedLmsFiles: string[];
    }
  | { ok: false; error: string } {
  const db = getDb();
  const existing = getCourseSummaryById(courseId);
  if (!existing) return { ok: false, error: "Curso no encontrado." };

  const videoRows = db
    .prepare("SELECT DISTINCT video_file FROM course_lessons WHERE course_id = ? AND video_file != ''")
    .all(courseId) as Array<{ video_file: string }>;
  const candidateVideos = videoRows.map((r) => r.video_file);

  const lmsResRows = db
    .prepare("SELECT DISTINCT file_name FROM lesson_resources WHERE course_id = ? AND file_name != ''")
    .all(courseId) as Array<{ file_name: string }>;
  const lmsExamRows = db
    .prepare("SELECT DISTINCT attachment_file AS file_name FROM course_exams WHERE course_id = ? AND attachment_file != ''")
    .all(courseId) as Array<{ file_name: string }>;
  const lmsAttemptRows = db
    .prepare("SELECT DISTINCT submission_file AS file_name FROM exam_attempts WHERE course_id = ? AND submission_file != ''")
    .all(courseId) as Array<{ file_name: string }>;

  const candidateLmsFiles = Array.from(
    new Set([
      ...lmsResRows.map((r) => r.file_name),
      ...lmsExamRows.map((r) => r.file_name),
      ...lmsAttemptRows.map((r) => r.file_name),
    ]),
  );

  db.prepare("DELETE FROM courses WHERE id = ?").run(courseId);

  const deletedCoverUrl =
    existing.coverImageUrl && !isMediaFileReferencedAnywhere("cover", existing.coverImageUrl)
      ? existing.coverImageUrl
      : "";
  const deletedVideoFiles = candidateVideos.filter(
    (vf) => !isMediaFileReferencedAnywhere("video", vf),
  );
  const deletedLmsFiles = candidateLmsFiles.filter((f) => !isLmsFileReferencedAnywhere(f));

  return { ok: true, deletedCoverUrl, deletedVideoFiles, deletedLmsFiles };
}

// ============================================================
// Segmentos (módulos) y lecciones (admin)
// ============================================================

export function upsertModule(
  input: UpsertModuleInput,
): { ok: true; id: number } | { ok: false; error: string } {
  const title = input.title.trim();
  if (title.length < 2 || title.length > 140) {
    return { ok: false, error: "El título del segmento debe tener entre 2 y 140 caracteres." };
  }

  const db = getDb();
  const course = db.prepare("SELECT id FROM courses WHERE id = ? LIMIT 1").get(input.courseId);
  if (!course) return { ok: false, error: "El curso seleccionado no existe." };

  const description = (input.description ?? "").trim().slice(0, 500);
  const now = Date.now();

  if (input.id) {
    const existing = db
      .prepare("SELECT id, course_id, position FROM course_modules WHERE id = ? LIMIT 1")
      .get(input.id) as { id: number; course_id: number; position: number } | undefined;
    if (!existing) return { ok: false, error: "Segmento no encontrado." };
    if (Number(existing.course_id) !== input.courseId) {
      return { ok: false, error: "El segmento no pertenece al curso indicado." };
    }

    const position = input.position ?? Number(existing.position);
    db.prepare(
      `UPDATE course_modules
       SET title = ?, description = ?, position = ?, updated_at = ?
       WHERE id = ?`,
    ).run(title, description, position, now, existing.id);

    return { ok: true, id: Number(existing.id) };
  }

  const maxPos = (
    db
      .prepare("SELECT COALESCE(MAX(position), 0) AS m FROM course_modules WHERE course_id = ?")
      .get(input.courseId) as { m: number }
  ).m;
  const position = input.position ?? maxPos + 10;

  const res = db
    .prepare(
      `INSERT INTO course_modules (course_id, title, description, position, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(input.courseId, title, description, position, now, now);

  return { ok: true, id: Number(res.lastInsertRowid) };
}

export function deleteModule(
  moduleId: number,
):
  | { ok: true; deletedVideoFiles: string[]; deletedLmsFiles: string[] }
  | { ok: false; error: string } {
  const db = getDb();
  const existing = db
    .prepare("SELECT id, course_id FROM course_modules WHERE id = ? LIMIT 1")
    .get(moduleId) as { id: number; course_id: number } | undefined;
  if (!existing) return { ok: false, error: "Segmento no encontrado." };

  const lessonRows = db
    .prepare("SELECT id, video_file FROM course_lessons WHERE module_id = ?")
    .all(moduleId) as Array<{ id: number; video_file: string }>;

  const candidateVideos = Array.from(
    new Set(lessonRows.map((r) => r.video_file).filter(Boolean)),
  );
  const lessonIds = lessonRows.map((r) => Number(r.id));

  const candidateLmsSet = new Set<string>();
  if (lessonIds.length > 0) {
    const placeholders = lessonIds.map(() => "?").join(", ");
    const resRows = db
      .prepare(
        `SELECT DISTINCT file_name FROM lesson_resources WHERE lesson_id IN (${placeholders}) AND file_name != ''`,
      )
      .all(...lessonIds) as Array<{ file_name: string }>;
    for (const r of resRows) candidateLmsSet.add(r.file_name);

    db.prepare(
      `UPDATE enrollments SET last_lesson_id = NULL WHERE last_lesson_id IN (${placeholders})`,
    ).run(...lessonIds);
  }

  const examRows = db
    .prepare("SELECT id, attachment_file FROM course_exams WHERE module_id = ?")
    .all(moduleId) as Array<{ id: number; attachment_file: string }>;
  const examIds = examRows.map((r) => Number(r.id));
  for (const r of examRows) {
    if (r.attachment_file) candidateLmsSet.add(r.attachment_file);
  }

  if (examIds.length > 0) {
    const placeholders = examIds.map(() => "?").join(", ");
    const attemptRows = db
      .prepare(
        `SELECT DISTINCT submission_file FROM exam_attempts WHERE exam_id IN (${placeholders}) AND submission_file != ''`,
      )
      .all(...examIds) as Array<{ submission_file: string }>;
    for (const r of attemptRows) candidateLmsSet.add(r.submission_file);
  }

  db.prepare("DELETE FROM course_modules WHERE id = ?").run(moduleId);

  const deletedVideoFiles = candidateVideos.filter(
    (vf) => !isMediaFileReferencedAnywhere("video", vf),
  );
  const deletedLmsFiles = Array.from(candidateLmsSet).filter(
    (f) => !isLmsFileReferencedAnywhere(f),
  );

  return { ok: true, deletedVideoFiles, deletedLmsFiles };
}

export function getLessonById(lessonId: number): CourseLessonItem | null {
  const row = getDb()
    .prepare("SELECT * FROM course_lessons WHERE id = ? LIMIT 1")
    .get(lessonId) as Record<string, unknown> | undefined;
  if (!row) return null;
  const resources = listLessonResources(Number(row.id));
  return mapLesson(row, resources);
}

export function upsertLesson(
  input: UpsertLessonInput,
): { ok: true; id: number; slug: string; replacedVideoFile: string } | { ok: false; error: string } {
  const title = input.title.trim();
  if (title.length < 3 || title.length > 140) {
    return { ok: false, error: "El título de la lección debe tener entre 3 y 140 caracteres." };
  }

  const db = getDb();
  const course = db.prepare("SELECT id FROM courses WHERE id = ? LIMIT 1").get(input.courseId);
  if (!course) return { ok: false, error: "El curso seleccionado no existe." };

  const mod = db
    .prepare("SELECT id, course_id FROM course_modules WHERE id = ? LIMIT 1")
    .get(input.moduleId) as { id: number; course_id: number } | undefined;
  if (!mod) return { ok: false, error: "El segmento seleccionado no existe." };
  if (Number(mod.course_id) !== input.courseId) {
    return { ok: false, error: "El segmento seleccionado no pertenece a este curso." };
  }

  const summary = (input.summary ?? "").trim().slice(0, 400);
  const bodyMarkdown = (input.bodyMarkdown ?? "").trim();
  const videoFile = (input.videoFile ?? "").trim();
  const videoDurationSec = Math.max(0, Math.round(input.videoDurationSec ?? 0));
  const videoSizeBytes = Math.max(0, Math.round(input.videoSizeBytes ?? 0));
  const isPreview = input.isPreview ? 1 : 0;
  const now = Date.now();

  if (input.id) {
    const existing = getLessonById(input.id);
    if (!existing) return { ok: false, error: "Lección no encontrada." };
    if (existing.courseId !== input.courseId) {
      return { ok: false, error: "La lección no pertenece al curso indicado." };
    }

    const slug = uniqueLessonSlug(input.courseId, input.slug?.trim() || title, existing.id);
    const movedSegment = existing.moduleId !== input.moduleId;
    let position = input.position ?? existing.position;
    if (movedSegment && input.position === undefined) {
      const maxPos = (
        db
          .prepare("SELECT COALESCE(MAX(position), 0) AS m FROM course_lessons WHERE module_id = ?")
          .get(input.moduleId) as { m: number }
      ).m;
      position = maxPos + 10;
    }

    const countsForProgress =
      input.countsForProgress !== undefined
        ? input.countsForProgress
          ? 1
          : 0
        : existing.countsForProgress
          ? 1
          : 0;

    db.prepare(
      `UPDATE course_lessons
       SET module_id = ?, slug = ?, title = ?, summary = ?, body_markdown = ?,
           video_file = ?, video_duration_sec = ?, video_size_bytes = ?,
           is_preview = ?, counts_for_progress = ?, position = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      input.moduleId,
      slug,
      title,
      summary,
      bodyMarkdown,
      videoFile,
      videoDurationSec,
      videoSizeBytes,
      isPreview,
      countsForProgress,
      position,
      now,
      existing.id,
    );

    const replacedVideoFile =
      existing.videoFile &&
      existing.videoFile !== videoFile &&
      !isMediaFileReferencedAnywhere("video", existing.videoFile)
        ? existing.videoFile
        : "";

    return { ok: true, id: existing.id, slug, replacedVideoFile };
  }

  const slug = uniqueLessonSlug(input.courseId, input.slug?.trim() || title);
  const maxPos = (
    db
      .prepare("SELECT COALESCE(MAX(position), 0) AS m FROM course_lessons WHERE module_id = ?")
      .get(input.moduleId) as { m: number }
  ).m;
  const position = input.position ?? maxPos + 10;
  const countsForProgress = input.countsForProgress === false ? 0 : 1;

  const res = db
    .prepare(
      `INSERT INTO course_lessons (
        course_id, module_id, slug, title, summary, body_markdown,
        video_file, video_duration_sec, video_size_bytes, is_preview,
        counts_for_progress, position, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.courseId,
      input.moduleId,
      slug,
      title,
      summary,
      bodyMarkdown,
      videoFile,
      videoDurationSec,
      videoSizeBytes,
      isPreview,
      countsForProgress,
      position,
      now,
      now,
    );

  return { ok: true, id: Number(res.lastInsertRowid), slug, replacedVideoFile: "" };
}

export function setLessonCountsForProgress(
  lessonId: number,
  countsForProgress: boolean,
): { ok: true; countsForProgress: boolean } | { ok: false; error: string } {
  const db = getDb();
  const existing = db.prepare("SELECT id FROM course_lessons WHERE id = ? LIMIT 1").get(lessonId);
  if (!existing) return { ok: false, error: "Lección no encontrada." };

  db.prepare("UPDATE course_lessons SET counts_for_progress = ?, updated_at = ? WHERE id = ?").run(
    countsForProgress ? 1 : 0,
    Date.now(),
    lessonId,
  );

  return { ok: true, countsForProgress };
}

export function deleteLesson(
  lessonId: number,
):
  | { ok: true; deletedVideoFile: string; deletedLmsFiles: string[] }
  | { ok: false; error: string } {
  const existing = getLessonById(lessonId);
  if (!existing) return { ok: false, error: "Lección no encontrada." };

  const db = getDb();
  const resRows = db
    .prepare("SELECT DISTINCT file_name FROM lesson_resources WHERE lesson_id = ? AND file_name != ''")
    .all(lessonId) as Array<{ file_name: string }>;
  const candidateLmsFiles = resRows.map((r) => r.file_name);

  db.prepare("UPDATE enrollments SET last_lesson_id = NULL WHERE last_lesson_id = ?").run(lessonId);
  db.prepare("DELETE FROM course_lessons WHERE id = ?").run(lessonId);

  const deletedVideoFile =
    existing.videoFile && !isMediaFileReferencedAnywhere("video", existing.videoFile)
      ? existing.videoFile
      : "";
  const deletedLmsFiles = candidateLmsFiles.filter((f) => !isLmsFileReferencedAnywhere(f));

  return { ok: true, deletedVideoFile, deletedLmsFiles };
}

// ============================================================
// Recursos adjuntos de lecciones (PDF, imagen, enlace)
// ============================================================

export function listLessonResources(lessonId: number): LessonResourceItem[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM lesson_resources
       WHERE lesson_id = ?
       ORDER BY position ASC, id ASC`,
    )
    .all(lessonId) as Array<Record<string, unknown>>;
  return rows.map(mapLessonResource);
}

export function getLessonResourceById(resourceId: number): LessonResourceItem | null {
  const row = getDb()
    .prepare("SELECT * FROM lesson_resources WHERE id = ? LIMIT 1")
    .get(resourceId) as Record<string, unknown> | undefined;
  return row ? mapLessonResource(row) : null;
}

export function addLessonResource(
  input: AddLessonResourceInput,
): { ok: true; id: number; resource: LessonResourceItem } | { ok: false; error: string } {
  if (!VALID_RESOURCE_KINDS.has(input.kind)) {
    return { ok: false, error: "Tipo de recurso no válido." };
  }

  const title = input.title.trim();
  if (!title || title.length > 160) {
    return { ok: false, error: "El título del recurso debe tener entre 1 y 160 caracteres." };
  }

  const db = getDb();
  const lesson = db
    .prepare("SELECT id, course_id FROM course_lessons WHERE id = ? LIMIT 1")
    .get(input.lessonId) as { id: number; course_id: number } | undefined;
  if (!lesson || Number(lesson.course_id) !== input.courseId) {
    return { ok: false, error: "La lección indicada no pertenece a este curso." };
  }

  let fileName = "";
  let mimeType = "";
  let sizeBytes = 0;
  let url = "";

  if (input.kind === "enlace") {
    const normalized = normalizeHttpUrl(input.url);
    if (!normalized) {
      return { ok: false, error: "Ingresa una URL válida que comience con http:// o https://." };
    }
    url = normalized;
  } else {
    const candidateFile = (input.fileName ?? "").trim();
    if (!candidateFile || !isValidLmsFileName(candidateFile)) {
      return { ok: false, error: "Nombre de archivo del recurso inválido." };
    }
    fileName = candidateFile;
    mimeType = (input.mimeType ?? "").trim().slice(0, 120);
    sizeBytes = Math.max(0, Math.round(input.sizeBytes ?? 0));
  }

  const maxPos = (
    db
      .prepare("SELECT COALESCE(MAX(position), 0) AS m FROM lesson_resources WHERE lesson_id = ?")
      .get(input.lessonId) as { m: number }
  ).m;
  const now = Date.now();

  const res = db
    .prepare(
      `INSERT INTO lesson_resources (
        lesson_id, course_id, kind, title, file_name, mime_type, size_bytes, url, position, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.lessonId,
      input.courseId,
      input.kind,
      title,
      fileName,
      mimeType,
      sizeBytes,
      url,
      maxPos + 10,
      now,
    );

  const id = Number(res.lastInsertRowid);
  const resource = getLessonResourceById(id)!;
  return { ok: true, id, resource };
}

export function deleteLessonResource(
  resourceId: number,
): { ok: true; deletedFileName: string | null } | { ok: false; error: string } {
  const existing = getLessonResourceById(resourceId);
  if (!existing) return { ok: false, error: "Recurso no encontrado." };

  getDb().prepare("DELETE FROM lesson_resources WHERE id = ?").run(resourceId);

  const deletedFileName =
    existing.fileName && !isLmsFileReferencedAnywhere(existing.fileName)
      ? existing.fileName
      : null;

  return { ok: true, deletedFileName };
}

export function canUserAccessLessonResource(
  resourceId: number,
  user: AuthUser | null,
):
  | { allowed: true; resource: LessonResourceItem }
  | { allowed: false; status: 401 | 403 | 404 } {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT r.*, l.is_preview, c.status AS course_status
       FROM lesson_resources r
       JOIN course_lessons l ON l.id = r.lesson_id
       JOIN courses c ON c.id = r.course_id
       WHERE r.id = ?
       LIMIT 1`,
    )
    .get(resourceId) as
    | (Record<string, unknown> & { is_preview: number; course_status: string })
    | undefined;

  if (!row) return { allowed: false, status: 404 };
  const resource = mapLessonResource(row);

  if (user?.role === "admin") {
    return { allowed: true, resource };
  }

  if (row.course_status !== "publicado") {
    return { allowed: false, status: 404 };
  }

  if (Number(row.is_preview) === 1) {
    return { allowed: true, resource };
  }

  if (!user) {
    return { allowed: false, status: 401 };
  }

  const enrollment = db
    .prepare(
      `SELECT status FROM enrollments
       WHERE user_id = ? AND course_id = ? AND status = 'activa'
       LIMIT 1`,
    )
    .get(user.id, resource.courseId);

  if (!enrollment) {
    return { allowed: false, status: 403 };
  }

  return { allowed: true, resource };
}

// ============================================================
// Exámenes, preguntas y entregas
// ============================================================

export function getCourseExamById(examId: number): CourseExamItem | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM course_exams WHERE id = ? LIMIT 1")
    .get(examId) as Record<string, unknown> | undefined;
  if (!row) return null;

  const qRows = db
    .prepare("SELECT * FROM exam_questions WHERE exam_id = ? ORDER BY position ASC, id ASC")
    .all(examId) as Array<Record<string, unknown>>;

  return mapCourseExam(row, qRows.map(mapExamQuestion));
}

export function upsertCourseExam(
  input: UpsertCourseExamInput,
):
  | { ok: true; id: number; replacedAttachmentFile?: string | null }
  | { ok: false; error: string } {
  const title = input.title.trim();
  if (title.length < 2 || title.length > 160) {
    return { ok: false, error: "El título del examen debe tener entre 2 y 160 caracteres." };
  }

  const db = getDb();
  const course = db.prepare("SELECT id FROM courses WHERE id = ? LIMIT 1").get(input.courseId);
  if (!course) return { ok: false, error: "El curso seleccionado no existe." };

  const mod = db
    .prepare("SELECT id, course_id FROM course_modules WHERE id = ? LIMIT 1")
    .get(input.moduleId) as { id: number; course_id: number } | undefined;
  if (!mod || Number(mod.course_id) !== input.courseId) {
    return { ok: false, error: "El segmento seleccionado no pertenece a este curso." };
  }

  const existing = input.id ? getCourseExamById(input.id) : null;
  if (input.id) {
    if (!existing) return { ok: false, error: "Examen no encontrado." };
    if (existing.courseId !== input.courseId) {
      return { ok: false, error: "El examen no pertenece al curso indicado." };
    }
  }

  const passingScore =
    input.passingScore !== undefined
      ? Number(input.passingScore)
      : existing
        ? existing.passingScore
        : 70;
  if (!Number.isInteger(passingScore) || passingScore < 0 || passingScore > 100) {
    return { ok: false, error: "La calificación mínima debe ser un entero entre 0 y 100." };
  }

  const autoApproveExternal =
    input.autoApproveExternal !== undefined
      ? input.autoApproveExternal
      : existing
        ? existing.autoApproveExternal
        : false;

  const instructions =
    input.instructions !== undefined
      ? input.instructions.trim()
      : existing
        ? existing.instructions
        : "";

  const attachmentFile =
    input.attachmentFile !== undefined
      ? input.attachmentFile.trim()
      : existing
        ? existing.attachmentFile
        : "";
  if (attachmentFile && !isValidLmsFileName(attachmentFile)) {
    return { ok: false, error: "Nombre de archivo adjunto del examen inválido." };
  }

  const attachmentName =
    input.attachmentFile !== undefined
      ? attachmentFile
        ? (input.attachmentName ?? "").trim().slice(0, 200)
        : ""
      : existing
        ? existing.attachmentName
        : "";
  const attachmentMime =
    input.attachmentFile !== undefined
      ? attachmentFile
        ? (input.attachmentMime ?? "").trim().slice(0, 120)
        : ""
      : existing
        ? existing.attachmentMime
        : "";
  const attachmentSizeBytes =
    input.attachmentFile !== undefined
      ? attachmentFile
        ? Math.max(0, Math.round(input.attachmentSizeBytes ?? 0))
        : 0
      : existing
        ? existing.attachmentSizeBytes
        : 0;

  let externalUrl = existing ? existing.externalUrl : "";
  if (input.externalUrl !== undefined) {
    const normalized = normalizeHttpUrl(input.externalUrl);
    if (normalized === null) {
      return { ok: false, error: "El enlace externo debe comenzar con http:// o https://." };
    }
    externalUrl = normalized;
  }

  const externalLabel =
    input.externalLabel !== undefined
      ? input.externalLabel.trim().slice(0, 160)
      : existing
        ? existing.externalLabel
        : "";

  let normalizedQuestions: Array<{
    kind: ExamQuestionKind;
    prompt: string;
    options: string[];
    correctOptionIndex: number | null;
  }> | null = null;

  if (input.questions !== undefined) {
    normalizedQuestions = [];
    for (let i = 0; i < input.questions.length; i++) {
      const q = input.questions[i];
      if (!VALID_QUESTION_KINDS.has(q.kind)) {
        return { ok: false, error: `La pregunta ${i + 1} tiene un tipo inválido.` };
      }
      const prompt = (q.prompt ?? "").trim();
      if (prompt.length < 2) {
        return { ok: false, error: `Escribe el enunciado de la pregunta ${i + 1}.` };
      }

      if (q.kind === "opcion_multiple") {
        const options = Array.isArray(q.options)
          ? q.options.map((opt) => String(opt).trim()).filter(Boolean)
          : [];
        if (options.length < 2) {
          return {
            ok: false,
            error: `La pregunta ${i + 1} de opción múltiple necesita al menos 2 opciones.`,
          };
        }
        const correctIdx = q.correctOptionIndex;
        if (
          correctIdx === null ||
          correctIdx === undefined ||
          !Number.isInteger(correctIdx) ||
          correctIdx < 0 ||
          correctIdx >= options.length
        ) {
          return {
            ok: false,
            error: `Selecciona la opción correcta válida para la pregunta ${i + 1}.`,
          };
        }
        normalizedQuestions.push({
          kind: "opcion_multiple",
          prompt,
          options,
          correctOptionIndex: correctIdx,
        });
      } else {
        normalizedQuestions.push({
          kind: "abierta",
          prompt,
          options: [],
          correctOptionIndex: null,
        });
      }
    }
  }

  const effectiveQuestionCount =
    normalizedQuestions !== null
      ? normalizedQuestions.length
      : existing
        ? existing.questions.length
        : 0;

  if (effectiveQuestionCount === 0 && !attachmentFile && !externalUrl) {
    return {
      ok: false,
      error: "El examen debe incluir al menos una pregunta, un archivo adjunto o un enlace externo.",
    };
  }

  const now = Date.now();
  let examId = 0;

  db.exec("BEGIN IMMEDIATE");
  try {
    if (existing) {
      const movedSegment = existing.moduleId !== input.moduleId;
      let position = input.position ?? existing.position;
      if (movedSegment && input.position === undefined) {
        const maxPos = (
          db
            .prepare("SELECT COALESCE(MAX(position), 0) AS m FROM course_exams WHERE module_id = ?")
            .get(input.moduleId) as { m: number }
        ).m;
        position = maxPos + 10;
      }

      db.prepare(
        `UPDATE course_exams
         SET module_id = ?, title = ?, instructions = ?, passing_score = ?,
             auto_approve_external = ?, attachment_file = ?, attachment_name = ?,
             attachment_mime = ?, attachment_size_bytes = ?, external_url = ?,
             external_label = ?, position = ?, updated_at = ?
         WHERE id = ?`,
      ).run(
        input.moduleId,
        title,
        instructions,
        passingScore,
        autoApproveExternal ? 1 : 0,
        attachmentFile,
        attachmentName,
        attachmentMime,
        attachmentSizeBytes,
        externalUrl,
        externalLabel,
        position,
        now,
        existing.id,
      );
      examId = existing.id;
    } else {
      const maxPos = (
        db
          .prepare("SELECT COALESCE(MAX(position), 0) AS m FROM course_exams WHERE module_id = ?")
          .get(input.moduleId) as { m: number }
      ).m;
      const position = input.position ?? maxPos + 10;

      const res = db
        .prepare(
          `INSERT INTO course_exams (
            course_id, module_id, title, instructions, passing_score,
            auto_approve_external, attachment_file, attachment_name,
            attachment_mime, attachment_size_bytes, external_url, external_label,
            position, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          input.courseId,
          input.moduleId,
          title,
          instructions,
          passingScore,
          autoApproveExternal ? 1 : 0,
          attachmentFile,
          attachmentName,
          attachmentMime,
          attachmentSizeBytes,
          externalUrl,
          externalLabel,
          position,
          now,
          now,
        );
      examId = Number(res.lastInsertRowid);
    }

    if (normalizedQuestions !== null) {
      db.prepare("DELETE FROM exam_questions WHERE exam_id = ?").run(examId);
      const insertQ = db.prepare(
        `INSERT INTO exam_questions (
          exam_id, kind, prompt, options_json, correct_option_index, position, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      );
      for (let i = 0; i < normalizedQuestions.length; i++) {
        const q = normalizedQuestions[i];
        insertQ.run(
          examId,
          q.kind,
          q.prompt,
          JSON.stringify(q.options),
          q.correctOptionIndex,
          (i + 1) * 10,
          now,
        );
      }
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  const replacedAttachmentFile =
    existing &&
    existing.attachmentFile &&
    existing.attachmentFile !== attachmentFile &&
    !isLmsFileReferencedAnywhere(existing.attachmentFile)
      ? existing.attachmentFile
      : null;

  return { ok: true, id: examId, replacedAttachmentFile };
}

export function deleteCourseExam(
  examId: number,
): { ok: true; deletedFiles: string[] } | { ok: false; error: string } {
  const db = getDb();
  const existing = getCourseExamById(examId);
  if (!existing) return { ok: false, error: "Examen no encontrado." };

  const attemptRows = db
    .prepare(
      "SELECT DISTINCT submission_file FROM exam_attempts WHERE exam_id = ? AND submission_file != ''",
    )
    .all(examId) as Array<{ submission_file: string }>;

  const candidateFiles = Array.from(
    new Set([
      ...(existing.attachmentFile ? [existing.attachmentFile] : []),
      ...attemptRows.map((r) => r.submission_file),
    ]),
  );

  db.prepare("DELETE FROM course_exams WHERE id = ?").run(examId);

  const deletedFiles = candidateFiles.filter((f) => !isLmsFileReferencedAnywhere(f));
  return { ok: true, deletedFiles };
}

export function canUserAccessExamFile(
  examId: number,
  user: AuthUser | null,
):
  | { allowed: true; fileName: string; originalName: string; mimeType: string }
  | { allowed: false; status: 401 | 403 | 404 } {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT e.course_id, e.attachment_file, e.attachment_name, e.attachment_mime, c.status AS course_status
       FROM course_exams e
       JOIN courses c ON c.id = e.course_id
       WHERE e.id = ?
       LIMIT 1`,
    )
    .get(examId) as
    | {
        course_id: number;
        attachment_file: string;
        attachment_name: string;
        attachment_mime: string;
        course_status: string;
      }
    | undefined;

  if (!row || !row.attachment_file) return { allowed: false, status: 404 };

  if (user?.role === "admin") {
    return {
      allowed: true,
      fileName: row.attachment_file,
      originalName: row.attachment_name || row.attachment_file,
      mimeType: row.attachment_mime || "application/octet-stream",
    };
  }

  if (row.course_status !== "publicado") return { allowed: false, status: 404 };
  if (!user) return { allowed: false, status: 401 };

  const enrollment = db
    .prepare(
      `SELECT status FROM enrollments
       WHERE user_id = ? AND course_id = ? AND status = 'activa'
       LIMIT 1`,
    )
    .get(user.id, Number(row.course_id));

  if (!enrollment) return { allowed: false, status: 403 };

  return {
    allowed: true,
    fileName: row.attachment_file,
    originalName: row.attachment_name || row.attachment_file,
    mimeType: row.attachment_mime || "application/octet-stream",
  };
}

export function getExamAttemptById(attemptId: number): ExamAttemptRecord | null {
  const row = getDb()
    .prepare(
      `SELECT
        ea.*,
        u.full_name AS student_name,
        u.email AS student_email,
        c.title AS course_title,
        c.slug AS course_slug,
        m.title AS segment_title,
        ex.title AS exam_title
       FROM exam_attempts ea
       JOIN users u ON u.id = ea.user_id
       JOIN courses c ON c.id = ea.course_id
       JOIN course_exams ex ON ex.id = ea.exam_id
       JOIN course_modules m ON m.id = ex.module_id
       WHERE ea.id = ?
       LIMIT 1`,
    )
    .get(attemptId) as Record<string, unknown> | undefined;

  return row ? mapExamAttempt(row) : null;
}

export function canUserAccessAttemptFile(
  attemptId: number,
  user: AuthUser | null,
):
  | { allowed: true; fileName: string; originalName: string; mimeType: string }
  | { allowed: false; status: 401 | 403 | 404 } {
  const row = getDb()
    .prepare(
      `SELECT user_id, submission_file, submission_name, submission_mime
       FROM exam_attempts
       WHERE id = ?
       LIMIT 1`,
    )
    .get(attemptId) as
    | {
        user_id: number;
        submission_file: string;
        submission_name: string;
        submission_mime: string;
      }
    | undefined;

  if (!row || !row.submission_file) return { allowed: false, status: 404 };
  if (!user) return { allowed: false, status: 401 };

  if (user.role === "admin" || user.id === Number(row.user_id)) {
    return {
      allowed: true,
      fileName: row.submission_file,
      originalName: row.submission_name || row.submission_file,
      mimeType: row.submission_mime || "application/octet-stream",
    };
  }

  return { allowed: false, status: 403 };
}

export function listUserExamAttemptsForCourse(
  userId: number,
  courseId: number,
): ExamAttemptRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT ea.*, ex.title AS exam_title, m.title AS segment_title
       FROM exam_attempts ea
       JOIN course_exams ex ON ex.id = ea.exam_id
       JOIN course_modules m ON m.id = ex.module_id
       WHERE ea.user_id = ? AND ea.course_id = ?
       ORDER BY ea.submitted_at DESC, ea.id DESC`,
    )
    .all(userId, courseId) as Array<Record<string, unknown>>;
  return rows.map(mapExamAttempt);
}

export function submitExamAttempt(
  input: SubmitExamAttemptInput,
):
  | { ok: true; attempt: ExamAttemptRecord; progress: CourseProgressSummary }
  | { ok: false; error: string } {
  const db = getDb();
  const exam = getCourseExamById(input.examId);
  if (!exam) return { ok: false, error: "Examen no encontrado." };

  const user = db
    .prepare("SELECT id, role, active FROM users WHERE id = ? LIMIT 1")
    .get(input.userId) as { id: number; role: string; active: number } | undefined;
  if (!user || user.active !== 1) {
    return { ok: false, error: "Usuario no autorizado." };
  }

  if (user.role !== "admin") {
    const course = db
      .prepare("SELECT status FROM courses WHERE id = ? LIMIT 1")
      .get(exam.courseId) as { status: string } | undefined;
    if (!course || course.status !== "publicado") {
      return { ok: false, error: "Este curso no está disponible." };
    }
    const enrollment = db
      .prepare(
        `SELECT id, status FROM enrollments
         WHERE user_id = ? AND course_id = ? AND status = 'activa'
         LIMIT 1`,
      )
      .get(input.userId, exam.courseId);
    if (!enrollment) {
      return { ok: false, error: "No tienes acceso activo a este curso." };
    }
  }

  const submissionFile = (input.submissionFile ?? "").trim();
  if (submissionFile && !isValidLmsFileName(submissionFile)) {
    return { ok: false, error: "Nombre de archivo de entrega inválido." };
  }

  const answers = input.answers ?? {};
  const normalizedAnswers: Record<string, string | number> = {};
  let mcCorrect = 0;
  let mcTotal = 0;
  let openCount = 0;

  for (const q of exam.questions) {
    const raw = answers[String(q.id)];
    if (q.kind === "opcion_multiple") {
      if (raw === undefined || raw === null || (typeof raw === "string" && raw.trim() === "")) {
        return { ok: false, error: `Responde todas las preguntas obligatorias antes de enviar.` };
      }
      const selected = Number(raw);
      if (!Number.isInteger(selected) || selected < 0 || selected >= q.options.length) {
        return { ok: false, error: `Respuesta inválida en una pregunta de opción múltiple.` };
      }
      mcTotal++;
      if (q.correctOptionIndex !== null && selected === q.correctOptionIndex) {
        mcCorrect++;
      }
      normalizedAnswers[String(q.id)] = selected;
    } else {
      const text = typeof raw === "string" ? raw.trim() : String(raw ?? "").trim();
      if (!text) {
        return { ok: false, error: `Responde todas las preguntas abiertas antes de enviar.` };
      }
      openCount++;
      normalizedAnswers[String(q.id)] = text.slice(0, 4000);
    }
  }

  const scorePercent = mcTotal > 0 ? Math.round((mcCorrect / mcTotal) * 100) : null;

  let status: ExamAttemptStatus;
  if (mcTotal > 0 && openCount === 0) {
    status = (scorePercent ?? 0) >= exam.passingScore ? "aprobado" : "reprobado";
  } else if (openCount > 0) {
    if (mcTotal > 0 && (scorePercent ?? 0) < exam.passingScore) {
      status = "reprobado";
    } else if (exam.autoApproveExternal) {
      status = "aprobado";
    } else {
      status = "pendiente_revision";
    }
  } else {
    status = exam.autoApproveExternal ? "aprobado" : "pendiente_revision";
  }

  const now = Date.now();
  const reviewedAt = status === "pendiente_revision" ? null : now;
  const studentNote = (input.studentNote ?? "").trim().slice(0, 2000);
  const submissionName = submissionFile ? (input.submissionName ?? "").trim().slice(0, 200) : "";
  const submissionMime = submissionFile ? (input.submissionMime ?? "").trim().slice(0, 120) : "";
  const submissionSizeBytes = submissionFile
    ? Math.max(0, Math.round(input.submissionSizeBytes ?? 0))
    : 0;

  const res = db
    .prepare(
      `INSERT INTO exam_attempts (
        exam_id, course_id, user_id, answers_json, student_note,
        submission_file, submission_name, submission_mime, submission_size_bytes,
        mc_correct, mc_total, score_percent, status, reviewer_note,
        submitted_at, reviewed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)`,
    )
    .run(
      exam.id,
      exam.courseId,
      input.userId,
      JSON.stringify(normalizedAnswers),
      studentNote,
      submissionFile,
      submissionName,
      submissionMime,
      submissionSizeBytes,
      mcCorrect,
      mcTotal,
      scorePercent,
      status,
      now,
      reviewedAt,
    );

  const attempt = getExamAttemptById(Number(res.lastInsertRowid))!;
  const detail = getCourseDetailById(exam.courseId)!;
  const completedSet = getUserCompletedLessonIdSet(input.userId, exam.courseId);
  const { approvedExamIds, pendingExamIds } = getUserExamStatusSets(input.userId, exam.courseId);
  const progress = computeCourseProgress(detail, completedSet, approvedExamIds, pendingExamIds);

  return { ok: true, attempt, progress };
}

export function reviewExamAttempt(input: {
  attemptId: number;
  status: "aprobado" | "reprobado";
  reviewerNote?: string;
}): { ok: true; attempt: ExamAttemptRecord } | { ok: false; error: string } {
  if (input.status !== "aprobado" && input.status !== "reprobado") {
    return { ok: false, error: "Estado de revisión no válido." };
  }

  const existing = getExamAttemptById(input.attemptId);
  if (!existing) return { ok: false, error: "Entrega de examen no encontrada." };

  const note = (input.reviewerNote ?? "").trim().slice(0, 2000);
  getDb()
    .prepare(
      `UPDATE exam_attempts
       SET status = ?, reviewer_note = ?, reviewed_at = ?
       WHERE id = ?`,
    )
    .run(input.status, note, Date.now(), input.attemptId);

  return { ok: true, attempt: getExamAttemptById(input.attemptId)! };
}

export function listExamAttemptsForAdmin(filters?: {
  status?: ExamAttemptStatus | "todos";
  courseId?: number;
}): ExamAttemptRecord[] {
  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (filters?.status && filters.status !== "todos") {
    clauses.push("ea.status = ?");
    params.push(filters.status);
  }
  if (filters?.courseId) {
    clauses.push("ea.course_id = ?");
    params.push(filters.courseId);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";

  const rows = getDb()
    .prepare(
      `SELECT
        ea.*,
        u.full_name AS student_name,
        u.email AS student_email,
        c.title AS course_title,
        c.slug AS course_slug,
        m.title AS segment_title,
        ex.title AS exam_title
       FROM exam_attempts ea
       JOIN users u ON u.id = ea.user_id
       JOIN courses c ON c.id = ea.course_id
       JOIN course_exams ex ON ex.id = ea.exam_id
       JOIN course_modules m ON m.id = ex.module_id
       ${where}
       ORDER BY
         CASE ea.status WHEN 'pendiente_revision' THEN 0 WHEN 'reprobado' THEN 1 ELSE 2 END,
         ea.submitted_at DESC,
         ea.id DESC`,
    )
    .all(...params) as Array<Record<string, unknown>>;

  return rows.map(mapExamAttempt);
}

// ============================================================
// Inscripciones y progreso (alumnos y admin)
// ============================================================

export function requestEnrollment(
  userId: number,
  courseId: number,
  paymentNote?: string,
): { ok: true; id: number; status: EnrollmentStatus } | { ok: false; error: string } {
  const db = getDb();
  const user = db
    .prepare("SELECT id, active FROM users WHERE id = ? LIMIT 1")
    .get(userId) as { id: number; active: number } | undefined;
  if (!user || user.active !== 1) {
    return { ok: false, error: "Cuenta de usuario no válida." };
  }

  const course = db
    .prepare("SELECT id, status FROM courses WHERE id = ? LIMIT 1")
    .get(courseId) as { id: number; status: string } | undefined;
  if (!course || course.status !== "publicado") {
    return { ok: false, error: "Este curso no está disponible para inscripción." };
  }

  const note = (paymentNote ?? "").trim().slice(0, 500);
  const now = Date.now();
  const existing = db
    .prepare("SELECT id, status, payment_note FROM enrollments WHERE user_id = ? AND course_id = ? LIMIT 1")
    .get(userId, courseId) as { id: number; status: string; payment_note: string } | undefined;

  if (existing) {
    const status = parseEnrollmentStatus(existing.status);
    if (status === "activa") {
      return { ok: true, id: Number(existing.id), status: "activa" };
    }
    if (status === "pendiente") {
      if (note) {
        db.prepare("UPDATE enrollments SET payment_note = ?, updated_at = ? WHERE id = ?").run(
          note,
          now,
          existing.id,
        );
      }
      return { ok: true, id: Number(existing.id), status: "pendiente" };
    }
    // revocada -> vuelve a pendiente
    db.prepare(
      `UPDATE enrollments
       SET status = 'pendiente', payment_note = ?, requested_at = ?, revoked_at = NULL, updated_at = ?
       WHERE id = ?`,
    ).run(note || existing.payment_note, now, now, existing.id);
    return { ok: true, id: Number(existing.id), status: "pendiente" };
  }

  const res = db
    .prepare(
      `INSERT INTO enrollments (user_id, course_id, status, payment_note, requested_at, updated_at)
       VALUES (?, ?, 'pendiente', ?, ?, ?)`,
    )
    .run(userId, courseId, note, now, now);

  return { ok: true, id: Number(res.lastInsertRowid), status: "pendiente" };
}

export function setEnrollmentStatus(
  enrollmentId: number,
  status: EnrollmentStatus,
  paymentNote?: string,
): { ok: true; status: EnrollmentStatus } | { ok: false; error: string } {
  const db = getDb();
  const existing = db
    .prepare("SELECT id, payment_note, activated_at FROM enrollments WHERE id = ? LIMIT 1")
    .get(enrollmentId) as
    | { id: number; payment_note: string; activated_at: number | null }
    | undefined;
  if (!existing) return { ok: false, error: "Inscripción no encontrada." };

  const now = Date.now();
  const finalNote =
    paymentNote !== undefined ? paymentNote.trim().slice(0, 500) : existing.payment_note;

  if (status === "activa") {
    db.prepare(
      `UPDATE enrollments
       SET status = 'activa', payment_note = ?, activated_at = ?, revoked_at = NULL, updated_at = ?
       WHERE id = ?`,
    ).run(finalNote, now, now, enrollmentId);
  } else if (status === "revocada") {
    db.prepare(
      `UPDATE enrollments
       SET status = 'revocada', payment_note = ?, revoked_at = ?, updated_at = ?
       WHERE id = ?`,
    ).run(finalNote, now, now, enrollmentId);
  } else {
    db.prepare(
      `UPDATE enrollments
       SET status = 'pendiente', payment_note = ?, revoked_at = NULL, updated_at = ?
       WHERE id = ?`,
    ).run(finalNote, now, enrollmentId);
  }

  return { ok: true, status };
}

export function enrollStudentByEmail(
  email: string,
  courseId: number,
  status: "activa" | "pendiente" = "activa",
  paymentNote?: string,
): { ok: true; id: number; status: EnrollmentStatus } | { ok: false; error: string } {
  const user = findUserByEmail(email);
  if (!user) {
    return { ok: false, error: "No existe una cuenta activa registrada con ese correo." };
  }

  const db = getDb();
  const course = db.prepare("SELECT id FROM courses WHERE id = ? LIMIT 1").get(courseId);
  if (!course) {
    return { ok: false, error: "Curso no encontrado." };
  }

  const existing = db
    .prepare("SELECT id FROM enrollments WHERE user_id = ? AND course_id = ? LIMIT 1")
    .get(user.id, courseId) as { id: number } | undefined;

  if (existing) {
    const res = setEnrollmentStatus(Number(existing.id), status, paymentNote);
    if (!res.ok) return res;
    return { ok: true, id: Number(existing.id), status: res.status };
  }

  const now = Date.now();
  const note = (paymentNote ?? "").trim().slice(0, 500);
  const res = db
    .prepare(
      `INSERT INTO enrollments (user_id, course_id, status, payment_note, requested_at, activated_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(user.id, courseId, status, note, now, status === "activa" ? now : null, now);

  return { ok: true, id: Number(res.lastInsertRowid), status };
}

export function listEnrollments(filter?: {
  status?: EnrollmentStatus;
  courseId?: number;
}): EnrollmentRecord[] {
  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (filter?.status) {
    clauses.push("e.status = ?");
    params.push(filter.status);
  }
  if (filter?.courseId) {
    clauses.push("e.course_id = ?");
    params.push(filter.courseId);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";

  const rows = getDb()
    .prepare(
      `SELECT
        e.*,
        u.full_name AS student_name,
        u.email AS student_email,
        u.phone AS student_phone,
        c.title AS course_title,
        c.slug AS course_slug
       FROM enrollments e
       JOIN users u ON u.id = e.user_id
       JOIN courses c ON c.id = e.course_id
       ${where}
       ORDER BY
         CASE e.status WHEN 'pendiente' THEN 0 WHEN 'activa' THEN 1 ELSE 2 END,
         e.requested_at DESC`,
    )
    .all(...params) as Array<Record<string, unknown>>;

  const courseCache = new Map<number, CourseDetail | null>();
  return rows.map((row) => {
    const courseId = Number(row.course_id);
    const userId = Number(row.user_id);
    let detail = courseCache.get(courseId);
    if (detail === undefined) {
      detail = getCourseDetailById(courseId);
      courseCache.set(courseId, detail);
    }
    if (!detail) return mapEnrollment(row);

    const completedSet = getUserCompletedLessonIdSet(userId, courseId);
    const { approvedExamIds, pendingExamIds } = getUserExamStatusSets(userId, courseId);
    const progress = computeCourseProgress(detail, completedSet, approvedExamIds, pendingExamIds);

    return mapEnrollment(row, {
      completedLessons: progress.totalConsolidatedLessons,
      totalLessons: progress.totalCountableLessons,
      progressPercent: progress.progressPercent,
    });
  });
}

export function listStudentCourses(userId: number): StudentCourseCard[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT
        e.id AS enrollment_id,
        e.course_id,
        e.status AS enrollment_status,
        e.requested_at,
        e.activated_at,
        e.last_lesson_id,
        c.slug AS course_slug,
        c.title AS course_title,
        c.subtitle AS course_subtitle,
        c.cover_image_url,
        c.level,
        (SELECT COALESCE(SUM(l.video_duration_sec), 0) FROM course_lessons l WHERE l.course_id = c.id) AS total_duration_sec
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       WHERE e.user_id = ?
         AND e.status IN ('activa', 'pendiente')
         AND c.status = 'publicado'
       ORDER BY
         CASE e.status WHEN 'activa' THEN 0 ELSE 1 END,
         COALESCE(e.activated_at, e.requested_at) DESC`,
    )
    .all(userId) as Array<Record<string, unknown>>;

  return rows.map((row) => {
    const courseId = Number(row.course_id);
    const detail = getCourseDetailById(courseId);
    const completedSet = getUserCompletedLessonIdSet(userId, courseId);
    const { approvedExamIds, pendingExamIds } = getUserExamStatusSets(userId, courseId);

    const orderedLessons = detail ? detail.modules.flatMap((m) => m.lessons) : [];
    const progress = detail
      ? computeCourseProgress(detail, completedSet, approvedExamIds, pendingExamIds)
      : {
          totalCountableLessons: 0,
          totalCompletedCountableLessons: 0,
          totalConsolidatedLessons: 0,
          progressPercent: 0,
          segments: [],
        };

    const lastLessonId =
      row.last_lesson_id === null || row.last_lesson_id === undefined
        ? null
        : Number(row.last_lesson_id);

    const firstUncompleted = orderedLessons.find((l) => !completedSet.has(l.id));
    const lastMatch = lastLessonId ? orderedLessons.find((l) => l.id === lastLessonId) : undefined;
    const nextLesson = firstUncompleted ?? lastMatch ?? orderedLessons[0] ?? null;

    return {
      enrollmentId: Number(row.enrollment_id),
      courseId,
      courseSlug: String(row.course_slug),
      courseTitle: String(row.course_title),
      courseSubtitle: String(row.course_subtitle ?? ""),
      coverImageUrl: String(row.cover_image_url ?? ""),
      level: parseLevel(row.level),
      enrollmentStatus: parseEnrollmentStatus(row.enrollment_status),
      requestedAt: Number(row.requested_at),
      activatedAt:
        row.activated_at === null || row.activated_at === undefined ? null : Number(row.activated_at),
      totalLessons: progress.totalCountableLessons,
      completedLessons: progress.totalConsolidatedLessons,
      progressPercent: progress.progressPercent,
      totalDurationSec: Number(row.total_duration_sec ?? 0),
      lastLessonId,
      nextLessonSlug: nextLesson ? nextLesson.slug : null,
      nextLessonTitle: nextLesson ? nextLesson.title : null,
    };
  });
}

export function setLessonCompleted(
  userId: number,
  lessonId: number,
  completed: boolean,
):
  | {
      ok: true;
      completedCount: number;
      totalLessons: number;
      progressPercent: number;
      progress: CourseProgressSummary;
    }
  | { ok: false; error: string } {
  const db = getDb();
  const lesson = getLessonById(lessonId);
  if (!lesson) {
    return { ok: false, error: "Lección no encontrada." };
  }

  const user = db
    .prepare("SELECT id, role, active FROM users WHERE id = ? LIMIT 1")
    .get(userId) as { id: number; role: string; active: number } | undefined;
  if (!user || user.active !== 1) {
    return { ok: false, error: "Usuario no autorizado." };
  }

  if (user.role !== "admin") {
    const enrollment = db
      .prepare("SELECT id, status FROM enrollments WHERE user_id = ? AND course_id = ? LIMIT 1")
      .get(userId, lesson.courseId) as { id: number; status: string } | undefined;
    if (!enrollment || enrollment.status !== "activa") {
      return { ok: false, error: "No tienes acceso activo a este curso." };
    }
  }

  const now = Date.now();
  if (completed) {
    db.prepare(
      `INSERT OR IGNORE INTO lesson_progress (user_id, lesson_id, course_id, completed_at)
       VALUES (?, ?, ?, ?)`,
    ).run(userId, lesson.id, lesson.courseId, now);
  } else {
    db.prepare("DELETE FROM lesson_progress WHERE user_id = ? AND lesson_id = ?").run(
      userId,
      lesson.id,
    );
  }

  db.prepare(
    `UPDATE enrollments
     SET last_lesson_id = ?, updated_at = ?
     WHERE user_id = ? AND course_id = ?`,
  ).run(lesson.id, now, userId, lesson.courseId);

  const detail = getCourseDetailById(lesson.courseId)!;
  const completedSet = getUserCompletedLessonIdSet(userId, lesson.courseId);
  const { approvedExamIds, pendingExamIds } = getUserExamStatusSets(userId, lesson.courseId);
  const progress = computeCourseProgress(detail, completedSet, approvedExamIds, pendingExamIds);

  return {
    ok: true,
    completedCount: progress.totalConsolidatedLessons,
    totalLessons: progress.totalCountableLessons,
    progressPercent: progress.progressPercent,
    progress,
  };
}

export function recordLastLesson(userId: number, courseId: number, lessonId: number): void {
  const db = getDb();
  const lesson = db
    .prepare("SELECT id FROM course_lessons WHERE id = ? AND course_id = ? LIMIT 1")
    .get(lessonId, courseId);
  if (!lesson) return;

  db.prepare(
    `UPDATE enrollments
     SET last_lesson_id = ?, updated_at = ?
     WHERE user_id = ? AND course_id = ?`,
  ).run(lessonId, Date.now(), userId, courseId);
}

export function canUserStreamLessonVideo(
  lessonId: number,
  user: AuthUser | null,
): { allowed: true; videoFile: string } | { allowed: false; status: 401 | 403 | 404 } {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT l.course_id, l.video_file, l.is_preview, c.status AS course_status
       FROM course_lessons l
       JOIN courses c ON c.id = l.course_id
       WHERE l.id = ?
       LIMIT 1`,
    )
    .get(lessonId) as
    | { course_id: number; video_file: string; is_preview: number; course_status: string }
    | undefined;

  if (!row || !row.video_file) {
    return { allowed: false, status: 404 };
  }

  if (user?.role === "admin") {
    return { allowed: true, videoFile: row.video_file };
  }

  if (row.course_status !== "publicado") {
    return { allowed: false, status: 404 };
  }

  if (Number(row.is_preview) === 1) {
    return { allowed: true, videoFile: row.video_file };
  }

  if (!user) {
    return { allowed: false, status: 401 };
  }

  const enrollment = db
    .prepare(
      `SELECT status FROM enrollments
       WHERE user_id = ? AND course_id = ? AND status = 'activa'
       LIMIT 1`,
    )
    .get(user.id, Number(row.course_id));

  if (!enrollment) {
    return { allowed: false, status: 403 };
  }

  return { allowed: true, videoFile: row.video_file };
}

export function countLmsStats(): LmsStats {
  const db = getDb();
  const courseRows = db
    .prepare("SELECT status, COUNT(*) AS c FROM courses GROUP BY status")
    .all() as Array<{ status: string; c: number }>;
  const enrollRows = db
    .prepare("SELECT status, COUNT(*) AS c FROM enrollments GROUP BY status")
    .all() as Array<{ status: string; c: number }>;
  const studentRow = db
    .prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'student' AND active = 1")
    .get() as { c: number };
  const pendingAttemptsRow = db
    .prepare("SELECT COUNT(*) AS c FROM exam_attempts WHERE status = 'pendiente_revision'")
    .get() as { c: number };

  const stats: LmsStats = {
    cursosPublicados: 0,
    cursosBorrador: 0,
    inscripcionesPendientes: 0,
    inscripcionesActivas: 0,
    totalAlumnos: Number(studentRow.c ?? 0),
    entregasPendientes: Number(pendingAttemptsRow.c ?? 0),
  };

  for (const r of courseRows) {
    if (r.status === "publicado") stats.cursosPublicados = Number(r.c);
    if (r.status === "borrador") stats.cursosBorrador = Number(r.c);
  }
  for (const r of enrollRows) {
    if (r.status === "pendiente") stats.inscripcionesPendientes = Number(r.c);
    if (r.status === "activa") stats.inscripcionesActivas = Number(r.c);
  }

  return stats;
}

export interface StudentDirectoryItem {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  createdAt: number;
  activeCourses: number;
  pendingCourses: number;
  avgProgressPercent: number;
}

export function listRegisteredStudents(): StudentDirectoryItem[] {
  const db = getDb();
  const users = db
    .prepare(
      `SELECT id, full_name, email, phone, created_at
       FROM users
       WHERE role = 'student' AND active = 1
       ORDER BY created_at DESC`,
    )
    .all() as Array<{
    id: number;
    full_name: string;
    email: string;
    phone: string;
    created_at: number;
  }>;

  if (users.length === 0) return [];

  const enrollments = listEnrollments();
  const byUser = new Map<number, EnrollmentRecord[]>();
  for (const e of enrollments) {
    const arr = byUser.get(e.userId) ?? [];
    arr.push(e);
    byUser.set(e.userId, arr);
  }

  return users.map((u) => {
    const list = byUser.get(u.id) ?? [];
    const active = list.filter((e) => e.status === "activa");
    const pending = list.filter((e) => e.status === "pendiente");
    const avgProgressPercent =
      active.length > 0
        ? Math.round(active.reduce((sum, e) => sum + e.progressPercent, 0) / active.length)
        : 0;

    return {
      id: Number(u.id),
      fullName: String(u.full_name),
      email: String(u.email),
      phone: String(u.phone ?? ""),
      createdAt: Number(u.created_at),
      activeCourses: active.length,
      pendingCourses: pending.length,
      avgProgressPercent,
    };
  });
}

import { findUserByEmail, type AuthUser } from "@/lib/auth-core";
import { getDb } from "@/lib/db";
import { slugify } from "@/lib/utils";

/**
 * Dominio LMS (Cursos, módulos, lecciones, inscripciones manuales y progreso).
 * Módulo puro Node (cero imports `next/*`) para ejecutar directo en seed y tests.
 */

export type CourseLevel = "principiante" | "intermedio" | "avanzado" | "todos";
export type CourseStatus = "borrador" | "publicado";
export type EnrollmentStatus = "pendiente" | "activa" | "revocada";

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
  moduleCount: number;
  lessonCount: number;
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
  position: number;
  createdAt: number;
  updatedAt: number;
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
}

export interface CourseDetail extends CourseSummary {
  modules: CourseModuleItem[];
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
}

export interface UpsertCourseInput {
  id?: number;
  title: string;
  slug?: string;
  subtitle?: string;
  description: string;
  outcomes?: string[];
  level?: CourseLevel;
  priceMxn?: number | null;
  coverImageUrl?: string;
  status?: CourseStatus;
  position?: number;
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
  position?: number;
}

const VALID_LEVELS = new Set<CourseLevel>(["principiante", "intermedio", "avanzado", "todos"]);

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

function normalizeOutcomes(input?: string[]): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((v) => String(v).trim().slice(0, 160))
    .filter(Boolean)
    .slice(0, 20);
}

function calcPercent(completed: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((completed / total) * 100));
}

function mapCourseSummary(row: Record<string, unknown>): CourseSummary {
  const rawPrice = row.price_mxn;
  const priceMxn =
    rawPrice === null || rawPrice === undefined ? null : Number.isFinite(Number(rawPrice)) ? Number(rawPrice) : null;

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
    moduleCount: Number(row.module_count ?? 0),
    lessonCount: Number(row.lesson_count ?? 0),
    totalDurationSec: Number(row.total_duration_sec ?? 0),
    previewLessonCount: Number(row.preview_lesson_count ?? 0),
    activeEnrollments: Number(row.active_enrollments ?? 0),
    pendingEnrollments: Number(row.pending_enrollments ?? 0),
  };
}

function mapLesson(row: Record<string, unknown>): CourseLessonItem {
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
    position: Number(row.position ?? 0),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

function mapModule(row: Record<string, unknown>, lessons: CourseLessonItem[]): CourseModuleItem {
  return {
    id: Number(row.id),
    courseId: Number(row.course_id),
    title: String(row.title),
    description: String(row.description ?? ""),
    position: Number(row.position ?? 0),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    lessons,
  };
}

function mapEnrollment(row: Record<string, unknown>): EnrollmentRecord {
  const completedLessons = Number(row.completed_lessons ?? 0);
  const totalLessons = Number(row.total_lessons ?? 0);
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    courseId: Number(row.course_id),
    status: parseEnrollmentStatus(row.status),
    paymentNote: String(row.payment_note ?? ""),
    lastLessonId:
      row.last_lesson_id === null || row.last_lesson_id === undefined ? null : Number(row.last_lesson_id),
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
    progressPercent: calcPercent(completedLessons, totalLessons),
  };
}

function uniqueCourseSlug(desired: string, excludeId?: number): string {
  const base = slugify(desired) || "curso";
  const db = getDb();
  let candidate = base;
  let n = 2;
  while (true) {
    const existing = excludeId
      ? db.prepare("SELECT id FROM courses WHERE slug = ? AND id != ? LIMIT 1").get(candidate, excludeId)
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

const COURSE_SUMMARY_SQL = `
  SELECT
    c.*,
    (SELECT COUNT(*) FROM course_modules m WHERE m.course_id = c.id) AS module_count,
    (SELECT COUNT(*) FROM course_lessons l WHERE l.course_id = c.id) AS lesson_count,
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

  const lessonsByModule = new Map<number, CourseLessonItem[]>();
  for (const row of lessonRows) {
    const lesson = mapLesson(row);
    const list = lessonsByModule.get(lesson.moduleId) ?? [];
    list.push(lesson);
    lessonsByModule.set(lesson.moduleId, list);
  }

  return moduleRows.map((row) => mapModule(row, lessonsByModule.get(Number(row.id)) ?? []));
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
        c.slug AS course_slug,
        (SELECT COUNT(*) FROM course_lessons l WHERE l.course_id = e.course_id) AS total_lessons,
        (SELECT COUNT(*)
         FROM lesson_progress lp
         JOIN course_lessons l ON l.id = lp.lesson_id AND l.course_id = e.course_id
         WHERE lp.user_id = e.user_id AND lp.course_id = e.course_id) AS completed_lessons
       FROM enrollments e
       JOIN users u ON u.id = e.user_id
       JOIN courses c ON c.id = e.course_id
       WHERE e.user_id = ? AND e.course_id = ?
       LIMIT 1`,
    )
    .get(userId, courseId) as Record<string, unknown> | undefined;
  return row ? mapEnrollment(row) : null;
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
          },
    ),
  }));

  return {
    ...summary,
    activeEnrollments: 0,
    pendingEnrollments: 0,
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

  const modules = loadModulesAndLessons(summary.id);
  const totalLessons = modules.reduce((acc, mod) => acc + mod.lessons.length, 0);

  const completedRows = getDb()
    .prepare(
      `SELECT lp.lesson_id
       FROM lesson_progress lp
       JOIN course_lessons l ON l.id = lp.lesson_id AND l.course_id = ?
       WHERE lp.user_id = ? AND lp.course_id = ?`,
    )
    .all(summary.id, user.id, summary.id) as Array<{ lesson_id: number }>;

  const completedLessonIds = completedRows.map((r) => Number(r.lesson_id));
  const progressPercent = calcPercent(completedLessonIds.length, totalLessons);

  return {
    course: {
      ...summary,
      modules,
    },
    enrollment,
    completedLessonIds,
    progressPercent,
    isAdminPreview,
  };
}

export function upsertCourse(
  input: UpsertCourseInput,
): { ok: true; id: number; slug: string; replacedCoverUrl: string } | { ok: false; error: string } {
  const title = input.title.trim();
  const description = input.description.trim();
  if (title.length < 3 || title.length > 140) {
    return { ok: false, error: "El título del curso debe tener entre 3 y 140 caracteres." };
  }
  if (description.length < 20) {
    return { ok: false, error: "La descripción del curso debe tener al menos 20 caracteres." };
  }

  const level: CourseLevel = input.level ? parseLevel(input.level) : "todos";
  const status: CourseStatus = input.status === "publicado" ? "publicado" : "borrador";
  const subtitle = (input.subtitle ?? "").trim().slice(0, 240);
  const outcomes = normalizeOutcomes(input.outcomes);
  const coverImageUrl = (input.coverImageUrl ?? "").trim();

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
        error: "Crea el curso en borrador y agrega al menos un módulo con una lección antes de publicarlo.",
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
        error: "Agrega al menos un módulo con una lección antes de publicar el curso.",
      };
    }
  }

  if (input.id) {
    const existing = getCourseSummaryById(input.id);
    if (!existing) return { ok: false, error: "Curso no encontrado." };

    const slug = uniqueCourseSlug(input.slug?.trim() || title, existing.id);
    const position = input.position ?? existing.position;
    const publishedAt =
      status === "publicado" ? (existing.publishedAt ?? now) : existing.publishedAt;

    db.prepare(
      `UPDATE courses
       SET slug = ?, title = ?, subtitle = ?, description = ?, outcomes_json = ?,
           level = ?, price_mxn = ?, cover_image_url = ?, status = ?, position = ?,
           published_at = ?, updated_at = ?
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

  const slug = uniqueCourseSlug(input.slug?.trim() || title);
  const maxPos = (
    db.prepare("SELECT COALESCE(MAX(position), 0) AS m FROM courses").get() as { m: number }
  ).m;
  const position = input.position ?? maxPos + 10;

  const res = db
    .prepare(
      `INSERT INTO courses (
        slug, title, subtitle, description, outcomes_json,
        level, price_mxn, cover_image_url, status, position,
        published_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      null,
      now,
      now,
    );

  return { ok: true, id: Number(res.lastInsertRowid), slug, replacedCoverUrl: "" };
}

export function deleteCourse(
  courseId: number,
):
  | { ok: true; deletedCoverUrl: string; deletedVideoFiles: string[] }
  | { ok: false; error: string } {
  const db = getDb();
  const existing = getCourseSummaryById(courseId);
  if (!existing) return { ok: false, error: "Curso no encontrado." };

  const videoRows = db
    .prepare("SELECT DISTINCT video_file FROM course_lessons WHERE course_id = ? AND video_file != ''")
    .all(courseId) as Array<{ video_file: string }>;
  const candidateVideos = videoRows.map((r) => r.video_file);

  db.prepare("DELETE FROM courses WHERE id = ?").run(courseId);

  const deletedCoverUrl =
    existing.coverImageUrl && !isMediaFileReferencedAnywhere("cover", existing.coverImageUrl)
      ? existing.coverImageUrl
      : "";
  const deletedVideoFiles = candidateVideos.filter(
    (vf) => !isMediaFileReferencedAnywhere("video", vf),
  );

  return { ok: true, deletedCoverUrl, deletedVideoFiles };
}

// ============================================================
// Módulos y lecciones (admin)
// ============================================================

export function upsertModule(
  input: UpsertModuleInput,
): { ok: true; id: number } | { ok: false; error: string } {
  const title = input.title.trim();
  if (title.length < 2 || title.length > 140) {
    return { ok: false, error: "El título del módulo debe tener entre 2 y 140 caracteres." };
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
    if (!existing) return { ok: false, error: "Módulo no encontrado." };
    if (Number(existing.course_id) !== input.courseId) {
      return { ok: false, error: "El módulo no pertenece al curso indicado." };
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
): { ok: true; deletedVideoFiles: string[] } | { ok: false; error: string } {
  const db = getDb();
  const existing = db
    .prepare("SELECT id, course_id FROM course_modules WHERE id = ? LIMIT 1")
    .get(moduleId) as { id: number; course_id: number } | undefined;
  if (!existing) return { ok: false, error: "Módulo no encontrado." };

  const lessonRows = db
    .prepare("SELECT id, video_file FROM course_lessons WHERE module_id = ?")
    .all(moduleId) as Array<{ id: number; video_file: string }>;

  const candidateVideos = Array.from(
    new Set(lessonRows.map((r) => r.video_file).filter(Boolean)),
  );
  const lessonIds = lessonRows.map((r) => Number(r.id));

  if (lessonIds.length > 0) {
    const placeholders = lessonIds.map(() => "?").join(", ");
    db.prepare(
      `UPDATE enrollments SET last_lesson_id = NULL WHERE last_lesson_id IN (${placeholders})`,
    ).run(...lessonIds);
  }

  db.prepare("DELETE FROM course_modules WHERE id = ?").run(moduleId);

  const deletedVideoFiles = candidateVideos.filter(
    (vf) => !isMediaFileReferencedAnywhere("video", vf),
  );

  return { ok: true, deletedVideoFiles };
}

export function getLessonById(lessonId: number): CourseLessonItem | null {
  const row = getDb()
    .prepare("SELECT * FROM course_lessons WHERE id = ? LIMIT 1")
    .get(lessonId) as Record<string, unknown> | undefined;
  return row ? mapLesson(row) : null;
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
  if (!mod) return { ok: false, error: "El módulo seleccionado no existe." };
  if (Number(mod.course_id) !== input.courseId) {
    return { ok: false, error: "El módulo seleccionado no pertenece a este curso." };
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
    const position = input.position ?? existing.position;

    db.prepare(
      `UPDATE course_lessons
       SET module_id = ?, slug = ?, title = ?, summary = ?, body_markdown = ?,
           video_file = ?, video_duration_sec = ?, video_size_bytes = ?,
           is_preview = ?, position = ?, updated_at = ?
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

  const res = db
    .prepare(
      `INSERT INTO course_lessons (
        course_id, module_id, slug, title, summary, body_markdown,
        video_file, video_duration_sec, video_size_bytes, is_preview,
        position, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      position,
      now,
      now,
    );

  return { ok: true, id: Number(res.lastInsertRowid), slug, replacedVideoFile: "" };
}

export function deleteLesson(
  lessonId: number,
): { ok: true; deletedVideoFile: string } | { ok: false; error: string } {
  const existing = getLessonById(lessonId);
  if (!existing) return { ok: false, error: "Lección no encontrada." };

  const db = getDb();
  db.prepare("UPDATE enrollments SET last_lesson_id = NULL WHERE last_lesson_id = ?").run(lessonId);
  db.prepare("DELETE FROM course_lessons WHERE id = ?").run(lessonId);

  const deletedVideoFile =
    existing.videoFile && !isMediaFileReferencedAnywhere("video", existing.videoFile)
      ? existing.videoFile
      : "";

  return { ok: true, deletedVideoFile };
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
        c.slug AS course_slug,
        (SELECT COUNT(*) FROM course_lessons l WHERE l.course_id = e.course_id) AS total_lessons,
        (SELECT COUNT(*)
         FROM lesson_progress lp
         JOIN course_lessons l ON l.id = lp.lesson_id AND l.course_id = e.course_id
         WHERE lp.user_id = e.user_id AND lp.course_id = e.course_id) AS completed_lessons
       FROM enrollments e
       JOIN users u ON u.id = e.user_id
       JOIN courses c ON c.id = e.course_id
       ${where}
       ORDER BY
         CASE e.status WHEN 'pendiente' THEN 0 WHEN 'activa' THEN 1 ELSE 2 END,
         e.requested_at DESC`,
    )
    .all(...params) as Array<Record<string, unknown>>;

  return rows.map(mapEnrollment);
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

  const lessonsStmt = db.prepare(
    `SELECT l.id, l.slug, l.title
     FROM course_lessons l
     JOIN course_modules m ON m.id = l.module_id
     WHERE l.course_id = ?
     ORDER BY m.position ASC, m.id ASC, l.position ASC, l.id ASC`,
  );
  const completedStmt = db.prepare(
    `SELECT lp.lesson_id
     FROM lesson_progress lp
     JOIN course_lessons l ON l.id = lp.lesson_id AND l.course_id = ?
     WHERE lp.user_id = ? AND lp.course_id = ?`,
  );

  return rows.map((row) => {
    const courseId = Number(row.course_id);
    const orderedLessons = lessonsStmt.all(courseId) as Array<{
      id: number;
      slug: string;
      title: string;
    }>;
    const completedSet = new Set(
      (completedStmt.all(courseId, userId, courseId) as Array<{ lesson_id: number }>).map((r) =>
        Number(r.lesson_id),
      ),
    );

    const totalLessons = orderedLessons.length;
    const completedLessons = completedSet.size;
    const lastLessonId =
      row.last_lesson_id === null || row.last_lesson_id === undefined ? null : Number(row.last_lesson_id);

    const firstUncompleted = orderedLessons.find((l) => !completedSet.has(Number(l.id)));
    const lastMatch = lastLessonId ? orderedLessons.find((l) => Number(l.id) === lastLessonId) : undefined;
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
      totalLessons,
      completedLessons,
      progressPercent: calcPercent(completedLessons, totalLessons),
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
  | { ok: true; completedCount: number; totalLessons: number; progressPercent: number }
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

  const counts = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM course_lessons WHERE course_id = ?) AS total_lessons,
        (SELECT COUNT(*)
         FROM lesson_progress lp
         JOIN course_lessons l ON l.id = lp.lesson_id AND l.course_id = ?
         WHERE lp.user_id = ? AND lp.course_id = ?) AS completed_count`,
    )
    .get(lesson.courseId, lesson.courseId, userId, lesson.courseId) as {
    total_lessons: number;
    completed_count: number;
  };

  const totalLessons = Number(counts.total_lessons);
  const completedCount = Number(counts.completed_count);

  return {
    ok: true,
    completedCount,
    totalLessons,
    progressPercent: calcPercent(completedCount, totalLessons),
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

  const stats: LmsStats = {
    cursosPublicados: 0,
    cursosBorrador: 0,
    inscripcionesPendientes: 0,
    inscripcionesActivas: 0,
    totalAlumnos: Number(studentRow.c ?? 0),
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

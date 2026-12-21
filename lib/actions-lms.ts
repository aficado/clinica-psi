"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { logAudit } from "@/lib/audit";
import {
  SESSION_COOKIE_NAME,
  authenticateUser,
  clearSessionCookie,
  createDbSession,
  getClientIp,
  getUserFromSessionToken,
  registerStudentUser,
  requireAdmin,
  requireAuthenticatedUser,
  revokeSessionToken,
  setSessionCookie,
} from "@/lib/auth";
import {
  deleteCourse,
  deleteLesson,
  deleteModule,
  enrollStudentByEmail,
  recordLastLesson,
  requestEnrollment,
  setEnrollmentStatus,
  setLessonCompleted,
  upsertCourse,
  upsertLesson,
  upsertModule,
  type UpsertCourseInput,
  type UpsertLessonInput,
  type UpsertModuleInput,
} from "@/lib/lms";
import { deleteVideoFile } from "@/lib/media";
import { checkRateLimit } from "@/lib/rate-limit";
import { deleteUploadedImageByUrl } from "@/lib/storage";

// ============================================================
// Esquemas de validación Zod
// ============================================================

const positiveIdSchema = z.number().int().positive("Identificador inválido.");

const studentLoginSchema = z.object({
  email: z.string().trim().email("Correo inválido.").max(160),
  password: z.string().min(1, "Ingresa tu contraseña.").max(200),
});

const studentRegisterSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(3, "El nombre completo debe tener entre 3 y 100 caracteres.")
    .max(100, "El nombre completo debe tener entre 3 y 100 caracteres."),
  email: z.string().trim().email("Ingresa un correo electrónico válido.").max(160),
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres.")
    .max(200, "La contraseña no puede superar 200 caracteres."),
  phone: z.string().trim().max(40, "El teléfono no puede superar 40 caracteres.").optional(),
});

const requestEnrollmentSchema = z.object({
  courseId: positiveIdSchema,
  paymentNote: z.string().trim().max(500, "La nota no puede superar 500 caracteres.").optional(),
});

const toggleLessonSchema = z.object({
  lessonId: positiveIdSchema,
  completed: z.boolean(),
});

const recordLessonVisitSchema = z.object({
  courseId: positiveIdSchema,
  lessonId: positiveIdSchema,
});

const courseSchema = z.object({
  id: positiveIdSchema.optional(),
  title: z
    .string()
    .trim()
    .min(3, "El título del curso debe tener entre 3 y 140 caracteres.")
    .max(140, "El título del curso debe tener entre 3 y 140 caracteres."),
  slug: z.string().trim().max(140).optional(),
  subtitle: z.string().trim().max(240, "El subtítulo no puede superar 240 caracteres.").optional(),
  description: z
    .string()
    .trim()
    .min(20, "La descripción del curso debe tener al menos 20 caracteres.")
    .max(20_000, "La descripción del curso es demasiado larga."),
  outcomes: z
    .array(z.string().trim().max(160))
    .max(20, "Máximo 20 aprendizajes esperados.")
    .optional(),
  level: z.enum(["principiante", "intermedio", "avanzado", "todos"]).optional(),
  priceMxn: z
    .number()
    .finite("Precio inválido.")
    .min(0, "El precio debe ser mayor o igual a 0.")
    .max(1_000_000, "Precio fuera de rango.")
    .nullable()
    .optional(),
  coverImageUrl: z.string().trim().max(300).optional(),
  status: z.enum(["borrador", "publicado"]).optional(),
  position: z.number().int().min(0).max(99999).optional(),
});

const moduleSchema = z.object({
  id: positiveIdSchema.optional(),
  courseId: positiveIdSchema,
  title: z
    .string()
    .trim()
    .min(2, "El título del módulo debe tener entre 2 y 140 caracteres.")
    .max(140, "El título del módulo debe tener entre 2 y 140 caracteres."),
  description: z.string().trim().max(500, "La descripción no puede superar 500 caracteres.").optional(),
  position: z.number().int().min(0).max(99999).optional(),
});

const lessonSchema = z.object({
  id: positiveIdSchema.optional(),
  courseId: positiveIdSchema,
  moduleId: positiveIdSchema,
  title: z
    .string()
    .trim()
    .min(3, "El título de la lección debe tener entre 3 y 140 caracteres.")
    .max(140, "El título de la lección debe tener entre 3 y 140 caracteres."),
  slug: z.string().trim().max(140).optional(),
  summary: z.string().trim().max(400, "El resumen no puede superar 400 caracteres.").optional(),
  bodyMarkdown: z.string().max(50_000, "El contenido es demasiado largo.").optional(),
  videoFile: z.string().trim().max(200).optional(),
  videoDurationSec: z.number().finite().min(0).max(86_400).optional(),
  videoSizeBytes: z.number().finite().min(0).max(1_000_000_000).optional(),
  isPreview: z.boolean().optional(),
  position: z.number().int().min(0).max(99999).optional(),
});

const setEnrollmentStatusSchema = z.object({
  enrollmentId: positiveIdSchema,
  status: z.enum(["activa", "revocada", "pendiente"]),
  paymentNote: z.string().trim().max(500, "La nota no puede superar 500 caracteres.").optional(),
});

const enrollStudentByEmailSchema = z.object({
  email: z.string().trim().email("Ingresa un correo electrónico válido.").max(160),
  courseId: positiveIdSchema,
  status: z.enum(["activa", "pendiente"]).optional(),
  paymentNote: z.string().trim().max(500, "La nota no puede superar 500 caracteres.").optional(),
});

// ============================================================
// Autenticación de alumnos (y admin en /aula/login)
// ============================================================

export async function studentLoginAction(
  email: string,
  password: string,
): Promise<{ ok: true; role: "admin" | "student" } | { ok: false; error: string }> {
  const parsed = studentLoginSchema.safeParse({ email, password });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const ip = await getClientIp();
  const normalizedEmail = parsed.data.email.toLowerCase();
  const rl = checkRateLimit(`lms-login:${ip}:${normalizedEmail}`, 8, 15 * 60_000);
  if (!rl.ok) {
    return {
      ok: false,
      error: `Demasiados intentos. Espera ${Math.ceil(rl.retryAfterSec / 60)} min e intenta de nuevo.`,
    };
  }

  const user = authenticateUser(normalizedEmail, parsed.data.password);
  if (!user) {
    logAudit(
      { email: normalizedEmail, role: "anonimo" },
      "lms.login-fallido",
      "session",
      null,
      ip,
    );
    return { ok: false, error: "Credenciales incorrectas." };
  }

  const { rawToken, expiresAt } = createDbSession(user.id);
  await setSessionCookie(rawToken, expiresAt);
  logAudit({ email: user.email, role: user.role }, "lms.login", "session", String(user.id), ip);
  return { ok: true, role: user.role };
}

export async function studentRegisterAction(input: {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = studentRegisterSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos de registro inválidos." };
  }

  const ip = await getClientIp();
  const rl = checkRateLimit(`lms-register:${ip}`, 6, 30 * 60_000);
  if (!rl.ok) {
    return {
      ok: false,
      error: `Demasiados registros recientes. Espera ${Math.ceil(rl.retryAfterSec / 60)} min e intenta de nuevo.`,
    };
  }

  const res = registerStudentUser({
    fullName: parsed.data.fullName,
    email: parsed.data.email,
    password: parsed.data.password,
    phone: parsed.data.phone,
  });
  if (!res.ok) return res;

  const { rawToken, expiresAt } = createDbSession(res.user.id);
  await setSessionCookie(rawToken, expiresAt);
  logAudit(
    { email: res.user.email, role: res.user.role },
    "lms.registro",
    "user",
    String(res.user.id),
    ip,
  );
  return { ok: true };
}

export async function studentLogoutAction(): Promise<void> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE_NAME)?.value;
  const user = getUserFromSessionToken(raw);
  if (user) {
    logAudit({ email: user.email, role: user.role }, "lms.logout", "session", String(user.id));
  }
  revokeSessionToken(raw);
  await clearSessionCookie();
  redirect("/aula/login");
}

// ============================================================
// Acciones de alumno
// ============================================================

export async function requestCourseEnrollmentAction(
  courseId: number,
  paymentNote?: string,
): Promise<{ ok: true; status: "pendiente" | "activa" } | { ok: false; error: string }> {
  const user = await requireAuthenticatedUser();
  const parsed = requestEnrollmentSchema.safeParse({ courseId, paymentNote });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos de solicitud inválidos." };
  }

  const rl = checkRateLimit(`lms-enroll:${user.id}`, 20, 15 * 60_000);
  if (!rl.ok) {
    return {
      ok: false,
      error: `Demasiadas solicitudes. Espera ${Math.ceil(rl.retryAfterSec / 60)} min e intenta de nuevo.`,
    };
  }

  const res = requestEnrollment(user.id, parsed.data.courseId, parsed.data.paymentNote);
  if (!res.ok) return res;

  const status: "pendiente" | "activa" = res.status === "activa" ? "activa" : "pendiente";
  logAudit(
    { email: user.email, role: user.role },
    "lms.inscripcion-solicitar",
    "enrollment",
    String(res.id),
    `curso=${parsed.data.courseId} estado=${status}`,
  );

  revalidatePath("/cursos");
  revalidatePath("/aula");
  revalidatePath("/admin");
  revalidatePath("/admin/lms");
  revalidatePath("/admin/lms/inscripciones");
  return { ok: true, status };
}

export async function toggleLessonCompletedAction(
  lessonId: number,
  completed: boolean,
): Promise<
  | { ok: true; completedCount: number; totalLessons: number; progressPercent: number }
  | { ok: false; error: string }
> {
  const user = await requireAuthenticatedUser();
  const parsed = toggleLessonSchema.safeParse({ lessonId, completed });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const res = setLessonCompleted(user.id, parsed.data.lessonId, parsed.data.completed);
  if (!res.ok) return res;

  revalidatePath("/aula");
  revalidatePath("/aula", "layout");
  revalidatePath("/admin/lms/inscripciones");
  return res;
}

export async function recordLessonVisitAction(
  courseId: number,
  lessonId: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireAuthenticatedUser();
  const parsed = recordLessonVisitSchema.safeParse({ courseId, lessonId });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  recordLastLesson(user.id, parsed.data.courseId, parsed.data.lessonId);
  return { ok: true };
}

// ============================================================
// Panel Admin — Cursos, módulos y lecciones
// ============================================================

export async function adminSaveCourseAction(
  input: UpsertCourseInput,
): Promise<{ ok: true; id: number; slug: string } | { ok: false; error: string }> {
  const user = await requireAdmin();
  const parsed = courseSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos del curso inválidos." };
  }

  const res = upsertCourse(parsed.data);
  if (!res.ok) return res;

  if (res.replacedCoverUrl) {
    await deleteUploadedImageByUrl(res.replacedCoverUrl);
  }

  logAudit(
    { email: user.email, role: user.role },
    parsed.data.id ? "lms.curso-editar" : "lms.curso-crear",
    "course",
    String(res.id),
    `${parsed.data.status ?? "borrador"}:${res.slug}`,
  );

  revalidatePath("/");
  revalidatePath("/cursos");
  revalidatePath(`/cursos/${res.slug}`);
  revalidatePath("/aula");
  revalidatePath("/admin");
  revalidatePath("/admin/lms");
  revalidatePath("/sitemap.xml");
  return { ok: true, id: res.id, slug: res.slug };
}

export async function adminDeleteCourseAction(
  courseId: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireAdmin();
  const parsed = positiveIdSchema.safeParse(courseId);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Identificador inválido." };
  }

  const res = deleteCourse(parsed.data);
  if (!res.ok) return res;

  if (res.deletedCoverUrl) {
    await deleteUploadedImageByUrl(res.deletedCoverUrl);
  }
  for (const videoFile of res.deletedVideoFiles) {
    await deleteVideoFile(videoFile);
  }

  logAudit(
    { email: user.email, role: user.role },
    "lms.curso-eliminar",
    "course",
    String(parsed.data),
  );

  revalidatePath("/");
  revalidatePath("/cursos");
  revalidatePath("/aula");
  revalidatePath("/admin");
  revalidatePath("/admin/lms");
  revalidatePath("/admin/lms/inscripciones");
  revalidatePath("/sitemap.xml");
  return { ok: true };
}

export async function adminSaveModuleAction(
  input: UpsertModuleInput,
): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  const user = await requireAdmin();
  const parsed = moduleSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos del módulo inválidos." };
  }

  const res = upsertModule(parsed.data);
  if (!res.ok) return res;

  logAudit(
    { email: user.email, role: user.role },
    parsed.data.id ? "lms.modulo-editar" : "lms.modulo-crear",
    "course_module",
    String(res.id),
    `curso=${parsed.data.courseId}`,
  );

  revalidatePath("/cursos");
  revalidatePath("/cursos", "layout");
  revalidatePath("/aula");
  revalidatePath("/aula", "layout");
  revalidatePath("/admin/lms");
  revalidatePath("/admin/lms", "layout");
  return { ok: true, id: res.id };
}

export async function adminDeleteModuleAction(
  moduleId: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireAdmin();
  const parsed = positiveIdSchema.safeParse(moduleId);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Identificador inválido." };
  }

  const res = deleteModule(parsed.data);
  if (!res.ok) return res;

  for (const videoFile of res.deletedVideoFiles) {
    await deleteVideoFile(videoFile);
  }

  logAudit(
    { email: user.email, role: user.role },
    "lms.modulo-eliminar",
    "course_module",
    String(parsed.data),
  );

  revalidatePath("/cursos");
  revalidatePath("/cursos", "layout");
  revalidatePath("/aula");
  revalidatePath("/aula", "layout");
  revalidatePath("/admin/lms");
  revalidatePath("/admin/lms", "layout");
  return { ok: true };
}

export async function adminSaveLessonAction(
  input: UpsertLessonInput,
): Promise<{ ok: true; id: number; slug: string } | { ok: false; error: string }> {
  const user = await requireAdmin();
  const parsed = lessonSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos de la lección inválidos." };
  }

  const res = upsertLesson(parsed.data);
  if (!res.ok) return res;

  if (res.replacedVideoFile) {
    await deleteVideoFile(res.replacedVideoFile);
  }

  logAudit(
    { email: user.email, role: user.role },
    parsed.data.id ? "lms.leccion-editar" : "lms.leccion-crear",
    "course_lesson",
    String(res.id),
    `curso=${parsed.data.courseId}:${res.slug}`,
  );

  revalidatePath("/cursos");
  revalidatePath("/cursos", "layout");
  revalidatePath("/aula");
  revalidatePath("/aula", "layout");
  revalidatePath("/admin/lms");
  revalidatePath("/admin/lms", "layout");
  return { ok: true, id: res.id, slug: res.slug };
}

export async function adminDeleteLessonAction(
  lessonId: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireAdmin();
  const parsed = positiveIdSchema.safeParse(lessonId);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Identificador inválido." };
  }

  const res = deleteLesson(parsed.data);
  if (!res.ok) return res;

  if (res.deletedVideoFile) {
    await deleteVideoFile(res.deletedVideoFile);
  }

  logAudit(
    { email: user.email, role: user.role },
    "lms.leccion-eliminar",
    "course_lesson",
    String(parsed.data),
  );

  revalidatePath("/cursos");
  revalidatePath("/cursos", "layout");
  revalidatePath("/aula");
  revalidatePath("/aula", "layout");
  revalidatePath("/admin/lms");
  revalidatePath("/admin/lms", "layout");
  return { ok: true };
}

// ============================================================
// Panel Admin — Inscripciones
// ============================================================

export async function adminSetEnrollmentStatusAction(
  enrollmentId: number,
  status: "activa" | "revocada" | "pendiente",
  paymentNote?: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireAdmin();
  const parsed = setEnrollmentStatusSchema.safeParse({ enrollmentId, status, paymentNote });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos de inscripción inválidos." };
  }

  const res = setEnrollmentStatus(
    parsed.data.enrollmentId,
    parsed.data.status,
    parsed.data.paymentNote,
  );
  if (!res.ok) return res;

  logAudit(
    { email: user.email, role: user.role },
    "lms.inscripcion-estado",
    "enrollment",
    String(parsed.data.enrollmentId),
    parsed.data.status,
  );

  revalidatePath("/aula");
  revalidatePath("/cursos");
  revalidatePath("/admin");
  revalidatePath("/admin/lms");
  revalidatePath("/admin/lms/inscripciones");
  return { ok: true };
}

export async function adminEnrollStudentByEmailAction(input: {
  email: string;
  courseId: number;
  status?: "activa" | "pendiente";
  paymentNote?: string;
}): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  const user = await requireAdmin();
  const parsed = enrollStudentByEmailSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos de inscripción inválidos." };
  }

  const res = enrollStudentByEmail(
    parsed.data.email,
    parsed.data.courseId,
    parsed.data.status ?? "activa",
    parsed.data.paymentNote,
  );
  if (!res.ok) return res;

  logAudit(
    { email: user.email, role: user.role },
    "lms.inscripcion-manual",
    "enrollment",
    String(res.id),
    `${parsed.data.email.toLowerCase()} curso=${parsed.data.courseId} estado=${res.status}`,
  );

  revalidatePath("/aula");
  revalidatePath("/cursos");
  revalidatePath("/admin");
  revalidatePath("/admin/lms");
  revalidatePath("/admin/lms/inscripciones");
  return { ok: true, id: res.id };
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { z } from "zod";
import {
  SESSION_COOKIE_NAME,
  authenticateUser,
  clearSessionCookie,
  createDbSession,
  getClientIp,
  getUserFromSessionToken,
  requireAdmin,
  revokeSessionToken,
  setSessionCookie,
} from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { buildAdminBookingEmail, getAdminNotifyRecipient, sendMailMessage } from "@/lib/mailer";
import {
  deleteCategory,
  deleteContentItem,
  upsertCategory,
  upsertContentItem,
  type UpsertCategoryInput,
  type UpsertContentItemInput,
} from "@/lib/content";
import { deleteVideoFile } from "@/lib/media";
import {
  getSiteProfile,
  updateSiteProfile,
  validateDirectAccessSlug,
  type SiteProfile,
} from "@/lib/profile";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  addException,
  cancelAppointment,
  completeAppointment,
  createAppointment,
  daySlotsFor,
  deleteException,
  freeDay,
  getAppointmentByToken,
  markNotificationResult,
  monthSchedule,
  rescheduleAppointment,
  saveRule,
  type BookingInput,
  type DaySlots,
  type ExceptionKind,
} from "@/lib/schedule";
import {
  deleteUploadedImageByUrl,
} from "@/lib/storage";
import {
  getServiceById,
  reorderService,
  restoreService,
  softDeleteService,
  toggleServiceVisible,
  upsertService,
  type UpsertServiceInput,
} from "@/lib/services";

export type ActionResult = { ok: true } | { ok: false; error: string };

// ============================================================
// Autenticación
// ============================================================

const loginSchema = z.object({
  email: z.string().email("Correo inválido"),
  password: z.string().min(1, "Ingresa tu contraseña"),
});

export async function loginAction(email: string, password: string): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({ email, password });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const ip = await getClientIp();
  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  const rl = checkRateLimit(`login:${ip}:${normalizedEmail}`, 8, 15 * 60_000);
  if (!rl.ok) {
    return {
      ok: false,
      error: `Demasiados intentos. Espera ${Math.ceil(rl.retryAfterSec / 60)} min e intenta de nuevo.`,
    };
  }

  const user = authenticateUser(normalizedEmail, parsed.data.password);
  if (!user || user.role !== "admin") {
    logAudit(
      { email: normalizedEmail, role: user ? user.role : "anonimo" },
      "auth.login-fallido",
      "session",
      null,
      ip,
    );
    return { ok: false, error: "Credenciales incorrectas." };
  }

  const { rawToken, expiresAt } = createDbSession(user.id);
  await setSessionCookie(rawToken, expiresAt);
  logAudit({ email: user.email, role: user.role }, "auth.login", "session", String(user.id));
  return { ok: true };
}

export async function logoutAction(): Promise<void> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE_NAME)?.value;
  const user = getUserFromSessionToken(raw);
  if (user) {
    logAudit({ email: user.email, role: user.role }, "auth.logout", "session", String(user.id));
  }
  revokeSessionToken(raw);
  await clearSessionCookie();
  redirect("/admin/login");
}

// ============================================================
// Disponibilidad y citas públicas
// ============================================================

export async function fetchMonthAvailabilityAction(
  year: number,
  month: number,
  serviceId?: number,
  excludeToken?: string,
): Promise<{ ok: true; days: DaySlots[] } | { ok: false; error: string }> {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return { ok: false, error: "Mes inválido." };
  }
  const ip = await getClientIp();
  const rl = checkRateLimit(`avail:${ip}`, 120, 60_000);
  if (!rl.ok) return { ok: false, error: "Demasiadas consultas. Intenta en unos segundos." };

  let excludeAppointmentId: number | undefined;
  if (excludeToken?.trim()) {
    const appt = getAppointmentByToken(excludeToken.trim());
    if (appt && appt.status === "confirmada") {
      excludeAppointmentId = appt.id;
    }
  }

  return { ok: true, days: monthSchedule(year, month, serviceId, excludeAppointmentId) };
}

export async function fetchDayAvailabilityAction(
  dateIso: string,
  serviceId?: number,
  excludeToken?: string,
): Promise<{ ok: true; day: DaySlots } | { ok: false; error: string }> {
  const ip = await getClientIp();
  const rl = checkRateLimit(`avail:${ip}`, 120, 60_000);
  if (!rl.ok) return { ok: false, error: "Demasiadas consultas. Intenta en unos segundos." };

  let excludeAppointmentId: number | undefined;
  if (excludeToken?.trim()) {
    const appt = getAppointmentByToken(excludeToken.trim());
    if (appt && appt.status === "confirmada") {
      excludeAppointmentId = appt.id;
    }
  }

  return { ok: true, day: daySlotsFor(dateIso, serviceId, excludeAppointmentId) };
}

export async function bookAppointmentAction(
  input: BookingInput,
): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  const ip = await getClientIp();
  const rl = checkRateLimit(`book:${ip}`, 6, 15 * 60_000);
  if (!rl.ok) {
    return { ok: false, error: "Demasiadas solicitudes de reserva. Intenta en unos minutos." };
  }

  const res = createAppointment(input);
  if (!res.ok) return res;

  logAudit(
    { email: input.patientEmail.trim().toLowerCase(), role: "paciente" },
    "cita.crear",
    "appointment",
    res.token,
    `${input.dateIso} ${input.hour}:00 (${input.modality})`,
  );

  // Envío inmediato de aviso al administrador (nunca bloquea ni revierte la reserva)
  const appt = getAppointmentByToken(res.token);
  const recipient = getAdminNotifyRecipient();
  if (appt && recipient && res.adminNotificationId) {
    const emailPayload = buildAdminBookingEmail({
      token: appt.token,
      serviceName: appt.serviceName,
      durationMin: appt.durationMin,
      modality: appt.modality,
      dateIso: appt.dateIso,
      hour: appt.hour,
      patientName: appt.patientName,
      patientEmail: appt.patientEmail,
      patientPhone: appt.patientPhone,
      note: appt.note,
    });
    const sendRes = await sendMailMessage({ to: recipient, ...emailPayload });
    markNotificationResult(res.adminNotificationId, sendRes.sent, sendRes.provider, sendRes.detail ?? "");
    logAudit(
      { email: "sistema", role: "sistema" },
      sendRes.sent ? "correo.cita-enviado" : "correo.cita-pendiente",
      "notification",
      res.token,
      `${recipient} · ${sendRes.provider}`,
    );
  }

  revalidatePath("/admin");
  revalidatePath("/admin/agenda");
  return { ok: true, token: res.token };
}

export async function cancelMyAppointmentAction(token: string): Promise<ActionResult> {
  const ip = await getClientIp();
  const rl = checkRateLimit(`self:${ip}`, 15, 10 * 60_000);
  if (!rl.ok) return { ok: false, error: "Demasiados intentos. Intenta en unos minutos." };

  const res = cancelAppointment(token, { enforceCutoff: true });
  if (!res.ok) return res;

  logAudit({ email: "paciente", role: "paciente" }, "cita.cancelar", "appointment", token);
  revalidatePath(`/mi-cita/${token}`);
  revalidatePath("/admin");
  revalidatePath("/admin/agenda");
  return { ok: true };
}

export async function rescheduleMyAppointmentAction(
  token: string,
  newDateIso: string,
  newHour: number,
): Promise<ActionResult> {
  const ip = await getClientIp();
  const rl = checkRateLimit(`self:${ip}`, 15, 10 * 60_000);
  if (!rl.ok) return { ok: false, error: "Demasiados intentos. Intenta en unos minutos." };

  const res = rescheduleAppointment(token, newDateIso, newHour);
  if (!res.ok) return res;

  logAudit(
    { email: "paciente", role: "paciente" },
    "cita.reprogramar",
    "appointment",
    token,
    `${newDateIso} ${newHour}:00`,
  );
  revalidatePath(`/mi-cita/${token}`);
  revalidatePath("/admin");
  revalidatePath("/admin/agenda");
  return { ok: true };
}

// ============================================================
// Panel Admin — Agenda
// ============================================================

export async function adminCancelAppointmentAction(token: string): Promise<ActionResult> {
  const user = await requireAdmin();
  const res = cancelAppointment(token, { enforceCutoff: false });
  if (!res.ok) return res;

  logAudit({ email: user.email, role: user.role }, "cita.cancelar-admin", "appointment", token);
  revalidatePath("/admin");
  revalidatePath("/admin/agenda");
  return { ok: true };
}

export async function adminCompleteAppointmentAction(id: number): Promise<ActionResult> {
  const user = await requireAdmin();
  completeAppointment(id);
  logAudit({ email: user.email, role: user.role }, "cita.completar", "appointment", String(id));
  revalidatePath("/admin");
  revalidatePath("/admin/agenda");
  return { ok: true };
}

export async function adminSaveRuleAction(input: {
  dayOfWeek: number;
  openHour: number;
  closeHour: number;
  active: boolean;
}): Promise<ActionResult> {
  const user = await requireAdmin();
  const res = saveRule(input);
  if (!res.ok) return res;

  logAudit(
    { email: user.email, role: user.role },
    "horario.guardar",
    "availability_rule",
    String(input.dayOfWeek),
    `${input.active ? `${input.openHour}:00-${input.closeHour}:00` : "cerrado"}`,
  );
  revalidatePath("/admin/agenda");
  revalidatePath("/agendar");
  return { ok: true };
}

export async function adminAddExceptionAction(input: {
  dateFrom: string;
  dateTo: string;
  kind: ExceptionKind;
  note: string;
  startHour: number | null;
  endHour: number | null;
}): Promise<ActionResult> {
  const user = await requireAdmin();
  const res = addException(input);
  if (!res.ok) return res;

  logAudit(
    { email: user.email, role: user.role },
    "bloqueo.crear",
    "date_exception",
    String(res.id),
    `${input.dateFrom}..${input.dateTo} (${input.kind})`,
  );
  revalidatePath("/admin/agenda");
  revalidatePath("/agendar");
  return { ok: true };
}

export async function adminDeleteExceptionAction(id: number): Promise<ActionResult> {
  const user = await requireAdmin();
  deleteException(id);
  logAudit({ email: user.email, role: user.role }, "bloqueo.eliminar", "date_exception", String(id));
  revalidatePath("/admin/agenda");
  revalidatePath("/agendar");
  return { ok: true };
}

export async function adminFreeDayAction(dateIso: string): Promise<ActionResult> {
  const user = await requireAdmin();
  const res = freeDay(dateIso);
  if (!res.ok) return res;

  logAudit({ email: user.email, role: user.role }, "bloqueo.liberar-dia", "date_exception", dateIso);
  revalidatePath("/admin/agenda");
  revalidatePath("/agendar");
  return { ok: true };
}

export async function adminSavePolicyAction(input: {
  bookingWindowDays: number;
  cancelCutoffHours: number;
  timeZone: string;
  bookingEnabled: boolean;
  notifyEmail: string;
}): Promise<ActionResult> {
  const user = await requireAdmin();
  updateSiteProfile({
    bookingWindowDays: input.bookingWindowDays,
    cancelCutoffHours: input.cancelCutoffHours,
    timeZone: input.timeZone,
    bookingEnabled: input.bookingEnabled,
    notifyEmail: input.notifyEmail,
  });
  logAudit(
    { email: user.email, role: user.role },
    "politica.guardar",
    "site_profile",
    "main",
    `ventana=${input.bookingWindowDays}d cutoff=${input.cancelCutoffHours}h tz=${input.timeZone}`,
  );
  revalidatePath("/");
  revalidatePath("/agendar");
  revalidatePath("/servicios");
  revalidatePath("/admin/agenda");
  revalidatePath("/admin/perfil");
  return { ok: true };
}

// ============================================================
// Panel Admin — Servicios
// ============================================================

export async function adminSaveServiceAction(
  input: UpsertServiceInput,
): Promise<{ ok: true; id: number; slug: string } | { ok: false; error: string }> {
  const user = await requireAdmin();
  const prev = input.id ? getServiceById(input.id) : null;
  const res = upsertService(input);
  if (!res.ok) return res;

  // Limpiar archivo anterior si cambió la imagen
  if (prev && prev.imageUrl && prev.imageUrl !== input.imageUrl) {
    await deleteUploadedImageByUrl(prev.imageUrl);
  }

  logAudit(
    { email: user.email, role: user.role },
    input.id ? "servicio.editar" : "servicio.crear",
    "service",
    String(res.id),
    res.slug,
  );
  revalidatePath("/");
  revalidatePath("/servicios");
  revalidatePath(`/servicios/${res.slug}`);
  revalidatePath("/agendar");
  revalidatePath("/admin");
  revalidatePath("/admin/servicios");
  return res;
}

export async function adminReorderServiceAction(
  id: number,
  direction: "up" | "down",
): Promise<ActionResult> {
  const user = await requireAdmin();
  reorderService(id, direction);
  logAudit({ email: user.email, role: user.role }, "servicio.reordenar", "service", String(id), direction);
  revalidatePath("/");
  revalidatePath("/servicios");
  revalidatePath("/admin/servicios");
  return { ok: true };
}

export async function adminToggleServiceAction(id: number, visible: boolean): Promise<ActionResult> {
  const user = await requireAdmin();
  toggleServiceVisible(id, visible);
  logAudit(
    { email: user.email, role: user.role },
    visible ? "servicio.mostrar" : "servicio.ocultar",
    "service",
    String(id),
  );
  revalidatePath("/");
  revalidatePath("/servicios");
  revalidatePath("/agendar");
  revalidatePath("/admin");
  revalidatePath("/admin/servicios");
  return { ok: true };
}

export async function adminDeleteServiceAction(id: number): Promise<ActionResult> {
  const user = await requireAdmin();
  softDeleteService(id);
  logAudit({ email: user.email, role: user.role }, "servicio.eliminar", "service", String(id));
  revalidatePath("/");
  revalidatePath("/servicios");
  revalidatePath("/agendar");
  revalidatePath("/admin");
  revalidatePath("/admin/servicios");
  return { ok: true };
}

export async function adminRestoreServiceAction(id: number): Promise<ActionResult> {
  const user = await requireAdmin();
  const res = restoreService(id);
  if (!res.ok) return { ok: false, error: res.error ?? "No se pudo restaurar." };

  logAudit({ email: user.email, role: user.role }, "servicio.restaurar", "service", String(id));
  revalidatePath("/");
  revalidatePath("/servicios");
  revalidatePath("/agendar");
  revalidatePath("/admin");
  revalidatePath("/admin/servicios");
  return { ok: true };
}

// ============================================================
// Panel Admin — Perfil y datos operativos
// ============================================================

export async function adminSaveProfileAction(patch: Partial<SiteProfile>): Promise<ActionResult> {
  const user = await requireAdmin();
  const prev = getSiteProfile();

  let sanitizedPatch: Partial<SiteProfile> = patch;
  if (patch.directAccessSlug !== undefined) {
    const check = validateDirectAccessSlug(patch.directAccessSlug);
    if (!check.ok) {
      return { ok: false, error: check.error };
    }
    sanitizedPatch = { ...patch, directAccessSlug: check.slug };
  }

  const next = updateSiteProfile(sanitizedPatch);
  logAudit({ email: user.email, role: user.role }, "perfil.guardar", "site_profile", "main");
  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/nosotros");
  revalidatePath("/contacto");
  revalidatePath("/privacidad");
  revalidatePath("/servicios");
  revalidatePath("/agendar");
  revalidatePath("/admin");
  revalidatePath("/admin/perfil");
  revalidatePath(`/${prev.directAccessSlug}`);
  if (next.directAccessSlug !== prev.directAccessSlug) {
    revalidatePath(`/${next.directAccessSlug}`);
  }
  return { ok: true };
}

// ============================================================
// Panel Admin — Contenido gratuito y categorías
// ============================================================

const categorySchema = z.object({
  id: z.number().int().positive().optional(),
  section: z.enum(["actividad", "preventivo"]),
  name: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(80, "El nombre no puede superar 80 caracteres."),
  slug: z.string().trim().max(80).optional(),
  description: z.string().trim().max(280, "La descripción no puede superar 280 caracteres.").optional(),
  position: z.number().int().min(0).max(99999).optional(),
  visible: z.boolean().optional(),
});

const contentItemSchema = z.object({
  id: z.number().int().positive().optional(),
  section: z.enum(["actividad", "preventivo"]),
  kind: z.enum(["video", "articulo"]),
  categoryId: z.number().int().positive("Selecciona una categoría."),
  title: z
    .string()
    .trim()
    .min(3, "El título debe tener al menos 3 caracteres.")
    .max(140, "El título no puede superar 140 caracteres."),
  slug: z.string().trim().max(120).optional(),
  summary: z
    .string()
    .trim()
    .min(10, "El resumen debe tener al menos 10 caracteres.")
    .max(400, "El resumen no puede superar 400 caracteres."),
  bodyMarkdown: z.string().max(50_000, "El contenido es demasiado largo.").optional(),
  videoFile: z.string().trim().max(200).optional(),
  videoDurationSec: z.number().finite().min(0).max(86_400).optional(),
  videoSizeBytes: z.number().finite().min(0).max(1_000_000_000).optional(),
  coverImageUrl: z.string().trim().max(300).optional(),
  position: z.number().int().min(0).max(99999).optional(),
  status: z.enum(["borrador", "publicado"]).optional(),
});

const positiveIdSchema = z.number().int().positive("Identificador inválido.");

export async function saveCategoryAction(
  input: UpsertCategoryInput,
): Promise<{ ok: true; id: number; slug: string } | { ok: false; error: string }> {
  const user = await requireAdmin();
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos de categoría inválidos." };
  }

  const res = upsertCategory(parsed.data);
  if (!res.ok) return res;

  logAudit(
    { email: user.email, role: user.role },
    parsed.data.id ? "categoria.editar" : "categoria.crear",
    "content_category",
    String(res.id),
    `${parsed.data.section}:${res.slug}`,
  );
  revalidatePath("/actividades");
  revalidatePath("/bienestar");
  revalidatePath("/admin/contenido");
  revalidatePath("/admin");
  return res;
}

export async function deleteCategoryAction(id: number): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = positiveIdSchema.safeParse(id);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Identificador inválido." };
  }

  const res = deleteCategory(parsed.data);
  if (!res.ok) return res;

  logAudit(
    { email: user.email, role: user.role },
    "categoria.eliminar",
    "content_category",
    String(parsed.data),
  );
  revalidatePath("/actividades");
  revalidatePath("/bienestar");
  revalidatePath("/admin/contenido");
  revalidatePath("/admin");
  return { ok: true };
}

export async function saveContentItemAction(
  input: UpsertContentItemInput,
): Promise<{ ok: true; id: number; slug: string } | { ok: false; error: string }> {
  const user = await requireAdmin();
  const parsed = contentItemSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos del contenido inválidos." };
  }

  const res = upsertContentItem(parsed.data);
  if (!res.ok) return res;

  if (res.replacedCoverUrl) {
    await deleteUploadedImageByUrl(res.replacedCoverUrl);
  }
  if (res.replacedVideoFile) {
    await deleteVideoFile(res.replacedVideoFile);
  }

  logAudit(
    { email: user.email, role: user.role },
    parsed.data.id ? "contenido.editar" : "contenido.crear",
    "content_item",
    String(res.id),
    `${parsed.data.section}/${parsed.data.kind}/${parsed.data.status ?? "borrador"}:${res.slug}`,
  );

  const profile = getSiteProfile();
  revalidatePath("/");
  revalidatePath("/actividades");
  revalidatePath(`/actividades/${res.slug}`);
  revalidatePath("/bienestar");
  revalidatePath(`/bienestar/${res.slug}`);
  revalidatePath("/admin/contenido");
  revalidatePath("/admin");
  revalidatePath(`/${profile.directAccessSlug}`);
  return { ok: true, id: res.id, slug: res.slug };
}

export async function deleteContentItemAction(id: number): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = positiveIdSchema.safeParse(id);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Identificador inválido." };
  }

  const res = deleteContentItem(parsed.data);
  if (!res.ok) return res;

  if (res.deletedCoverUrl) {
    await deleteUploadedImageByUrl(res.deletedCoverUrl);
  }
  if (res.deletedVideoFile) {
    await deleteVideoFile(res.deletedVideoFile);
  }

  logAudit(
    { email: user.email, role: user.role },
    "contenido.eliminar",
    "content_item",
    String(parsed.data),
  );

  const profile = getSiteProfile();
  revalidatePath("/");
  revalidatePath("/actividades");
  revalidatePath("/bienestar");
  revalidatePath("/admin/contenido");
  revalidatePath("/admin");
  revalidatePath(`/${profile.directAccessSlug}`);
  return { ok: true };
}

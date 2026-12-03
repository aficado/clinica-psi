"use server";

// ============================================================
// SERVER ACTIONS DE AGENDA — R4-A (5.05–5.07, 5.10)
//
// Dos superficies:
//  1) PÚBLICAS (el paciente no tiene cuenta): `bookAppointment`,
//     `cancelMyAppointment`, `reprogramar` — su credencial es el
//     enlace único con token (5.07). Rate limiting: TODO (9.06).
//  2) DE PANEL: horarios y cancelación administrativa — validan la
//     sesión (`rv_admin_session`) y el RBAC (`canManageSchedule`)
//     antes de escribir, y registran en auditoría (8.12).
//
// Toda la lógica y las validaciones duras viven en `lib/schedule.ts`;
// aquí solo sesión, permisos, auditoría y revalidación.
// ============================================================

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { getSessionProfile } from "@/lib/admin/session";
import { logAudit } from "@/lib/audit";
import { canManageSchedule } from "@/lib/rbac";
import { getProfessionals } from "@/lib/professionals";
import { getServices, type ServiceView } from "@/lib/content";
import { isoLocal } from "@/lib/schedule";
import {
  blockDay,
  cancelAppointment,
  completeAppointment,
  createAppointment,
  deleteException,
  deleteRule,
  daySlotsFor,
  exceptionsCovering,
  exceptionsOnDate,
  freeDay,
  listExceptions,
  monthSchedule,
  rescheduleAppointment,
  saveException,
  saveRule,
  undoDayOp,
  type BookingInput,
  type DayOpUndo,
  type DaySlotsWithReason,
  type ExceptionInput,
  type ExceptionView,
} from "@/lib/schedule";

const SESSION_COOKIE = "rv_admin_session";

async function currentProfile() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? null;
  return getSessionProfile(token);
}

/** Disponibilidad real del profesional en un mes completo (`/agendar` + `/mi-cita`). */
type AvailabilityResult = { ok: true; days: DaySlotsWithReason[] } | { ok: false; error: string };
type Result = { ok: true; token?: string } | { ok: false; error: string };

// ------------------------------------------------------------
// Público (sin sesión): el token de `/mi-cita/<token>` es la llave

/** Mes completo con la disponibilidad de cada día para el profesional seleccionado (`/agendar`, `/mi-cita`). */
export async function fetchAvailability(serviceSlug: string, proId: string): Promise<AvailabilityResult> {
  const svc = getServices().find((s) => s.slug === serviceSlug);
  if (!svc) return { ok: false, error: "Ese servicio no está disponible ahora mismo." };
  if (!getProfessionals().some((p) => p.id === proId))
    return { ok: false, error: "Ese profesional no está disponible ahora mismo." };
  const today = isoLocal(new Date());
  return { ok: true, days: monthSchedule(proId, today) };
}

/** Mes completo para navegar el calendario (la fecha que sea; se puede pedir cualquier día del año).
 *  NOTA: se compara MES contra MES (`YYYY-MM` vs `YYYY-MM`); comparar `"2026-11"` < `"2026-11-01"`
 *  era true y dejaba el calendario del mes actual vacío. */
export async function fetchMonthSchedule(proId: string, dateIso: string): Promise<AvailabilityResult> {
  const monthIso = dateIso.slice(0, 7);
  const currentMonth = isoLocal(new Date()).slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(monthIso))
    return { ok: false, error: "El mes solicitado no es válido." };
  if (monthIso < currentMonth) return { ok: true, days: [] };
  return { ok: true, days: monthSchedule(proId, monthIso) };
}

/** Disponibilidad de un día concreto (navegación del calendario; se puede pedir cualquier día del año). */
export async function fetchDaySlots(dateIso: string, proId: string): Promise<AvailabilityResult> {
  if (dateIso < isoLocal(new Date())) return { ok: false, error: "No puedes agendar en el pasado." };
  return { ok: true, days: [daySlotsFor(dateIso, proId)] };
}

/** Alta de cita con anti-doble-reserva (5.04/5.05). */
export async function bookAppointment(input: BookingInput): Promise<Result> {
  const res = createAppointment(input);
  if (res.ok) {
    logAudit(
      { email: "anonimo (publico)", role: "paciente" },
      "cita.crear",
      "appointment",
      res.token ?? null,
      `${input.proId} ${input.dateIso} ${input.hour}:00 · ${input.serviceSlug}`,
    );
    revalidatePath("/admin/horarios");
  }
  return res;
}

/** Cancelación del paciente (5.07): sujeta a la anticipación mínima (D4). */
export async function cancelMyAppointment(token: string): Promise<Result> {
  const res = cancelAppointment(token, { enforceCutoff: true });
  if (res.ok) {
    logAudit({ email: "anonimo (publico)", role: "paciente" }, "cita.cancelar", "appointment", token);
    revalidatePath("/admin/horarios");
  }
  return res;
}

/** Reprogramación del paciente desde el enlace único (5.07). */
export async function rescheduleMyAppointment(token: string, dateIso: string, hour: number): Promise<Result> {
  const res = rescheduleAppointment(token, dateIso, hour);
  if (res.ok) {
    logAudit(
      { email: "anonimo (publico)", role: "paciente" },
      "cita.reprogramar",
      "appointment",
      token,
      `${dateIso} ${hour}:00`,
    );
    revalidatePath("/admin/horarios");
  }
  return res;
}

// ------------------------------------------------------------
// Panel (admin + terapeuta)

async function guardSchedule(): Promise<
  { ok: false; error: string } | { ok: true; actor: { email: string; role: string } }
> {
  const profile = await currentProfile();
  if (!profile) return { ok: false, error: "Inicia sesión para gestionar la agenda." };
  if (!canManageSchedule(profile.role))
    return { ok: false, error: "Solo el administrador y la terapeuta gestionan la agenda." };
  return { ok: true, actor: { email: profile.email, role: profile.role } };
}

export interface RuleInput {
  id?: number;
  proId: string;
  dow: number;
  open: number;
  close: number;
  active: boolean;
}

/** Alta/edición de horarios por día (5.02). */
export async function saveAvailabilityRule(input: RuleInput): Promise<{ ok: true } | { ok: false; error: string }> {
  const guard = await guardSchedule();
  if (!guard.ok) return { ok: false, error: guard.error };
  const res = saveRule(input);
  if (res.ok) {
    logAudit(
      guard.actor,
      "disponibilidad.guardar",
      "availability_rule",
      String(input.id ?? `${input.proId}:${input.dow}`),
      `${input.proId} dia ${input.dow} ${input.open}-${input.close} ${input.active ? "activo" : "inactivo"}`,
    );
    revalidatePath("/admin/horarios");
  }
  return res;
}

/** Quita un día de atención del profesional. */
export async function deleteAvailabilityRule(id: number): Promise<{ ok: true } | { ok: false; error: string }> {
  const guard = await guardSchedule();
  if (!guard.ok) return { ok: false, error: guard.error };
  const res = deleteRule(id);
  if (res.ok) {
    logAudit(guard.actor, "disponibilidad.borrar", "availability_rule", String(id));
    revalidatePath("/admin/horarios");
  }
  return res;
}

/** Cancelación administrativa, sin anticipación mínima (5.10). */
export async function adminCancelAppointment(token: string): Promise<Result> {
  const guard = await guardSchedule();
  if (!guard.ok) return { ok: false, error: guard.error };
  const res = cancelAppointment(token, { enforceCutoff: false, reason: "cancelada desde el panel" });
  if (res.ok) {
    logAudit(guard.actor, "cita.cancelar-admin", "appointment", token);
    revalidatePath("/admin/horarios");
    revalidatePath("/admin");
  }
  return res;
}

/** Marca una cita confirmada como completada desde el panel. */
export async function adminCompleteAppointment(token: string): Promise<Result> {
  const guard = await guardSchedule();
  if (!guard.ok) return { ok: false, error: guard.error };
  const res = completeAppointment(token);
  if (res.ok) {
    logAudit(guard.actor, "cita.completar-admin", "appointment", token);
    revalidatePath("/admin/horarios");
    revalidatePath("/admin");
  }
  return res;
}

// ------------------------------------------------------------
// Excepciones por fecha (R4-B-3, PB-3): vacaciones / festivos / bloqueo

type ExceptionsResult =
  | { ok: true; exceptions: ExceptionView[] }
  | { ok: false; error: string };

/** Lista los bloqueos por fecha para el panel. */
export async function fetchExceptions(): Promise<ExceptionsResult> {
  const guard = await guardSchedule();
  if (!guard.ok) return { ok: false, error: guard.error };
  return { ok: true, exceptions: listExceptions() };
}

/** Alta/edición de un bloqueo por rango de fechas (5.02). */
export async function saveDateException(
  input: ExceptionInput,
): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  const guard = await guardSchedule();
  if (!guard.ok) return { ok: false, error: guard.error };
  const res = saveException(input);
  if (res.ok) {
    logAudit(
      guard.actor,
      input.id != null ? "excepcion.actualizar" : "excepcion.crear",
      "date_exception",
      String(res.id),
      `${input.proId} ${input.dateFrom}..${input.dateTo} ${input.kind}`,
    );
    revalidatePath("/admin/horarios");
  }
  return res;
}

/** Borra un bloqueo: los días vuelven a ofrecer sus horarios. */
export async function deleteDateException(id: number): Promise<{ ok: true } | { ok: false; error: string }> {
  const guard = await guardSchedule();
  if (!guard.ok) return { ok: false, error: guard.error };
  const res = deleteException(id);
  if (res.ok) {
    logAudit(guard.actor, "excepcion.borrar", "date_exception", String(id));
    revalidatePath("/admin/horarios");
  }
  return res;
}

// ------------------------------------------------------------
// Operaciones POR DÍA (R4-B-UX-1): clic en el calendario → bloquear/liberar
// ese día exacto, con `DayOpUndo` para poder deshacer.

type DayBlocksResult =
  | { ok: true; blocks: ExceptionView[] }
  | { ok: false; error: string };

type DayOpResult = { ok: true; undo: DayOpUndo } | { ok: false; error: string };
type FreeDayResult =
  | { ok: true; undo: DayOpUndo; stillBlocked: boolean }
  | { ok: false; error: string };

/** Qué bloqueos cubren un día (incluye inactivos, para mostrarlos en el panel). */
export async function fetchDayBlocks(proId: string, dateIso: string): Promise<DayBlocksResult> {
  const guard = await guardSchedule();
  if (!guard.ok) return { ok: false, error: guard.error };
  // R4-B-CAL-1: el panel muestra TODOS los bloqueos del día (varios profesionales),
  // no solo los del profesional seleccionado.
  return { ok: true, blocks: exceptionsOnDate(dateIso, true) };
}

/** Bloquea exactamente un día (PB-1). */
export async function blockDayAction(
  proId: string,
  dateIso: string,
  kind: string,
  note: string,
  startHour: number | null = null,
  endHour: number | null = null,
): Promise<DayOpResult> {
  const guard = await guardSchedule();
  if (!guard.ok) return { ok: false, error: guard.error };
  const res = blockDay(proId, dateIso, kind, note, startHour, endHour);
  if (res.ok) {
    logAudit(
      guard.actor,
      "excepcion.bloquear-dia",
      "date_exception",
      `${proId}:${dateIso}`,
      `tipo=${kind}${startHour !== null ? ` franja=${startHour}-${endHour}h` : " día completo"}`,
    );
    revalidatePath("/admin/horarios");
  }
  return res;
}

/**
 * R4-B-CAL-1: bloquea uno o varios días para uno o varios profesionales
 * (o `*`) de una sola vez, con franja opcional.
 */
export async function blockDaysAction(input: {
  proIds: string[];
  dates: string[];
  kind: string;
  note: string;
  startHour: number | null;
  endHour: number | null;
}): Promise<{ ok: true; undo: DayOpUndo; created: number; skipped: number } | { ok: false; error: string }> {
  const guard = await guardSchedule();
  if (!guard.ok) return { ok: false, error: guard.error };
  const proIds = [...new Set(input.proIds.map((p) => String(p).trim()).filter(Boolean))];
  const dates = [...new Set(input.dates.map((d) => String(d).trim()).filter(Boolean))];
  if (proIds.length === 0) return { ok: false, error: "Marca al menos un profesional." };
  if (dates.length === 0) return { ok: false, error: "Elige al menos un día." };

  const created: number[] = [];
  let skipped = 0;
  let firstErr: string | null = null;
  for (const p of proIds) {
    for (const d of dates) {
      const res = blockDay(p, d, input.kind, input.note, input.startHour, input.endHour);
      if (res.ok) created.push(...res.undo.created);
      else {
        skipped += 1;
        firstErr ??= res.error;
      }
    }
  }
  if (created.length === 0) return { ok: false, error: firstErr ?? "No se pudo crear ningún bloqueo." };

  logAudit(
    guard.actor,
    "excepcion.bloquear",
    "date_exception",
    `${proIds.join(",")}:${dates.join(",")}`,
    `tipo=${input.kind}${input.startHour !== null ? ` franja=${input.startHour}-${input.endHour}h` : " día completo"} (${created.length})`,
  );
  revalidatePath("/admin/horarios");
  revalidatePath("/agendar");
  return {
    ok: true,
    undo: { dayIso: dates[0], proId: proIds[0], before: [], created },
    created: created.length,
    skipped,
  };
}

/** Libera exactamente un día, partiendo el rango si hacía falta (PB-2). */
export async function freeDayAction(proId: string, dateIso: string): Promise<FreeDayResult> {
  const guard = await guardSchedule();
  if (!guard.ok) return { ok: false, error: guard.error };
  const res = freeDay(proId, dateIso);
  if (res.ok) {
    logAudit(guard.actor, "excepcion.liberar-dia", "date_exception", `${proId}:${dateIso}`);
    revalidatePath("/admin/horarios");
  }
  return res;
}

/** Deshace la operación de día con el inverso que devolvió (PB-4). */
export async function undoDayAction(undo: DayOpUndo): Promise<{ ok: true } | { ok: false; error: string }> {
  const guard = await guardSchedule();
  if (!guard.ok) return { ok: false, error: guard.error };
  const res = undoDayOp(undo);
  if (res.ok) {
    logAudit(guard.actor, "excepcion.deshacer", "date_exception", `${undo.proId}:${undo.dayIso}`);
    revalidatePath("/admin/horarios");
  }
  return res;
}

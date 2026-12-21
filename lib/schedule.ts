import { randomBytes } from "node:crypto";
import { getDb } from "@/lib/db";
import { getSiteProfile } from "@/lib/profile";
import { getServiceById, type Modality } from "@/lib/services";
import {
  buildAdminBookingEmail,
  buildPatientEmail,
  getAdminNotifyRecipient,
} from "@/lib/mailer";
import {
  ISO_DATE_RE,
  addDaysIso,
  dowOfIso,
  lastDayOfMonth,
  todayIsoInTz,
  zonedToUtcMs,
} from "@/lib/tz";

/**
 * Motor de agenda para 1 profesional.
 * Reglas críticas preservadas y endurecidas:
 *  1) Horas inclusivas `open <= h <= close` (si cierre = 20, ofrece 20:00).
 *  2) Duración + buffer reales: una cita de >60 min ocupa todos los bloques horarios que cubre.
 *  3) Zona horaria real (`site_profile.time_zone`, Intl IANA) en ventana, cutoff y recordatorios.
 *  4) Anti-doble-reserva: `BEGIN IMMEDIATE` + comprobación de solapamiento + índice único parcial `ux_appt_slot`.
 *  5) Nota de bloqueo PRIVADA: al público solo se expone `exceptionKindLabel(kind)`.
 *  6) Cancelación automática de recordatorios obsoletos al cancelar o reprogramar.
 */

export type ExceptionKind = "vacaciones" | "festivo" | "bloqueo";
export type ApptStatus = "confirmada" | "completada" | "cancelada";
export type DayReason = "no_atiende" | "sin_cupo" | "cerrado" | "fuera_de_ventana" | null;

export interface AvailabilityRule {
  dayOfWeek: number; // 0 = domingo ... 6 = sábado
  openHour: number;
  closeHour: number;
  active: boolean;
}

export interface DateException {
  id: number;
  dateFrom: string;
  dateTo: string;
  kind: ExceptionKind;
  note: string;
  startHour: number | null;
  endHour: number | null;
}

export interface DaySlots {
  dateIso: string;
  hours: Array<{ hour: number; taken: boolean; current?: boolean }>;
  reason: DayReason;
  freeCount: number;
  blockedLabel?: string;
  windowStartIso?: string;
  windowEndIso?: string;
}

export interface AppointmentView {
  id: number;
  token: string;
  serviceId: number;
  serviceName: string;
  modality: Modality;
  dateIso: string;
  hour: number;
  durationMin: number;
  bufferMin: number;
  patientName: string;
  patientEmail: string;
  patientPhone: string;
  note: string;
  status: ApptStatus;
  startMs: number;
  createdAt: number;
  canPatientManage: boolean;
  cutoffHours: number;
  isPast: boolean;
}

export interface AdminEmailLog {
  id: number;
  toEmail: string;
  subject: string;
  provider: string;
  sentAt: number | null;
  detail: string;
  createdAt: number;
}

export interface BookingInput {
  serviceId: number;
  modality: Modality;
  dateIso: string;
  hour: number;
  patientName: string;
  patientEmail: string;
  patientPhone: string;
  note: string;
  consent: boolean;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function exceptionKindLabel(kind: string): string {
  if (kind === "vacaciones") return "Vacaciones";
  if (kind === "festivo") return "Día festivo";
  return "Bloqueo";
}

/** Número de slots horarios consecutivos que ocupa una cita según duración + buffer. */
export function occupiedHourSpan(durationMin: number, bufferMin: number): number {
  const totalMin = Math.max(15, durationMin) + Math.max(0, bufferMin);
  return Math.max(1, Math.ceil(totalMin / 60));
}

function ensureDefaultRules(): void {
  const db = getDb();
  const count = (db.prepare("SELECT COUNT(*) AS c FROM availability_rules").get() as { c: number }).c;
  if (count > 0) return;

  const now = Date.now();
  const ins = db.prepare(
    `INSERT INTO availability_rules (day_of_week, open_hour, close_hour, active, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
  );
  // 0=Dom cerrado, 1..5=Lun-Vie 9..19 inclusivo, 6=Sáb 9..13 inclusivo
  ins.run(0, 9, 13, 0, now);
  for (let d = 1; d <= 5; d++) ins.run(d, 9, 19, 1, now);
  ins.run(6, 9, 13, 1, now);
}

export function getRules(): AvailabilityRule[] {
  ensureDefaultRules();
  const rows = getDb()
    .prepare("SELECT day_of_week, open_hour, close_hour, active FROM availability_rules ORDER BY day_of_week ASC")
    .all() as Array<{ day_of_week: number; open_hour: number; close_hour: number; active: number }>;

  return rows.map((r) => ({
    dayOfWeek: r.day_of_week,
    openHour: r.open_hour,
    closeHour: r.close_hour,
    active: r.active === 1,
  }));
}

export function saveRule(input: {
  dayOfWeek: number;
  openHour: number;
  closeHour: number;
  active: boolean;
}): { ok: true } | { ok: false; error: string } {
  ensureDefaultRules();
  if (!Number.isInteger(input.dayOfWeek) || input.dayOfWeek < 0 || input.dayOfWeek > 6) {
    return { ok: false, error: "Día de la semana inválido." };
  }
  if (
    !Number.isInteger(input.openHour) ||
    !Number.isInteger(input.closeHour) ||
    input.openHour < 0 ||
    input.openHour > 23 ||
    input.closeHour < 0 ||
    input.closeHour > 23
  ) {
    return { ok: false, error: "Las horas deben estar entre 0 y 23." };
  }
  if (input.closeHour < input.openHour) {
    return { ok: false, error: "La hora de cierre debe ser mayor o igual a la de apertura." };
  }

  getDb()
    .prepare(
      `INSERT INTO availability_rules (day_of_week, open_hour, close_hour, active, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(day_of_week) DO UPDATE SET
         open_hour = excluded.open_hour,
         close_hour = excluded.close_hour,
         active = excluded.active,
         updated_at = excluded.updated_at`,
    )
    .run(input.dayOfWeek, input.openHour, input.closeHour, input.active ? 1 : 0, Date.now());

  return { ok: true };
}

export function listExceptions(): DateException[] {
  const rows = getDb()
    .prepare(
      `SELECT id, date_from, date_to, kind, note, start_hour, end_hour
       FROM date_exceptions
       ORDER BY date_from ASC, id ASC`,
    )
    .all() as Array<{
    id: number;
    date_from: string;
    date_to: string;
    kind: ExceptionKind;
    note: string;
    start_hour: number | null;
    end_hour: number | null;
  }>;

  return rows.map((r) => ({
    id: r.id,
    dateFrom: r.date_from,
    dateTo: r.date_to,
    kind: r.kind,
    note: r.note,
    startHour: r.start_hour,
    endHour: r.end_hour,
  }));
}

export function addException(input: {
  dateFrom: string;
  dateTo: string;
  kind: ExceptionKind;
  note: string;
  startHour: number | null;
  endHour: number | null;
}): { ok: true; id: number } | { ok: false; error: string } {
  if (!ISO_DATE_RE.test(input.dateFrom) || !ISO_DATE_RE.test(input.dateTo)) {
    return { ok: false, error: "Las fechas deben tener formato AAAA-MM-DD." };
  }
  if (input.dateTo < input.dateFrom) {
    return { ok: false, error: "La fecha final no puede ser anterior a la inicial." };
  }
  const hasStart = input.startHour !== null;
  const hasEnd = input.endHour !== null;
  if (hasStart !== hasEnd) {
    return { ok: false, error: "Indica tanto hora inicial como final o deja ambas vacías (día completo)." };
  }
  if (hasStart && hasEnd) {
    if (
      !Number.isInteger(input.startHour) ||
      !Number.isInteger(input.endHour) ||
      input.startHour! < 0 ||
      input.startHour! > 23 ||
      input.endHour! < 0 ||
      input.endHour! > 23 ||
      input.endHour! < input.startHour!
    ) {
      return { ok: false, error: "Franja horaria inválida (0–23, cierre >= apertura)." };
    }
  }

  const now = Date.now();
  const res = getDb()
    .prepare(
      `INSERT INTO date_exceptions (date_from, date_to, kind, note, start_hour, end_hour, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.dateFrom,
      input.dateTo,
      input.kind,
      input.note.trim().slice(0, 300),
      input.startHour,
      input.endHour,
      now,
      now,
    );

  return { ok: true, id: Number(res.lastInsertRowid) };
}

export function deleteException(id: number): void {
  getDb().prepare("DELETE FROM date_exceptions WHERE id = ?").run(id);
}

/**
 * Libera un día concreto partiendo rangos multi-día de manera atómica
 * (conserva los días anteriores y posteriores del rango original).
 */
export function freeDay(dateIso: string): { ok: true; affected: number } | { ok: false; error: string } {
  if (!ISO_DATE_RE.test(dateIso)) return { ok: false, error: "Fecha inválida." };
  const db = getDb();
  const now = Date.now();

  db.exec("BEGIN IMMEDIATE");
  try {
    const covering = db
      .prepare(
        `SELECT id, date_from, date_to, kind, note, start_hour, end_hour
         FROM date_exceptions
         WHERE date_from <= ? AND date_to >= ?`,
      )
      .all(dateIso, dateIso) as Array<{
      id: number;
      date_from: string;
      date_to: string;
      kind: ExceptionKind;
      note: string;
      start_hour: number | null;
      end_hour: number | null;
    }>;

    const del = db.prepare("DELETE FROM date_exceptions WHERE id = ?");
    const ins = db.prepare(
      `INSERT INTO date_exceptions (date_from, date_to, kind, note, start_hour, end_hour, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    for (const ex of covering) {
      del.run(ex.id);
      if (ex.date_from < dateIso) {
        ins.run(ex.date_from, addDaysIso(dateIso, -1), ex.kind, ex.note, ex.start_hour, ex.end_hour, now, now);
      }
      if (ex.date_to > dateIso) {
        ins.run(addDaysIso(dateIso, 1), ex.date_to, ex.kind, ex.note, ex.start_hour, ex.end_hour, now, now);
      }
    }

    db.exec("COMMIT");
    return { ok: true, affected: covering.length };
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

function getWindowBounds(): { min: string; max: string; timeZone: string; windowDays: number } {
  const profile = getSiteProfile();
  const today = todayIsoInTz(profile.timeZone);
  return {
    min: addDaysIso(today, 1),
    max: addDaysIso(today, profile.bookingWindowDays),
    timeZone: profile.timeZone,
    windowDays: profile.bookingWindowDays,
  };
}

interface ActiveSlotRow {
  date_iso: string;
  hour: number;
  duration_min: number;
  buffer_min: number;
  id: number;
}

function buildOccupiedHoursMap(rows: ActiveSlotRow[]): Map<string, Set<number>> {
  const map = new Map<string, Set<number>>();
  for (const r of rows) {
    let set = map.get(r.date_iso);
    if (!set) {
      set = new Set<number>();
      map.set(r.date_iso, set);
    }
    const span = occupiedHourSpan(r.duration_min, r.buffer_min);
    for (let h = r.hour; h < r.hour + span && h <= 23; h++) {
      set.add(h);
    }
  }
  return map;
}

function computeDaySlots(
  dateIso: string,
  rulesByDow: Map<number, AvailabilityRule>,
  exceptions: DateException[],
  occupiedByDate: Map<string, Set<number>>,
  win: { min: string; max: string },
  requiredSpan: number,
  currentSlot?: { dateIso: string; hour: number } | null,
): DaySlots {
  if (dateIso < win.min || dateIso > win.max) {
    return {
      dateIso,
      hours: [],
      reason: "fuera_de_ventana",
      freeCount: 0,
      windowStartIso: win.min,
      windowEndIso: win.max,
    };
  }

  const rule = rulesByDow.get(dowOfIso(dateIso));
  if (!rule || !rule.active) {
    return { dateIso, hours: [], reason: "no_atiende", freeCount: 0 };
  }

  const covering = exceptions.filter((e) => e.dateFrom <= dateIso && e.dateTo >= dateIso);
  const fullDay = covering.find((e) => e.startHour === null || e.endHour === null);
  if (fullDay) {
    // Nunca exponer `fullDay.note` al público
    return {
      dateIso,
      hours: [],
      reason: "cerrado",
      freeCount: 0,
      blockedLabel: exceptionKindLabel(fullDay.kind),
    };
  }

  const blockedHours = new Set<number>();
  for (const e of covering) {
    if (e.startHour !== null && e.endHour !== null) {
      for (let h = e.startHour; h <= e.endHour; h++) blockedHours.add(h);
    }
  }

  const taken = occupiedByDate.get(dateIso) ?? new Set<number>();
  const hours: Array<{ hour: number; taken: boolean; current?: boolean }> = [];

  // Horas inclusivas: h <= rule.closeHour
  for (let h = rule.openHour; h <= rule.closeHour; h++) {
    if (blockedHours.has(h)) continue;

    // Verificar que toda la duración+buffer quepa sin invadir horas bloqueadas ni ocupadas ni salir del horario
    let fitsRuleAndBlocks = true;
    let isTaken = false;
    for (let offset = 0; offset < requiredSpan; offset++) {
      const targetH = h + offset;
      if (targetH > rule.closeHour || blockedHours.has(targetH)) {
        fitsRuleAndBlocks = false;
        break;
      }
      if (taken.has(targetH)) {
        isTaken = true;
      }
    }
    if (!fitsRuleAndBlocks) continue;

    const isCurrent = Boolean(currentSlot && currentSlot.dateIso === dateIso && currentSlot.hour === h);
    hours.push(isCurrent ? { hour: h, taken: true, current: true } : { hour: h, taken: isTaken });
  }

  if (hours.length === 0) {
    return {
      dateIso,
      hours: [],
      reason: "cerrado",
      freeCount: 0,
      blockedLabel: covering[0] ? exceptionKindLabel(covering[0].kind) : "Bloqueo",
    };
  }

  const freeCount = hours.filter((h) => !h.taken && !h.current).length;
  return {
    dateIso,
    hours,
    reason: freeCount === 0 ? "sin_cupo" : null,
    freeCount,
  };
}

/**
 * Disponibilidad de un mes completo en UNA sola tanda de queries (sin N+1).
 */
export function monthSchedule(
  year: number,
  month: number,
  serviceId?: number,
  excludeAppointmentId?: number,
  spanOverride?: number,
): DaySlots[] {
  ensureDefaultRules();
  const db = getDb();
  const win = getWindowBounds();

  let currentSlot: { dateIso: string; hour: number } | null = null;
  let excludedSpan: number | null = null;
  if (excludeAppointmentId) {
    const own = db
      .prepare(
        `SELECT date_iso, hour, duration_min, buffer_min
         FROM appointments
         WHERE id = ? AND status = 'confirmada'
         LIMIT 1`,
      )
      .get(excludeAppointmentId) as
      | { date_iso: string; hour: number; duration_min: number; buffer_min: number }
      | undefined;
    if (own) {
      currentSlot = { dateIso: own.date_iso, hour: own.hour };
      excludedSpan = occupiedHourSpan(own.duration_min, own.buffer_min);
    }
  }

  const svc = serviceId ? getServiceById(serviceId) : null;
  const requiredSpan =
    spanOverride ?? excludedSpan ?? (svc ? occupiedHourSpan(svc.durationMin, svc.bufferMin) : 1);

  const last = lastDayOfMonth(year, month);
  const ym = `${year}-${String(month).padStart(2, "0")}`;
  const firstIso = `${ym}-01`;
  const lastIso = `${ym}-${String(last).padStart(2, "0")}`;

  const rulesByDow = new Map<number, AvailabilityRule>();
  for (const r of getRules()) rulesByDow.set(r.dayOfWeek, r);

  const exceptions = (
    db
      .prepare(
        `SELECT id, date_from, date_to, kind, note, start_hour, end_hour
         FROM date_exceptions
         WHERE date_from <= ? AND date_to >= ?`,
      )
      .all(lastIso, firstIso) as Array<{
      id: number;
      date_from: string;
      date_to: string;
      kind: ExceptionKind;
      note: string;
      start_hour: number | null;
      end_hour: number | null;
    }>
  ).map((r) => ({
    id: r.id,
    dateFrom: r.date_from,
    dateTo: r.date_to,
    kind: r.kind,
    note: r.note,
    startHour: r.start_hour,
    endHour: r.end_hour,
  }));

  const appts = (
    excludeAppointmentId
      ? db
          .prepare(
            `SELECT id, date_iso, hour, duration_min, buffer_min
             FROM appointments
             WHERE status = 'confirmada' AND date_iso >= ? AND date_iso <= ? AND id != ?`,
          )
          .all(firstIso, lastIso, excludeAppointmentId)
      : db
          .prepare(
            `SELECT id, date_iso, hour, duration_min, buffer_min
             FROM appointments
             WHERE status = 'confirmada' AND date_iso >= ? AND date_iso <= ?`,
          )
          .all(firstIso, lastIso)
  ) as unknown as ActiveSlotRow[];

  const occupied = buildOccupiedHoursMap(appts);
  const days: DaySlots[] = [];
  for (let d = 1; d <= last; d++) {
    const iso = `${ym}-${String(d).padStart(2, "0")}`;
    days.push(computeDaySlots(iso, rulesByDow, exceptions, occupied, win, requiredSpan, currentSlot));
  }
  return days;
}

export function daySlotsFor(
  dateIso: string,
  serviceId?: number,
  excludeAppointmentId?: number,
  spanOverride?: number,
): DaySlots {
  if (!ISO_DATE_RE.test(dateIso)) {
    return { dateIso, hours: [], reason: "fuera_de_ventana", freeCount: 0 };
  }
  const [year, month] = dateIso.split("-").map(Number);
  const days = monthSchedule(year, month, serviceId, excludeAppointmentId, spanOverride);
  return days.find((d) => d.dateIso === dateIso) ?? { dateIso, hours: [], reason: "no_atiende", freeCount: 0 };
}

interface AppointmentRow {
  id: number;
  token: string;
  service_id: number;
  service_name: string;
  modality: Modality;
  date_iso: string;
  hour: number;
  duration_min: number;
  buffer_min: number;
  patient_name: string;
  patient_email: string;
  patient_phone: string;
  note: string;
  status: ApptStatus;
  created_at: number;
}

function rowToAppointmentView(row: AppointmentRow): AppointmentView {
  const profile = getSiteProfile();
  const startMs = zonedToUtcMs(row.date_iso, row.hour, 0, profile.timeZone);
  const now = Date.now();
  const cutoffMs = profile.cancelCutoffHours * 3600_000;
  const isPast = startMs <= now;
  const canPatientManage = row.status === "confirmada" && startMs - now >= cutoffMs;

  return {
    id: row.id,
    token: row.token,
    serviceId: row.service_id,
    serviceName: row.service_name,
    modality: row.modality,
    dateIso: row.date_iso,
    hour: row.hour,
    durationMin: row.duration_min,
    bufferMin: row.buffer_min,
    patientName: row.patient_name,
    patientEmail: row.patient_email,
    patientPhone: row.patient_phone,
    note: row.note,
    status: row.status,
    startMs,
    createdAt: row.created_at,
    canPatientManage,
    cutoffHours: profile.cancelCutoffHours,
    isPast,
  };
}

export function getAppointmentByToken(token: string): AppointmentView | null {
  const row = getDb()
    .prepare("SELECT * FROM appointments WHERE token = ? LIMIT 1")
    .get(token.trim()) as unknown as AppointmentRow | undefined;
  return row ? rowToAppointmentView(row) : null;
}

export function listAppointments(): AppointmentView[] {
  const rows = getDb()
    .prepare("SELECT * FROM appointments ORDER BY date_iso ASC, hour ASC, id DESC LIMIT 300")
    .all() as unknown as AppointmentRow[];
  return rows.map(rowToAppointmentView);
}

export function countUpcomingAppointments(): number {
  const appts = listAppointments();
  return appts.filter((a) => a.status === "confirmada" && !a.isPast).length;
}

function enqueueNotification(params: {
  appointmentId: number;
  kind: "admin_nueva_cita" | "confirmacion" | "confirmacion_reprogramada" | "recordatorio" | "cancelacion";
  toEmail: string;
  subject: string;
  bodyText: string;
  bodyHtml: string;
  dueAt: number;
}): number {
  if (!params.toEmail.trim()) return 0;
  const res = getDb()
    .prepare(
      `INSERT INTO notifications (
         appointment_id, kind, to_email, subject, body_text, body_html, due_at, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      params.appointmentId,
      params.kind,
      params.toEmail.trim(),
      params.subject,
      params.bodyText,
      params.bodyHtml,
      params.dueAt,
      Date.now(),
    );
  return Number(res.lastInsertRowid);
}

function cancelPendingRemindersForAppointment(appointmentId: number): void {
  getDb()
    .prepare(
      `DELETE FROM notifications
       WHERE appointment_id = ? AND kind = 'recordatorio' AND sent_at IS NULL`,
    )
    .run(appointmentId);
}

export function markNotificationResult(
  notificationId: number,
  sent: boolean,
  provider: string,
  detail = "",
): void {
  if (!notificationId) return;
  getDb()
    .prepare(
      `UPDATE notifications
       SET sent_at = ?, provider = ?, detail = ?, attempts = attempts + 1
       WHERE id = ?`,
    )
    .run(sent ? Date.now() : null, provider, detail.slice(0, 240), notificationId);
}

export function listAdminEmailLogs(limit = 12): AdminEmailLog[] {
  const rows = getDb()
    .prepare(
      `SELECT id, to_email, subject, provider, sent_at, detail, created_at
       FROM notifications
       WHERE kind = 'admin_nueva_cita'
       ORDER BY id DESC
       LIMIT ?`,
    )
    .all(Math.min(50, Math.max(1, limit))) as Array<{
    id: number;
    to_email: string;
    subject: string;
    provider: string;
    sent_at: number | null;
    detail: string;
    created_at: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    toEmail: r.to_email,
    subject: r.subject,
    provider: r.provider,
    sentAt: r.sent_at,
    detail: r.detail,
    createdAt: r.created_at,
  }));
}

export function createAppointment(input: BookingInput): {
  ok: true;
  token: string;
  appointmentId: number;
  adminNotificationId: number;
} | {
  ok: false;
  error: string;
} {
  ensureDefaultRules();
  const profile = getSiteProfile();
  if (!profile.bookingEnabled) {
    return { ok: false, error: "La agenda en línea está desactivada temporalmente. Escríbenos por WhatsApp." };
  }

  const name = input.patientName.trim();
  const email = input.patientEmail.trim().toLowerCase();
  const phone = input.patientPhone.trim();
  if (name.length < 3) return { ok: false, error: "Escribe tu nombre completo (mínimo 3 caracteres)." };
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Escribe un correo electrónico válido." };
  if (phone && phone.replace(/[^0-9]/g, "").length < 10) {
    return { ok: false, error: "El teléfono debe tener al menos 10 dígitos (o déjalo vacío)." };
  }
  if (!input.consent) return { ok: false, error: "Debes aceptar el aviso de privacidad para continuar." };
  if (!ISO_DATE_RE.test(input.dateIso)) return { ok: false, error: "Fecha inválida." };
  if (!Number.isInteger(input.hour) || input.hour < 0 || input.hour > 23) {
    return { ok: false, error: "Hora inválida." };
  }

  const svc = getServiceById(input.serviceId);
  if (!svc || !svc.visible || svc.deletedAt !== null) {
    return { ok: false, error: "Ese servicio no está disponible." };
  }
  if (!svc.modalities.includes(input.modality)) {
    return { ok: false, error: "La modalidad seleccionada no aplica a este servicio." };
  }

  const span = occupiedHourSpan(svc.durationMin, svc.bufferMin);
  const db = getDb();
  const now = Date.now();

  db.exec("BEGIN IMMEDIATE");
  try {
    const day = daySlotsFor(input.dateIso, svc.id);
    if (day.reason === "fuera_de_ventana") {
      db.exec("ROLLBACK");
      return { ok: false, error: `Solo puedes agendar entre ${day.windowStartIso} y ${day.windowEndIso}.` };
    }
    if (day.reason === "no_atiende") {
      db.exec("ROLLBACK");
      return { ok: false, error: "Ese día no hay atención. Elige otro." };
    }
    if (day.reason === "cerrado") {
      db.exec("ROLLBACK");
      return { ok: false, error: `Ese día está bloqueado (${day.blockedLabel ?? "Bloqueo"}). Elige otro.` };
    }

    const slot = day.hours.find((h) => h.hour === input.hour);
    if (!slot) {
      db.exec("ROLLBACK");
      return { ok: false, error: "Ese horario está fuera de disponibilidad o bloqueado." };
    }
    if (slot.taken) {
      db.exec("ROLLBACK");
      return { ok: false, error: "Ese horario ya no está disponible. Elige otro." };
    }

    // Doble verificación explícita de solapamiento por duración+buffer dentro de la transacción
    const sameDayRows = db
      .prepare(
        `SELECT id, date_iso, hour, duration_min, buffer_min
         FROM appointments
         WHERE status = 'confirmada' AND date_iso = ?`,
      )
      .all(input.dateIso) as unknown as ActiveSlotRow[];
    const occupied = buildOccupiedHoursMap(sameDayRows).get(input.dateIso) ?? new Set<number>();
    for (let offset = 0; offset < span; offset++) {
      if (occupied.has(input.hour + offset)) {
        db.exec("ROLLBACK");
        return { ok: false, error: "Ese horario se traslapa con otra cita confirmada. Elige otro." };
      }
    }

    const token = `rv-${randomBytes(16).toString("hex")}`;
    const res = db
      .prepare(
        `INSERT INTO appointments (
           token, service_id, service_name, modality, date_iso, hour, duration_min, buffer_min,
           patient_name, patient_email, patient_phone, note, consent, status, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'confirmada', ?, ?)`,
      )
      .run(
        token,
        svc.id,
        svc.name,
        input.modality,
        input.dateIso,
        input.hour,
        svc.durationMin,
        svc.bufferMin,
        name,
        email,
        phone,
        input.note.trim().slice(0, 500),
        now,
        now,
      );

    const appointmentId = Number(res.lastInsertRowid);
    const emailInfo = {
      token,
      serviceName: svc.name,
      durationMin: svc.durationMin,
      modality: input.modality,
      dateIso: input.dateIso,
      hour: input.hour,
      patientName: name,
      patientEmail: email,
      patientPhone: phone,
      note: input.note.trim().slice(0, 500),
    };

    const startMs = zonedToUtcMs(input.dateIso, input.hour, 0, profile.timeZone);
    const cutoffMs = profile.cancelCutoffHours * 3600_000;

    // 1) Confirmación y recordatorio para el paciente
    const confirmEmail = buildPatientEmail("confirmacion", emailInfo);
    enqueueNotification({
      appointmentId,
      kind: "confirmacion",
      toEmail: email,
      subject: confirmEmail.subject,
      bodyText: confirmEmail.text,
      bodyHtml: confirmEmail.html,
      dueAt: now,
    });

    const reminderEmail = buildPatientEmail("recordatorio", emailInfo);
    enqueueNotification({
      appointmentId,
      kind: "recordatorio",
      toEmail: email,
      subject: reminderEmail.subject,
      bodyText: reminderEmail.text,
      bodyHtml: reminderEmail.html,
      dueAt: Math.max(now + 60_000, startMs - cutoffMs),
    });

    // 2) Aviso para el administrador
    let adminNotificationId = 0;
    const adminRecipient = getAdminNotifyRecipient();
    if (adminRecipient) {
      const adminEmail = buildAdminBookingEmail(emailInfo);
      adminNotificationId = enqueueNotification({
        appointmentId,
        kind: "admin_nueva_cita",
        toEmail: adminRecipient,
        subject: adminEmail.subject,
        bodyText: adminEmail.text,
        bodyHtml: adminEmail.html,
        dueAt: now,
      });
    }

    db.exec("COMMIT");
    return { ok: true, token, appointmentId, adminNotificationId };
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      /* ya revertida */
    }
    if (String(err).includes("UNIQUE")) {
      return { ok: false, error: "Ese horario se ocupó justo ahora. Elige otro." };
    }
    throw err;
  }
}

export function cancelAppointment(
  token: string,
  opts: { enforceCutoff: boolean },
): { ok: true } | { ok: false; error: string } {
  const db = getDb();
  const now = Date.now();

  db.exec("BEGIN IMMEDIATE");
  try {
    const row = db
      .prepare("SELECT * FROM appointments WHERE token = ? LIMIT 1")
      .get(token.trim()) as unknown as AppointmentRow | undefined;
    if (!row) {
      db.exec("ROLLBACK");
      return { ok: false, error: "Cita no encontrada." };
    }
    if (row.status !== "confirmada") {
      db.exec("ROLLBACK");
      return { ok: false, error: "Esta cita ya no está activa." };
    }

    const view = rowToAppointmentView(row);
    if (opts.enforceCutoff && !view.canPatientManage) {
      db.exec("ROLLBACK");
      return {
        ok: false,
        error: `Solo puedes cancelar con al menos ${view.cutoffHours} h de anticipación. Escríbenos por WhatsApp.`,
      };
    }

    db.prepare(
      `UPDATE appointments SET status = 'cancelada', cancelled_at = ?, updated_at = ? WHERE id = ?`,
    ).run(now, now, row.id);

    // Eliminar recordatorios pendientes para no recordar una cita cancelada
    cancelPendingRemindersForAppointment(row.id);

    const cancelMsg = buildPatientEmail("cancelacion", {
      token: row.token,
      serviceName: row.service_name,
      durationMin: row.duration_min,
      modality: row.modality,
      dateIso: row.date_iso,
      hour: row.hour,
      patientName: row.patient_name,
      patientEmail: row.patient_email,
      patientPhone: row.patient_phone,
      note: row.note,
    });
    enqueueNotification({
      appointmentId: row.id,
      kind: "cancelacion",
      toEmail: row.patient_email,
      subject: cancelMsg.subject,
      bodyText: cancelMsg.text,
      bodyHtml: cancelMsg.html,
      dueAt: now,
    });

    db.exec("COMMIT");
    return { ok: true };
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function rescheduleAppointment(
  token: string,
  newDateIso: string,
  newHour: number,
): { ok: true } | { ok: false; error: string } {
  if (!ISO_DATE_RE.test(newDateIso) || !Number.isInteger(newHour) || newHour < 0 || newHour > 23) {
    return { ok: false, error: "Fecha u hora inválida." };
  }
  const db = getDb();
  const profile = getSiteProfile();
  const now = Date.now();

  db.exec("BEGIN IMMEDIATE");
  try {
    const row = db
      .prepare("SELECT * FROM appointments WHERE token = ? LIMIT 1")
      .get(token.trim()) as unknown as AppointmentRow | undefined;
    if (!row) {
      db.exec("ROLLBACK");
      return { ok: false, error: "Cita no encontrada." };
    }
    const view = rowToAppointmentView(row);
    if (row.status !== "confirmada" || !view.canPatientManage) {
      db.exec("ROLLBACK");
      return {
        ok: false,
        error: `Solo puedes reprogramar con al menos ${view.cutoffHours} h de anticipación.`,
      };
    }

    if (row.date_iso === newDateIso && row.hour === newHour) {
      db.exec("ROLLBACK");
      return {
        ok: false,
        error: "Ese ya es tu horario actual. Elige una fecha u hora diferente.",
      };
    }

    const span = occupiedHourSpan(row.duration_min, row.buffer_min);
    const day = daySlotsFor(newDateIso, row.service_id, row.id, span);
    if (day.reason === "fuera_de_ventana") {
      db.exec("ROLLBACK");
      return { ok: false, error: `Solo puedes agendar entre ${day.windowStartIso} y ${day.windowEndIso}.` };
    }
    if (day.reason === "no_atiende") {
      db.exec("ROLLBACK");
      return { ok: false, error: "Ese día no hay atención. Elige otro." };
    }
    if (day.reason === "cerrado") {
      db.exec("ROLLBACK");
      return { ok: false, error: `Ese día está bloqueado (${day.blockedLabel ?? "Bloqueo"}). Elige otro.` };
    }

    const slot = day.hours.find((h) => h.hour === newHour);
    if (!slot) {
      db.exec("ROLLBACK");
      return { ok: false, error: "Ese horario está fuera de disponibilidad o bloqueado." };
    }
    if (slot.current) {
      db.exec("ROLLBACK");
      return { ok: false, error: "Ese ya es tu horario actual. Elige una fecha u hora diferente." };
    }
    if (slot.taken) {
      db.exec("ROLLBACK");
      return { ok: false, error: "El nuevo horario ya está ocupado. Elige otro." };
    }

    // Doble verificación explícita de solapamiento por duración+buffer contra otras citas confirmadas
    const sameDayRows = db
      .prepare(
        `SELECT id, date_iso, hour, duration_min, buffer_min
         FROM appointments
         WHERE status = 'confirmada' AND date_iso = ? AND id != ?`,
      )
      .all(newDateIso, row.id) as unknown as ActiveSlotRow[];
    const occupied = buildOccupiedHoursMap(sameDayRows).get(newDateIso) ?? new Set<number>();
    for (let offset = 0; offset < span; offset++) {
      if (occupied.has(newHour + offset)) {
        db.exec("ROLLBACK");
        return { ok: false, error: "El nuevo horario se traslapa con otra cita confirmada. Elige otro." };
      }
    }

    db.prepare(`UPDATE appointments SET date_iso = ?, hour = ?, updated_at = ? WHERE id = ?`).run(
      newDateIso,
      newHour,
      now,
      row.id,
    );

    // Cancelar recordatorios anteriores y crear los nuevos
    cancelPendingRemindersForAppointment(row.id);

    const emailInfo = {
      token: row.token,
      serviceName: row.service_name,
      durationMin: row.duration_min,
      modality: row.modality,
      dateIso: newDateIso,
      hour: newHour,
      patientName: row.patient_name,
      patientEmail: row.patient_email,
      patientPhone: row.patient_phone,
      note: row.note,
    };

    const movedMsg = buildPatientEmail("confirmacion_reprogramada", emailInfo);
    enqueueNotification({
      appointmentId: row.id,
      kind: "confirmacion_reprogramada",
      toEmail: row.patient_email,
      subject: movedMsg.subject,
      bodyText: movedMsg.text,
      bodyHtml: movedMsg.html,
      dueAt: now,
    });

    const startMs = zonedToUtcMs(newDateIso, newHour, 0, profile.timeZone);
    const reminderMsg = buildPatientEmail("recordatorio", emailInfo);
    enqueueNotification({
      appointmentId: row.id,
      kind: "recordatorio",
      toEmail: row.patient_email,
      subject: reminderMsg.subject,
      bodyText: reminderMsg.text,
      bodyHtml: reminderMsg.html,
      dueAt: Math.max(now + 60_000, startMs - profile.cancelCutoffHours * 3600_000),
    });

    db.exec("COMMIT");
    return { ok: true };
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      /* ya revertida */
    }
    if (String(err).includes("UNIQUE")) {
      return { ok: false, error: "Ese horario se ocupó justo ahora." };
    }
    throw err;
  }
}

export function completeAppointment(id: number): void {
  getDb()
    .prepare(
      `UPDATE appointments SET status = 'completada', updated_at = ? WHERE id = ? AND status = 'confirmada'`,
    )
    .run(Date.now(), id);
}

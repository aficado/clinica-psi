import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const tempDir = mkdtempSync(join(tmpdir(), "raiz-viva-test-"));
const tempDbPath = join(tempDir, "test.db");

process.env.DATABASE_PATH = tempDbPath;
process.env.SESSION_SECRET = "a".repeat(64);

const { closeDb, getDb } = await import("@/lib/db");
const {
  authenticateUser,
  createDbSession,
  getUserFromSessionToken,
  hashPassword,
  revokeSessionToken,
  verifyPassword,
} = await import("@/lib/auth-core");
const { detectImageByMagicBytes } = await import("@/lib/storage");
const { addDaysIso, dowOfIso, todayIsoInTz, zonedToUtcMs } = await import("@/lib/tz");
const { safeJsonLd, sanitizeMapEmbedUrl } = await import("@/lib/utils");
const { updateSiteProfile } = await import("@/lib/profile");
const { upsertService } = await import("@/lib/services");
const {
  addException,
  cancelAppointment,
  createAppointment,
  daySlotsFor,
  deleteException,
  freeDay,
  listExceptions,
  occupiedHourSpan,
  rescheduleAppointment,
  saveRule,
} = await import("@/lib/schedule");

const TZ = "America/Mexico_City";

function nextWeekdayFrom(startIso: string, targetDow: number): string {
  let cursor = startIso;
  for (let i = 0; i < 14; i++) {
    if (dowOfIso(cursor) === targetDow) return cursor;
    cursor = addDaysIso(cursor, 1);
  }
  throw new Error(`No weekday found for dow=${targetDow} from ${startIso}`);
}

describe("raiz-viva core integration tests", () => {
  let shortServiceId = 0;
  let longServiceId = 0;
  let baseDay = "";

  before(() => {
    getDb();
    updateSiteProfile({
      timeZone: TZ,
      bookingEnabled: true,
      bookingWindowDays: 60,
      cancelCutoffHours: 24,
    });

    // Asegurar días laborales Lun–Vie 9..19 inclusivo
    for (let dow = 1; dow <= 5; dow++) {
      const r = saveRule({ dayOfWeek: dow, openHour: 9, closeHour: 19, active: true });
      assert.equal(r.ok, true);
    }

    const s1 = upsertService({
      name: "Consulta Individual 50",
      category: "Terapia",
      durationMin: 50,
      bufferMin: 10,
      priceMxn: 900,
      modalities: ["presencial", "enlinea"],
      summary: "Sesión individual estándar.",
      description: "Descripción de prueba para sesión de 50 minutos con buffer de 10.",
      benefits: ["Claridad"],
      faq: [],
      imageUrl: "",
      visible: true,
    });
    assert.equal(s1.ok, true);
    shortServiceId = s1.id;

    const s2 = upsertService({
      name: "Sesión Intensiva 90",
      category: "Terapia",
      durationMin: 90,
      bufferMin: 10,
      priceMxn: 1500,
      modalities: ["presencial", "enlinea"],
      summary: "Sesión extendida de 90 minutos.",
      description: "Descripción de prueba para sesión de 90 minutos con buffer de 10.",
      benefits: ["Profundidad"],
      faq: [],
      imageUrl: "",
      visible: true,
    });
    assert.equal(s2.ok, true);
    longServiceId = s2.id;

    // Elegir un lunes al menos 10 días en el futuro (dentro de ventana y fuera de cutoff)
    baseDay = nextWeekdayFrom(addDaysIso(todayIsoInTz(TZ), 10), 1);
  });

  after(() => {
    closeDb();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("1. hashes/verifies passwords and manages revocable DB sessions", () => {
    const hash = hashPassword("ClaveSegura#2026");
    assert.ok(hash.startsWith("scrypt:"));
    assert.equal(verifyPassword("ClaveSegura#2026", hash), true);
    assert.equal(verifyPassword("clave-incorrecta", hash), false);
    assert.equal(verifyPassword("ClaveSegura#2026", "invalid-hash"), false);

    const db = getDb();
    const now = Date.now();
    const res = db
      .prepare(
        `INSERT INTO users (email, password_hash, full_name, role, active, created_at, updated_at)
         VALUES (?, ?, ?, 'admin', 1, ?, ?)`,
      )
      .run("admin-test@example.com", hash, "Admin Test", now, now);
    const userId = Number(res.lastInsertRowid);

    const authed = authenticateUser("ADMIN-TEST@example.com", "ClaveSegura#2026");
    assert.ok(authed);
    assert.equal(authed.id, userId);
    assert.equal(authenticateUser("admin-test@example.com", "mal"), null);

    const { rawToken, expiresAt } = createDbSession(userId);
    assert.ok(rawToken.length >= 64);
    assert.ok(expiresAt > Date.now());

    const fromSession = getUserFromSessionToken(rawToken);
    assert.ok(fromSession);
    assert.equal(fromSession.email, "admin-test@example.com");

    revokeSessionToken(rawToken);
    assert.equal(getUserFromSessionToken(rawToken), null);
    assert.equal(getUserFromSessionToken("short"), null);
  });

  it("2. validates uploaded images strictly by magic bytes", () => {
    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const jpg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]);
    const webp = Buffer.from("RIFF\x24\x00\x00\x00WEBP", "binary");

    assert.deepEqual(detectImageByMagicBytes(png), { mime: "image/png", ext: "png" });
    assert.deepEqual(detectImageByMagicBytes(jpg), { mime: "image/jpeg", ext: "jpg" });
    assert.deepEqual(detectImageByMagicBytes(webp), { mime: "image/webp", ext: "webp" });

    assert.equal(detectImageByMagicBytes(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>")), null);
    assert.equal(detectImageByMagicBytes(Buffer.from("<html><body><script>alert(1)</script></body></html>")), null);
    assert.equal(detectImageByMagicBytes(Buffer.alloc(0)), null);
    assert.equal(detectImageByMagicBytes(Buffer.from("not-an-image-at-all")), null);
  });

  it("3. handles timezone math, safeJsonLd escaping, and map embed URL sanitization", () => {
    // America/Mexico_City is UTC-6 year-round (no DST)
    const utcMs = zonedToUtcMs("2026-06-15", 10, 0, "America/Mexico_City");
    assert.equal(new Date(utcMs).toISOString(), "2026-06-15T16:00:00.000Z");

    // Europe/Madrid is UTC+2 in summer (CEST)
    const madridMs = zonedToUtcMs("2026-06-15", 10, 0, "Europe/Madrid");
    assert.equal(new Date(madridMs).toISOString(), "2026-06-15T08:00:00.000Z");

    // Near UTC midnight: Mexico City is previous day, Tokyo is current day
    const instant = new Date("2026-06-15T02:00:00.000Z");
    assert.equal(todayIsoInTz("America/Mexico_City", instant), "2026-06-14");
    assert.equal(todayIsoInTz("Asia/Tokyo", instant), "2026-06-15");

    // Day of week independent of host TZ
    assert.equal(dowOfIso("2026-12-20"), 0); // Domingo
    assert.equal(dowOfIso("2026-12-21"), 1); // Lunes
    assert.equal(dowOfIso("2026-12-26"), 6); // Sábado

    // safeJsonLd escapes '<'
    const payload = { bio: "</script><script>alert(1)</script>" };
    const serialized = safeJsonLd(payload);
    assert.equal(serialized.includes("<"), false);
    assert.ok(serialized.includes("\\u003c/script>"));
    assert.deepEqual(JSON.parse(serialized), payload);

    // sanitizeMapEmbedUrl allowlist
    assert.equal(sanitizeMapEmbedUrl("https://evil.example/"), null);
    assert.equal(sanitizeMapEmbedUrl("http://maps.google.com/maps?q=Colima&output=embed"), null);
    assert.equal(sanitizeMapEmbedUrl("https://www.google.com/search?q=Colima"), null);
    assert.equal(
      sanitizeMapEmbedUrl("https://maps.google.com/maps?q=Colima&output=embed"),
      "https://maps.google.com/maps?q=Colima&output=embed",
    );
  });

  it("4. offers inclusive openHour..closeHour slots", () => {
    const friday = addDaysIso(baseDay, 4); // Viernes
    assert.equal(dowOfIso(friday), 5);
    saveRule({ dayOfWeek: 5, openHour: 9, closeHour: 12, active: true });

    const slots = daySlotsFor(friday, shortServiceId);
    assert.equal(slots.reason, null);
    assert.deepEqual(
      slots.hours.map((h) => h.hour),
      [9, 10, 11, 12],
    );
    assert.equal(slots.freeCount, 4);

    // Restaurar viernes
    saveRule({ dayOfWeek: 5, openHour: 9, closeHour: 19, active: true });
  });

  it("5. blocks both hours for a 90-min service + buffer and rejects overlapping booking", () => {
    assert.equal(occupiedHourSpan(90, 10), 2);
    const day = baseDay; // Lunes

    const first = createAppointment({
      serviceId: longServiceId,
      modality: "presencial",
      dateIso: day,
      hour: 10,
      patientName: "Paciente Uno",
      patientEmail: "uno@example.com",
      patientPhone: "3121234567",
      note: "",
      consent: true,
    });
    assert.equal(first.ok, true);

    const slotsAfter = daySlotsFor(day, shortServiceId);
    const h10 = slotsAfter.hours.find((h) => h.hour === 10);
    const h11 = slotsAfter.hours.find((h) => h.hour === 11);
    const h12 = slotsAfter.hours.find((h) => h.hour === 12);
    assert.equal(h10?.taken, true);
    assert.equal(h11?.taken, true);
    assert.equal(h12?.taken, false);

    // Intentar agendar a las 11:00 debe ser rechazado (solapamiento con 10:00 de 90+10 min)
    const overlap = createAppointment({
      serviceId: shortServiceId,
      modality: "enlinea",
      dateIso: day,
      hour: 11,
      patientName: "Paciente Dos",
      patientEmail: "dos@example.com",
      patientPhone: "",
      note: "",
      consent: true,
    });
    assert.equal(overlap.ok, false);
  });

  it("6. rejects double-booking on the exact same slot", () => {
    const day = addDaysIso(baseDay, 1); // Martes

    const first = createAppointment({
      serviceId: shortServiceId,
      modality: "presencial",
      dateIso: day,
      hour: 14,
      patientName: "Primero",
      patientEmail: "primero@example.com",
      patientPhone: "",
      note: "",
      consent: true,
    });
    assert.equal(first.ok, true);

    const second = createAppointment({
      serviceId: shortServiceId,
      modality: "presencial",
      dateIso: day,
      hour: 14,
      patientName: "Segundo",
      patientEmail: "segundo@example.com",
      patientPhone: "",
      note: "",
      consent: true,
    });
    assert.equal(second.ok, false);
  });

  it("7. enforces bookingEnabled = false server-side in createAppointment", () => {
    const day = addDaysIso(baseDay, 1);
    updateSiteProfile({ bookingEnabled: false });
    try {
      const blocked = createAppointment({
        serviceId: shortServiceId,
        modality: "presencial",
        dateIso: day,
        hour: 16,
        patientName: "Paciente Bloqueado",
        patientEmail: "bloqueado@example.com",
        patientPhone: "",
        note: "",
        consent: true,
      });
      assert.equal(blocked.ok, false);
    } finally {
      updateSiteProfile({ bookingEnabled: true });
    }
  });

  it("8. keeps date_exception note private and exposes only generic blockedLabel", () => {
    const day = addDaysIso(baseDay, 2); // Miércoles
    const secretNote = "SECRETO-DOCTOR";

    const ex = addException({
      dateFrom: day,
      dateTo: day,
      kind: "vacaciones",
      note: secretNote,
      startHour: null,
      endHour: null,
    });
    assert.equal(ex.ok, true);

    const slots = daySlotsFor(day, shortServiceId);
    assert.equal(slots.reason, "cerrado");
    assert.equal(slots.blockedLabel, "Vacaciones");
    assert.equal(JSON.stringify(slots).includes(secretNote), false);

    const attempt = createAppointment({
      serviceId: shortServiceId,
      modality: "presencial",
      dateIso: day,
      hour: 10,
      patientName: "Paciente Curioso",
      patientEmail: "curioso@example.com",
      patientPhone: "",
      note: "",
      consent: true,
    });
    assert.equal(attempt.ok, false);
    assert.equal(attempt.error.includes(secretNote), false);

    deleteException(ex.id);
  });

  it("9. splits a 3-day exception range atomically when calling freeDay on the middle day", () => {
    const d1 = nextWeekdayFrom(addDaysIso(baseDay, 7), 1); // Lunes siguiente
    const d2 = addDaysIso(d1, 1); // Martes siguiente
    const d3 = addDaysIso(d1, 2); // Miércoles siguiente

    const ex = addException({
      dateFrom: d1,
      dateTo: d3,
      kind: "bloqueo",
      note: "Congreso privado",
      startHour: null,
      endHour: null,
    });
    assert.equal(ex.ok, true);

    assert.equal(daySlotsFor(d1, shortServiceId).reason, "cerrado");
    assert.equal(daySlotsFor(d2, shortServiceId).reason, "cerrado");
    assert.equal(daySlotsFor(d3, shortServiceId).reason, "cerrado");

    const freed = freeDay(d2);
    assert.equal(freed.ok, true);
    assert.equal(freed.affected, 1);

    assert.equal(daySlotsFor(d1, shortServiceId).reason, "cerrado");
    assert.equal(daySlotsFor(d1, shortServiceId).blockedLabel, "Bloqueo");
    assert.equal(daySlotsFor(d2, shortServiceId).reason, null);
    assert.ok(daySlotsFor(d2, shortServiceId).freeCount > 0);
    assert.equal(daySlotsFor(d3, shortServiceId).reason, "cerrado");

    const splitRanges = listExceptions().filter((e) => e.dateFrom >= d1 && e.dateTo <= d3);
    assert.equal(splitRanges.length, 2);
    assert.deepEqual(
      splitRanges.map((r) => [r.dateFrom, r.dateTo]),
      [
        [d1, d1],
        [d3, d3],
      ],
    );

    for (const r of splitRanges) deleteException(r.id);
  });

  it("10. deletes stale pending recordatorio rows on reschedule and cancel", () => {
    const dayInitial = addDaysIso(baseDay, 3); // Jueves
    const dayMoved = addDaysIso(baseDay, 4); // Viernes

    const created = createAppointment({
      serviceId: shortServiceId,
      modality: "enlinea",
      dateIso: dayInitial,
      hour: 15,
      patientName: "Paciente Recordatorio",
      patientEmail: "recordatorio@example.com",
      patientPhone: "",
      note: "",
      consent: true,
    });
    assert.equal(created.ok, true);

    const db = getDb();
    const getPendingReminders = (appointmentId: number) =>
      db
        .prepare(
          `SELECT id, due_at, body_text FROM notifications
           WHERE appointment_id = ? AND kind = 'recordatorio' AND sent_at IS NULL`,
        )
        .all(appointmentId) as Array<{ id: number; due_at: number; body_text: string }>;

    const beforeMove = getPendingReminders(created.appointmentId);
    assert.equal(beforeMove.length, 1);
    const oldReminderId = beforeMove[0].id;

    // Reprogramar debe borrar el recordatorio viejo y crear uno nuevo
    const moved = rescheduleAppointment(created.token, dayMoved, 11);
    assert.equal(moved.ok, true);

    const afterMove = getPendingReminders(created.appointmentId);
    assert.equal(afterMove.length, 1);
    assert.notEqual(afterMove[0].id, oldReminderId);
    const oldStillThere = db.prepare("SELECT id FROM notifications WHERE id = ?").get(oldReminderId);
    assert.equal(oldStillThere, undefined);

    // Cancelar debe eliminar el recordatorio pendiente y encolar cancelación
    const cancelled = cancelAppointment(created.token, { enforceCutoff: true });
    assert.equal(cancelled.ok, true);

    const afterCancel = getPendingReminders(created.appointmentId);
    assert.equal(afterCancel.length, 0);

    const cancelNotif = db
      .prepare(
        `SELECT COUNT(*) AS c FROM notifications WHERE appointment_id = ? AND kind = 'cancelacion'`,
      )
      .get(created.appointmentId) as { c: number };
    assert.equal(cancelNotif.c, 1);
  });

  it("11. blocks rescheduling to the exact same date and hour (backend + daySlotsFor current flag)", () => {
    const day = nextWeekdayFrom(addDaysIso(baseDay, 14), 1); // Lunes +2 semanas

    const created = createAppointment({
      serviceId: shortServiceId,
      modality: "presencial",
      dateIso: day,
      hour: 10,
      patientName: "Paciente Reprogramar Misma Hora",
      patientEmail: "misma-hora@example.com",
      patientPhone: "",
      note: "",
      consent: true,
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    // En daySlotsFor con excludeAppointmentId, la hora 10 debe venir marcada como current=true y taken=true
    const slots = daySlotsFor(day, shortServiceId, created.appointmentId);
    const h10 = slots.hours.find((h) => h.hour === 10);
    const h11 = slots.hours.find((h) => h.hour === 11);
    assert.equal(h10?.taken, true);
    assert.equal(h10?.current, true);
    assert.equal(h11?.taken, false);
    assert.equal(h11?.current, undefined);

    // Intentar reprogramar a la misma fecha y hora DEBE fallar
    const sameRes = rescheduleAppointment(created.token, day, 10);
    assert.equal(sameRes.ok, false);
    if (!sameRes.ok) {
      assert.match(sameRes.error, /horario actual/i);
    }

    cancelAppointment(created.token, { enforceCutoff: false });
  });

  it("12. blocks rescheduling onto an occupied hour or overlapping a 90-min session", () => {
    const day = nextWeekdayFrom(addDaysIso(baseDay, 14), 2); // Martes +2 semanas

    // Cita A: 90+10 min a las 10:00 (ocupa 10:00 y 11:00)
    const apptA = createAppointment({
      serviceId: longServiceId,
      modality: "presencial",
      dateIso: day,
      hour: 10,
      patientName: "Paciente A 90min",
      patientEmail: "a90@example.com",
      patientPhone: "",
      note: "",
      consent: true,
    });
    assert.equal(apptA.ok, true);

    // Cita B: 50+10 min a las 14:00 (ocupa 14:00)
    const apptB = createAppointment({
      serviceId: shortServiceId,
      modality: "enlinea",
      dateIso: day,
      hour: 14,
      patientName: "Paciente B 50min",
      patientEmail: "b50@example.com",
      patientPhone: "",
      note: "",
      consent: true,
    });
    assert.equal(apptB.ok, true);
    if (!apptA.ok || !apptB.ok) return;

    // B NO puede reprogramar a 10:00 ni a 11:00 (ocupadas por A)
    assert.equal(rescheduleAppointment(apptB.token, day, 10).ok, false);
    assert.equal(rescheduleAppointment(apptB.token, day, 11).ok, false);

    // A (90 min = 2 bloques) NO puede reprogramar a 13:00 (traslaparía con B en 14:00) ni a 14:00
    assert.equal(rescheduleAppointment(apptA.token, day, 13).ok, false);
    assert.equal(rescheduleAppointment(apptA.token, day, 14).ok, false);

    // A SÍ puede reprogramar a 11:00 en el mismo día (11:00 y 12:00 quedan libres al soltar 10:00)
    const moveAdjacent = rescheduleAppointment(apptA.token, day, 11);
    assert.equal(moveAdjacent.ok, true);

    // Ahora 10:00 quedó libre para B, pero 11:00 y 12:00 están ocupadas por A
    assert.equal(rescheduleAppointment(apptB.token, day, 11).ok, false);
    assert.equal(rescheduleAppointment(apptB.token, day, 12).ok, false);
    assert.equal(rescheduleAppointment(apptB.token, day, 10).ok, true);

    cancelAppointment(apptA.token, { enforceCutoff: false });
    cancelAppointment(apptB.token, { enforceCutoff: false });
  });
});

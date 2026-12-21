#!/usr/bin/env node
/**
 * Worker de cola de correos (`notifications`).
 * Ejecutar con: `npm run notifications` (carga .env.local automáticamente vía --env-file-if-exists).
 * Seguro contra ejecuciones concurrentes (bloqueo por `locked_at`) y límite de reintentos (`MAX_ATTEMPTS`).
 */

import { DatabaseSync } from "node:sqlite";
import { isAbsolute, join } from "node:path";
import nodemailer from "nodemailer";

const MAX_ATTEMPTS = 5;
const LOCK_TTL_MS = 5 * 60_000;

const configuredPath = process.env.DATABASE_PATH?.trim();
const dbPath = !configuredPath
  ? join(process.cwd(), "data", "raiz-viva.db")
  : isAbsolute(configuredPath)
    ? configuredPath
    : join(process.cwd(), configuredPath);

const db = new DatabaseSync(dbPath);
db.exec("PRAGMA busy_timeout = 5000;");

const hasTable = db
  .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='notifications'")
  .get();
if (!hasTable) {
  console.error("notifications: la tabla no existe aún. Ejecuta `npm run seed` primero.");
  process.exit(1);
}

const resendKey = process.env.RESEND_API_KEY?.trim();
const smtpHost = process.env.SMTP_HOST?.trim();
const smtpUser = process.env.SMTP_USER?.trim();
const smtpPass = process.env.SMTP_PASS?.trim();
const fromEmail = process.env.EMAIL_FROM?.trim() || smtpUser || "Citas <onboarding@resend.dev>";

if (!resendKey && !(smtpHost && smtpUser && smtpPass)) {
  const pending = db
    .prepare("SELECT COUNT(*) AS c FROM notifications WHERE sent_at IS NULL AND due_at <= ? AND attempts < ?")
    .get(Date.now(), MAX_ATTEMPTS).c;
  console.log(`notifications: ${pending} pendientes (sin RESEND_API_KEY ni SMTP_* configurados).`);
  process.exit(0);
}

const now = Date.now();
const staleLock = now - LOCK_TTL_MS;

// Reclamar lote de forma atómica para evitar duplicados si dos cron corren a la vez
db.exec("BEGIN IMMEDIATE");
let claimed = [];
try {
  claimed = db
    .prepare(
      `SELECT id, to_email, subject, body_text, body_html
       FROM notifications
       WHERE sent_at IS NULL
         AND due_at <= ?
         AND attempts < ?
         AND (locked_at IS NULL OR locked_at < ?)
       ORDER BY due_at ASC
       LIMIT 50`,
    )
    .all(now, MAX_ATTEMPTS, staleLock);

  const lockStmt = db.prepare("UPDATE notifications SET locked_at = ? WHERE id = ?");
  for (const row of claimed) lockStmt.run(now, row.id);
  db.exec("COMMIT");
} catch (err) {
  db.exec("ROLLBACK");
  throw err;
}

if (claimed.length === 0) {
  console.log("notifications: sin correos vencidos pendientes.");
  process.exit(0);
}

const transporter =
  !resendKey && smtpHost && smtpUser && smtpPass
    ? nodemailer.createTransport({
        host: smtpHost,
        port: Number(process.env.SMTP_PORT || 465),
        secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : true,
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 10000,
        auth: { user: smtpUser, pass: smtpPass },
      })
    : null;

const markOk = db.prepare(
  "UPDATE notifications SET sent_at = ?, locked_at = NULL, provider = ?, detail = '', attempts = attempts + 1 WHERE id = ?",
);
const markFail = db.prepare(
  "UPDATE notifications SET locked_at = NULL, provider = 'error', detail = ?, attempts = attempts + 1 WHERE id = ?",
);

let sent = 0;
for (const row of claimed) {
  try {
    if (resendKey) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [row.to_email],
          subject: row.subject,
          text: row.body_text,
          html: row.body_html || undefined,
        }),
      });
      if (res.ok) {
        markOk.run(Date.now(), "resend", row.id);
        sent++;
      } else {
        const err = `Resend HTTP ${res.status}: ${(await res.text().catch(() => "")).slice(0, 180)}`;
        markFail.run(err, row.id);
      }
    } else if (transporter) {
      await transporter.sendMail({
        from: fromEmail,
        to: row.to_email,
        subject: row.subject,
        text: row.body_text,
        html: row.body_html || undefined,
      });
      markOk.run(Date.now(), "smtp", row.id);
      sent++;
    }
  } catch (err) {
    markFail.run(String(err?.message ?? err).slice(0, 220), row.id);
  }
}

console.log(`notifications: ${sent}/${claimed.length} enviados.`);

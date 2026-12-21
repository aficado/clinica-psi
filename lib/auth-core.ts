import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { getDb } from "@/lib/db";

export const SESSION_COOKIE_NAME = "rv_session";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 horas

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: "admin";
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET no configurado o demasiado corto (mínimo 32 caracteres en .env.local).",
    );
  }
  return secret;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hexKey] = parts;
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(hexKey, "hex");
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

function hashSessionToken(rawToken: string): string {
  const secret = getSessionSecret();
  return createHash("sha256").update(`${secret}:${rawToken}`).digest("hex");
}

export function authenticateUser(email: string, password: string): AuthUser | null {
  const db = getDb();
  const normalized = email.trim().toLowerCase();
  const row = db
    .prepare(
      `SELECT id, email, password_hash, full_name, role, active
       FROM users
       WHERE email = ? LIMIT 1`,
    )
    .get(normalized) as
    | {
        id: number;
        email: string;
        password_hash: string;
        full_name: string;
        role: "admin";
        active: number;
      }
    | undefined;

  if (!row || row.active !== 1) return null;
  if (!verifyPassword(password, row.password_hash)) return null;

  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
  };
}

export function createDbSession(userId: number): { rawToken: string; expiresAt: number } {
  const db = getDb();
  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;

  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
     VALUES (?, ?, ?, ?)`,
  ).run(tokenHash, userId, expiresAt, now);

  db.prepare(`DELETE FROM sessions WHERE expires_at < ?`).run(now - 24 * 60 * 60 * 1000);

  return { rawToken, expiresAt };
}

export function getUserFromSessionToken(rawToken: string | null | undefined): AuthUser | null {
  if (!rawToken || rawToken.length < 32) return null;
  try {
    const tokenHash = hashSessionToken(rawToken);
    const db = getDb();
    const now = Date.now();
    const row = db
      .prepare(
        `SELECT u.id, u.email, u.full_name, u.role
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?
           AND s.revoked_at IS NULL
           AND s.expires_at > ?
           AND u.active = 1
         LIMIT 1`,
      )
      .get(tokenHash, now) as
      | { id: number; email: string; full_name: string; role: "admin" }
      | undefined;

    if (!row) return null;
    return {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      role: row.role,
    };
  } catch {
    return null;
  }
}

export function revokeSessionToken(rawToken: string | null | undefined): void {
  if (!rawToken) return;
  try {
    const tokenHash = hashSessionToken(rawToken);
    getDb()
      .prepare(`UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL`)
      .run(Date.now(), tokenHash);
  } catch {
    /* ignore */
  }
}

/**
 * Utilidades de fecha y hora conscientes de zona horaria IANA (`Intl.DateTimeFormat`).
 * Nunca dependen de la zona horaria del sistema operativo del servidor.
 */

export const DEFAULT_TIME_ZONE = "America/Mexico_City";

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat("en-US", { timeZone: tz }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function safeTimeZone(tz?: string | null): string {
  const candidate = (tz ?? "").trim();
  return candidate && isValidTimeZone(candidate) ? candidate : DEFAULT_TIME_ZONE;
}

export function getZonedParts(date: Date, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const tz = safeTimeZone(timeZone);
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const map: Record<string, number> = {};
  for (const part of fmt.formatToParts(date)) {
    if (part.type !== "literal") {
      map[part.type] = Number(part.value);
    }
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour === 24 ? 0 : map.hour,
    minute: map.minute,
    second: map.second,
  };
}

export function todayIsoInTz(timeZone: string, now: Date = new Date()): string {
  const p = getZonedParts(now, timeZone);
  return `${String(p.year).padStart(4, "0")}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function addDaysIso(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

/** 0 = domingo ... 6 = sábado (independiente del TZ del servidor). */
export function dowOfIso(dateIso: string): number {
  const [y, m, d] = dateIso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay();
}

export function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0, 12, 0, 0)).getUTCDate();
}

/**
 * Convierte una fecha/hora de pared en `timeZone` a milisegundos UTC exactos
 * (maneja cambios DST mediante corrección iterativa).
 */
export function zonedToUtcMs(
  dateIso: string,
  hour: number,
  minute: number,
  timeZone: string,
): number {
  const tz = safeTimeZone(timeZone);
  const [y, m, d] = dateIso.split("-").map(Number);
  const targetAsUtc = Date.UTC(y, m - 1, d, hour, minute, 0);
  let guess = targetAsUtc;

  for (let i = 0; i < 3; i++) {
    const p = getZonedParts(new Date(guess), tz);
    const seenAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0);
    const diff = targetAsUtc - seenAsUtc;
    if (diff === 0) break;
    guess += diff;
  }
  return guess;
}

export function formatDateLongEs(dateIso: string, timeZone: string): string {
  if (!ISO_DATE_RE.test(dateIso)) return dateIso;
  const tz = safeTimeZone(timeZone);
  const ms = zonedToUtcMs(dateIso, 12, 0, tz);
  return new Intl.DateTimeFormat("es-MX", {
    timeZone: tz,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(ms));
}

export function formatTimestampEs(ms: number, timeZone: string): string {
  const tz = safeTimeZone(timeZone);
  return new Intl.DateTimeFormat("es-MX", {
    timeZone: tz,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(ms));
}

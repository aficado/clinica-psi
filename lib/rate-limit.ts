/**
 * Rate limiter en memoria por ventana deslizante.
 * Protege login, reservas públicas, autogestión y subidas contra abuso.
 */

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();
let lastPrune = Date.now();

function prune(now: number, maxWindowMs: number): void {
  if (now - lastPrune < 60_000) return;
  lastPrune = now;
  for (const [key, b] of buckets.entries()) {
    b.timestamps = b.timestamps.filter((t) => now - t < maxWindowMs);
    if (b.timestamps.length === 0) buckets.delete(key);
  }
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { ok: true; remaining: number } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  prune(now, Math.max(windowMs, 15 * 60_000));

  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    buckets.set(key, bucket);
    return { ok: false, retryAfterSec };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);
  return { ok: true, remaining: limit - bucket.timestamps.length };
}

export function resetRateLimitForTests(): void {
  buckets.clear();
}

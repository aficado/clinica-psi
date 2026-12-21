import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { isAbsolute, join } from "node:path";

/**
 * Adaptador de almacenamiento portable.
 * Local: escribe fuera de `public/` (`./storage/uploads/`) y sirve mediante `/api/uploads/[name]`.
 * Nube: reemplazar `putUpload` / `readUpload` / `deleteUpload` por S3/R2 sin tocar formularios ni BD.
 */

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const SAFE_NAME_RE = /^rv-[a-f0-9-]{36}\.(jpg|png|webp)$/;

export interface DetectedImage {
  mime: "image/jpeg" | "image/png" | "image/webp";
  ext: "jpg" | "png" | "webp";
}

/** Validación estricta por magic bytes (rechaza SVG, HTML, binarios renombrados). */
export function detectImageByMagicBytes(buf: Buffer): DetectedImage | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }

  return null;
}

function getLocalUploadsDir(): string {
  const base = process.env.STORAGE_LOCAL_DIR?.trim() || "./storage";
  const resolved = isAbsolute(base) ? base : join(process.cwd(), base);
  return join(resolved, "uploads");
}

export function isValidUploadName(name: string): boolean {
  return SAFE_NAME_RE.test(name);
}

export function mimeForUploadName(name: string): string {
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

export async function saveUploadedImage(buf: Buffer): Promise<{
  ok: true;
  fileName: string;
  url: string;
  mime: string;
  size: number;
} | {
  ok: false;
  error: string;
}> {
  if (buf.length === 0) {
    return { ok: false, error: "El archivo está vacío." };
  }
  if (buf.length > MAX_IMAGE_BYTES) {
    return { ok: false, error: "La imagen excede el límite de 5 MB." };
  }

  const detected = detectImageByMagicBytes(buf);
  if (!detected) {
    return {
      ok: false,
      error: "Formato no permitido. Solo se aceptan imágenes reales JPG, PNG o WebP.",
    };
  }

  const dir = getLocalUploadsDir();
  await mkdir(dir, { recursive: true });
  const fileName = `rv-${randomUUID()}.${detected.ext}`;
  await writeFile(join(dir, fileName), buf);

  return {
    ok: true,
    fileName,
    url: `/api/uploads/${fileName}`,
    mime: detected.mime,
    size: buf.length,
  };
}

export async function readUploadedImage(fileName: string): Promise<{
  buf: Buffer;
  mime: string;
} | null> {
  if (!isValidUploadName(fileName)) return null;
  try {
    const buf = await readFile(join(getLocalUploadsDir(), fileName));
    return { buf, mime: mimeForUploadName(fileName) };
  } catch {
    return null;
  }
}

export async function deleteUploadedImageByUrl(url: string): Promise<void> {
  const prefix = "/api/uploads/";
  if (!url.startsWith(prefix)) return;
  const fileName = url.slice(prefix.length);
  if (!isValidUploadName(fileName)) return;
  try {
    await unlink(join(getLocalUploadsDir(), fileName));
  } catch {
    // Si el archivo ya no existe en disco, ignorar.
  }
}

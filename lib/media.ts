import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, open, stat, unlink, writeFile } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { promisify } from "node:util";

/**
 * Motor de video autohospedado y archivos privados del LMS (módulo puro Node 22, cero imports `next/*`).
 * Valida por magic bytes + ffprobe, normaliza a MP4 H.264/AAC con faststart
 * y almacena fuera de `public/` en `${STORAGE_LOCAL_DIR}/videos/` y `${STORAGE_LOCAL_DIR}/lms-files/`.
 */

const execFileAsync = promisify(execFile);

export const MAX_VIDEO_BYTES = 300 * 1024 * 1024; // 300 MB
export const MAX_LMS_PDF_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_LMS_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

const SAFE_VIDEO_NAME_RE = /^rvv-[a-f0-9-]{36}\.mp4$/;
const SAFE_LMS_FILE_NAME_RE = /^rvf-[a-f0-9-]{36}\.(pdf|jpg|png|webp|gif|avif)$/;
const BYTE_RANGE_RE = /^bytes=(\d*)-(\d*)$/;

export function isValidVideoFileName(name: string): boolean {
  return SAFE_VIDEO_NAME_RE.test(name);
}

/** Validación estricta por magic bytes para MP4/MOV/M4V y WebM/MKV. */
export function detectVideoByMagicBytes(buf: Buffer): "mp4" | "webm" | null {
  // MP4 / MOV / M4V: bytes 4..8 === "ftyp"
  if (buf.length >= 12 && buf.subarray(4, 8).toString("ascii") === "ftyp") {
    return "mp4";
  }

  // WebM / MKV (EBML): 1A 45 DF A3
  if (
    buf.length >= 4 &&
    buf[0] === 0x1a &&
    buf[1] === 0x45 &&
    buf[2] === 0xdf &&
    buf[3] === 0xa3
  ) {
    return "webm";
  }

  return null;
}

function getLocalStorageBaseDir(): string {
  const base = process.env.STORAGE_LOCAL_DIR?.trim() || "./storage";
  return isAbsolute(base) ? base : join(process.cwd(), base);
}

export function getLocalVideosDir(): string {
  return join(getLocalStorageBaseDir(), "videos");
}

export function getLocalLmsFilesDir(): string {
  return join(getLocalStorageBaseDir(), "lms-files");
}

export function isValidLmsFileName(name: string): boolean {
  return SAFE_LMS_FILE_NAME_RE.test(name);
}

export function getLmsFilePath(fileName: string): string | null {
  if (!isValidLmsFileName(fileName)) return null;
  return join(getLocalLmsFilesDir(), fileName);
}

export type LmsFileDetection = {
  kind: "pdf" | "imagen";
  ext: string;
  mime: string;
};

/** Validación estricta por magic bytes para PDF e imágenes (PNG, JPEG, GIF, WebP, AVIF). */
export function detectLmsFileByMagicBytes(buf: Buffer): LmsFileDetection | null {
  if (buf.length === 0) return null;

  // PDF: %PDF-
  if (buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-") {
    return { kind: "pdf", ext: "pdf", mime: "application/pdf" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { kind: "imagen", ext: "png", mime: "image/png" };
  }

  // JPEG: FF D8 FF
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { kind: "imagen", ext: "jpg", mime: "image/jpeg" };
  }

  // GIF: GIF87a o GIF89a
  if (buf.length >= 6) {
    const header = buf.subarray(0, 6).toString("ascii");
    if (header === "GIF87a" || header === "GIF89a") {
      return { kind: "imagen", ext: "gif", mime: "image/gif" };
    }
  }

  // WebP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { kind: "imagen", ext: "webp", mime: "image/webp" };
  }

  // AVIF: ftyp en 4..8 y marca avif/avis en 8..16
  if (buf.length >= 12 && buf.subarray(4, 8).toString("ascii") === "ftyp") {
    const brands = buf.subarray(8, Math.min(buf.length, 16)).toString("ascii");
    if (brands.includes("avif") || brands.includes("avis")) {
      return { kind: "imagen", ext: "avif", mime: "image/avif" };
    }
  }

  return null;
}

export async function saveLmsFileFromBuffer(
  buf: Buffer,
  allowedKind: "pdf" | "imagen" | "any" = "any",
): Promise<
  | { ok: true; fileName: string; kind: "pdf" | "imagen"; mimeType: string; sizeBytes: number }
  | { ok: false; error: string }
> {
  if (!buf || buf.length === 0) {
    return { ok: false, error: "El archivo está vacío." };
  }

  const detected = detectLmsFileByMagicBytes(buf);
  if (!detected) {
    return {
      ok: false,
      error: "Formato no permitido. Solo se aceptan archivos PDF o imágenes reales (PNG, JPEG, WebP, GIF, AVIF).",
    };
  }

  if (allowedKind !== "any" && detected.kind !== allowedKind) {
    return {
      ok: false,
      error:
        allowedKind === "pdf"
          ? "Solo se permiten archivos PDF válidos."
          : "Solo se permiten imágenes válidas (PNG, JPEG, WebP, GIF o AVIF).",
    };
  }

  const maxBytes = detected.kind === "pdf" ? MAX_LMS_PDF_BYTES : MAX_LMS_IMAGE_BYTES;
  if (buf.length > maxBytes) {
    return {
      ok: false,
      error:
        detected.kind === "pdf"
          ? "El archivo PDF excede el límite máximo de 25 MB."
          : "La imagen excede el límite máximo de 10 MB.",
    };
  }

  const dir = getLocalLmsFilesDir();
  await mkdir(dir, { recursive: true });
  const fileName = `rvf-${randomUUID()}.${detected.ext}`;
  await writeFile(join(dir, fileName), buf);

  return {
    ok: true,
    fileName,
    kind: detected.kind,
    mimeType: detected.mime,
    sizeBytes: buf.length,
  };
}

export async function deleteLmsFile(fileName: string): Promise<boolean> {
  if (!isValidLmsFileName(fileName)) return false;
  const filePath = join(getLocalLmsFilesDir(), fileName);
  try {
    await unlink(filePath);
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") return false;
    throw err;
  }
}

export function getVideoFilePath(fileName: string): string | null {
  if (!isValidVideoFileName(fileName)) return null;
  return join(getLocalVideosDir(), fileName);
}

export function getMediaAccelRedirectPath(fileName: string): string | null {
  const prefix = process.env.MEDIA_ACCEL_PREFIX?.trim();
  if (!prefix || !isValidVideoFileName(fileName)) return null;
  return `${prefix.replace(/\/+$/, "")}/${fileName}`;
}

export function parseByteRange(
  rangeHeader: string | null,
  totalSize: number,
): { start: number; end: number; partial: boolean } | "unsatisfiable" {
  const trimmed = rangeHeader?.trim() ?? "";
  if (!trimmed) {
    return { start: 0, end: Math.max(0, totalSize - 1), partial: false };
  }

  if (totalSize <= 0) {
    return "unsatisfiable";
  }

  const match = BYTE_RANGE_RE.exec(trimmed);
  if (!match) {
    return "unsatisfiable";
  }

  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) {
    return "unsatisfiable";
  }

  // Suffix range: bytes=-N
  if (!rawStart && rawEnd) {
    const suffix = Number(rawEnd);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) {
      return "unsatisfiable";
    }
    const start = Math.max(0, totalSize - suffix);
    return { start, end: totalSize - 1, partial: true };
  }

  const start = Number(rawStart);
  if (!Number.isSafeInteger(start) || start < 0 || start >= totalSize) {
    return "unsatisfiable";
  }

  // Open-ended range: bytes=start-
  if (!rawEnd) {
    return { start, end: totalSize - 1, partial: true };
  }

  const endRaw = Number(rawEnd);
  if (!Number.isSafeInteger(endRaw) || endRaw < start) {
    return "unsatisfiable";
  }

  const end = Math.min(endRaw, totalSize - 1);
  return { start, end, partial: true };
}

interface FfprobeJson {
  format?: { duration?: string | number };
  streams?: Array<{ codec_type?: string }>;
}

export async function probeVideoFile(
  filePath: string,
): Promise<{ ok: true; durationSec: number; hasAudio: boolean } | { ok: false; error: string }> {
  try {
    const { stdout } = await execFileAsync(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration:stream=codec_type",
        "-of",
        "json",
        filePath,
      ],
      { timeout: 20_000, maxBuffer: 2 * 1024 * 1024 },
    );

    const parsed = JSON.parse(stdout) as FfprobeJson;
    const streams = Array.isArray(parsed.streams) ? parsed.streams : [];
    const hasVideo = streams.some((s) => s.codec_type === "video");
    if (!hasVideo) {
      return { ok: false, error: "El archivo no contiene una pista de video válida." };
    }

    const hasAudio = streams.some((s) => s.codec_type === "audio");
    const rawDuration = Number(parsed.format?.duration);
    const durationSec = Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : 0;

    return { ok: true, durationSec, hasAudio };
  } catch {
    return { ok: false, error: "No se pudo inspeccionar el video. Verifica que el archivo no esté dañado." };
  }
}

async function safeUnlink(filePath: string): Promise<void> {
  try {
    await unlink(filePath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
      // Ignorar otros errores de limpieza para no enmascarar el resultado principal.
    }
  }
}

export async function processUploadedVideoFromTempFile(
  tempFilePath: string,
): Promise<
  | { ok: true; fileName: string; durationSec: number; sizeBytes: number; streamUrl: string }
  | { ok: false; error: string }
> {
  let destPath: string | null = null;
  try {
    let info;
    try {
      info = await stat(tempFilePath);
    } catch {
      return { ok: false, error: "No se pudo leer el archivo temporal del video." };
    }

    if (info.size <= 0) {
      return { ok: false, error: "El archivo de video está vacío." };
    }
    if (info.size > MAX_VIDEO_BYTES) {
      return { ok: false, error: "El video excede el límite máximo de 300 MB." };
    }

    const headerBuf = Buffer.alloc(32);
    const handle = await open(tempFilePath, "r");
    let bytesRead = 0;
    try {
      const readRes = await handle.read(headerBuf, 0, 32, 0);
      bytesRead = readRes.bytesRead;
    } finally {
      await handle.close();
    }

    const detected = detectVideoByMagicBytes(headerBuf.subarray(0, bytesRead));
    if (!detected) {
      return {
        ok: false,
        error: "Formato no permitido. Solo se aceptan videos reales MP4/MOV/M4V o WebM/MKV.",
      };
    }

    const probe = await probeVideoFile(tempFilePath);
    if (!probe.ok) {
      return probe;
    }

    const dir = getLocalVideosDir();
    await mkdir(dir, { recursive: true });
    const fileName = `rvv-${randomUUID()}.mp4`;
    destPath = join(dir, fileName);

    try {
      await execFileAsync(
        "ffmpeg",
        [
          "-y",
          "-i",
          tempFilePath,
          "-map",
          "0:v:0",
          "-map",
          "0:a?",
          "-c:v",
          "libx264",
          "-preset",
          "veryfast",
          "-crf",
          "23",
          "-pix_fmt",
          "yuv420p",
          "-vf",
          "scale=-2:'min(720,ih)'",
          "-c:a",
          "aac",
          "-b:a",
          "128k",
          "-movflags",
          "+faststart",
          destPath,
        ],
        { timeout: 600_000, maxBuffer: 10 * 1024 * 1024 },
      );

      const outStat = await stat(destPath);
      if (outStat.size <= 0) {
        await safeUnlink(destPath);
        return { ok: false, error: "La conversión de video generó un archivo vacío." };
      }

      let rawDuration = probe.durationSec;
      if (rawDuration <= 0) {
        const outProbe = await probeVideoFile(destPath);
        if (outProbe.ok) rawDuration = outProbe.durationSec;
      }

      return {
        ok: true,
        fileName,
        durationSec: Math.round(rawDuration),
        sizeBytes: outStat.size,
        streamUrl: `/api/media/video/${fileName}`,
      };
    } catch {
      if (destPath) {
        await safeUnlink(destPath);
      }
      return { ok: false, error: "No se pudo procesar ni convertir el video a MP4." };
    }
  } finally {
    await safeUnlink(tempFilePath);
  }
}

export async function deleteVideoFile(fileName: string): Promise<void> {
  if (!isValidVideoFileName(fileName)) return;
  const filePath = join(getLocalVideosDir(), fileName);
  try {
    await unlink(filePath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") return;
    throw err;
  }
}

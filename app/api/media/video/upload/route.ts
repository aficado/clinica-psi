import { randomUUID } from "node:crypto";
import { open, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { logAudit } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { MAX_VIDEO_BYTES, processUploadedVideoFromTempFile } from "@/lib/media";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function unlinkIfExists(filePath: string): Promise<void> {
  try {
    await unlink(filePath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
      // Ignorar fallo de limpieza.
    }
  }
}

async function streamToTempFile(
  stream: ReadableStream<Uint8Array>,
  tempPath: string,
  maxBytes: number,
): Promise<{ ok: true; size: number } | { ok: false; tooLarge: boolean; error: string }> {
  const reader = stream.getReader();
  const handle = await open(tempPath, "w");
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return {
          ok: false,
          tooLarge: true,
          error: "El video excede el límite máximo de 300 MB.",
        };
      }

      let offset = 0;
      while (offset < value.byteLength) {
        const { bytesWritten } = await handle.write(value, offset, value.byteLength - offset);
        offset += bytesWritten;
      }
    }

    return { ok: true, size: totalBytes };
  } catch {
    return {
      ok: false,
      tooLarge: false,
      error: "Error al recibir el archivo de video.",
    };
  } finally {
    await handle.close();
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });
  }

  const rl = checkRateLimit(`video-upload:${user.email}`, 10, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { ok: false, error: "Demasiadas subidas de video seguidas. Intenta en unos segundos." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  const rawContentLength = request.headers.get("content-length");
  if (rawContentLength) {
    const contentLength = Number(rawContentLength);
    if (Number.isFinite(contentLength) && contentLength > MAX_VIDEO_BYTES + 1024 * 1024) {
      return NextResponse.json(
        { ok: false, error: "El video excede el límite máximo de 300 MB." },
        { status: 413 },
      );
    }
  }

  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
  const tempPath = join(tmpdir(), `rvv-upload-${randomUUID()}.tmp`);
  let written: { ok: true; size: number } | { ok: false; tooLarge: boolean; error: string };

  if (contentType.startsWith("video/")) {
    if (!request.body) {
      return NextResponse.json(
        { ok: false, error: "El cuerpo de la petición está vacío." },
        { status: 400 },
      );
    }
    written = await streamToTempFile(request.body, tempPath, MAX_VIDEO_BYTES);
  } else {
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "Falta el archivo de video en el campo `file`." },
        { status: 400 },
      );
    }
    if (file.size > MAX_VIDEO_BYTES) {
      return NextResponse.json(
        { ok: false, error: "El video excede el límite máximo de 300 MB." },
        { status: 413 },
      );
    }
    written = await streamToTempFile(file.stream(), tempPath, MAX_VIDEO_BYTES);
  }

  if (!written.ok) {
    await unlinkIfExists(tempPath);
    return NextResponse.json(
      { ok: false, error: written.error },
      { status: written.tooLarge ? 413 : 400 },
    );
  }

  if (written.size <= 0) {
    await unlinkIfExists(tempPath);
    return NextResponse.json(
      { ok: false, error: "El archivo de video está vacío." },
      { status: 400 },
    );
  }

  const res = await processUploadedVideoFromTempFile(tempPath);
  if (!res.ok) {
    return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
  }

  logAudit(
    { email: user.email, role: user.role },
    "video_subido",
    "media",
    res.fileName,
    `${res.durationSec}s · ${res.sizeBytes} bytes`,
  );

  return NextResponse.json(res, { status: 200 });
}

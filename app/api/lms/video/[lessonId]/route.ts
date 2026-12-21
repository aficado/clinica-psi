import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { getCurrentUser } from "@/lib/auth";
import { canUserStreamLessonVideo } from "@/lib/lms";
import {
  getMediaAccelRedirectPath,
  getVideoFilePath,
  isValidVideoFileName,
  parseByteRange,
} from "@/lib/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const POSITIVE_INT_RE = /^\d+$/;

function jsonError(status: 401 | 403 | 404, error: string, isHead: boolean): Response {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (isHead) {
    return new Response(null, { status, headers });
  }
  return new Response(JSON.stringify({ ok: false, error }), { status, headers });
}

function errorMessageForStatus(status: 401 | 403 | 404): string {
  if (status === 401) return "Inicia sesión para reproducir esta lección.";
  if (status === 403) return "No tienes acceso activo a este curso.";
  return "Video no disponible.";
}

async function serveLessonVideo(
  request: Request,
  context: { params: Promise<{ lessonId: string }> },
  isHead: boolean,
): Promise<Response> {
  const { lessonId } = await context.params;
  if (!POSITIVE_INT_RE.test(lessonId)) {
    return jsonError(404, "Lección no encontrada.", isHead);
  }

  const id = Number(lessonId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return jsonError(404, "Lección no encontrada.", isHead);
  }

  const user = await getCurrentUser();
  const access = canUserStreamLessonVideo(id, user);
  if (!access.allowed) {
    return jsonError(access.status, errorMessageForStatus(access.status), isHead);
  }

  const { videoFile } = access;
  if (!isValidVideoFileName(videoFile)) {
    return jsonError(404, "Video no disponible.", isHead);
  }

  const accelPath = getMediaAccelRedirectPath(videoFile);
  if (accelPath) {
    return new Response(null, {
      status: 200,
      headers: {
        "X-Accel-Redirect": accelPath,
        "Content-Type": "video/mp4",
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const filePath = getVideoFilePath(videoFile);
  if (!filePath) {
    return jsonError(404, "Video no disponible.", isHead);
  }

  const fileStat = await stat(filePath).catch(() => null);
  if (!fileStat || !fileStat.isFile()) {
    return jsonError(404, "Video no disponible.", isHead);
  }

  const range = parseByteRange(request.headers.get("range"), fileStat.size);
  if (range === "unsatisfiable") {
    return new Response(null, {
      status: 416,
      headers: {
        "Content-Range": `bytes */${fileStat.size}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const contentLength = fileStat.size === 0 ? 0 : range.end - range.start + 1;
  const headers: Record<string, string> = {
    "Content-Type": "video/mp4",
    "Content-Disposition": "inline",
    "Accept-Ranges": "bytes",
    "Content-Length": String(contentLength),
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };

  if (range.partial) {
    headers["Content-Range"] = `bytes ${range.start}-${range.end}/${fileStat.size}`;
  }

  const status = range.partial ? 206 : 200;
  if (isHead || contentLength === 0) {
    return new Response(null, { status, headers });
  }

  const nodeStream = createReadStream(filePath, { start: range.start, end: range.end });
  const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;
  return new Response(webStream, { status, headers });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ lessonId: string }> },
) {
  return serveLessonVideo(request, context, false);
}

export async function HEAD(
  request: Request,
  context: { params: Promise<{ lessonId: string }> },
) {
  return serveLessonVideo(request, context, true);
}

import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { getCurrentUser } from "@/lib/auth";
import { canUserAccessExamFile } from "@/lib/lms";
import { getLmsFilePath } from "@/lib/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const POSITIVE_INT_RE = /^\d+$/;
const ALLOWED_INLINE_IMAGE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/avif",
]);

function jsonError(status: 400 | 401 | 403 | 404, error: string, isHead: boolean): Response {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (isHead) return new Response(null, { status, headers });
  return new Response(JSON.stringify({ ok: false, error }), { status, headers });
}

function buildContentDisposition(disposition: "inline" | "attachment", rawName: string): string {
  const cleanedUtf8 = rawName
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/["\\/\r\n;]+/g, "_")
    .trim()
    .slice(0, 180) || "archivo";

  const asciiFallback = cleanedUtf8
    .replace(/[^\x20-\x7E]/g, "_")
    .replace(/["\\;]+/g, "_")
    .trim() || "archivo";

  const encodedUtf8 = encodeURIComponent(cleanedUtf8).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );

  return `${disposition}; filename="${asciiFallback}"; filename*=UTF-8''${encodedUtf8}`;
}

async function serveExamFile(
  request: Request,
  context: { params: Promise<{ examId: string }> },
  isHead: boolean,
): Promise<Response> {
  const { examId } = await context.params;
  if (!POSITIVE_INT_RE.test(examId)) {
    return jsonError(400, "Identificador de examen inválido.", isHead);
  }
  const id = Number(examId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return jsonError(400, "Identificador de examen inválido.", isHead);
  }

  const user = await getCurrentUser();
  const access = canUserAccessExamFile(id, user);
  if (!access.allowed) {
    const msg =
      access.status === 401
        ? "Inicia sesión para acceder a este archivo."
        : access.status === 403
          ? "No tienes acceso activo a este curso."
          : "Archivo de examen no disponible.";
    return jsonError(access.status, msg, isHead);
  }

  const filePath = getLmsFilePath(access.fileName);
  if (!filePath) {
    return jsonError(404, "Archivo de examen no disponible.", isHead);
  }

  const fileStat = await stat(filePath).catch(() => null);
  if (!fileStat || !fileStat.isFile()) {
    return jsonError(404, "Archivo de examen no disponible.", isHead);
  }

  const mimeType = access.mimeType || "application/octet-stream";
  const url = new URL(request.url);
  const wantsInline = url.searchParams.get("inline") === "1";
  const wantsDownload = url.searchParams.get("download") === "1";
  const canInline = ALLOWED_INLINE_IMAGE_MIMES.has(mimeType);
  const disposition: "inline" | "attachment" =
    wantsInline && !wantsDownload && canInline ? "inline" : "attachment";

  const headers: Record<string, string> = {
    "Content-Type": mimeType,
    "Content-Disposition": buildContentDisposition(disposition, access.originalName),
    "Content-Length": String(fileStat.size),
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
  };

  if (isHead || fileStat.size === 0) {
    return new Response(null, { status: 200, headers });
  }

  const nodeStream = createReadStream(filePath);
  const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;
  return new Response(webStream, { status: 200, headers });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ examId: string }> },
) {
  return serveExamFile(request, context, false);
}

export async function HEAD(
  request: Request,
  context: { params: Promise<{ examId: string }> },
) {
  return serveExamFile(request, context, true);
}

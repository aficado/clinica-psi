import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname } from "node:path";
import { Readable } from "node:stream";
import { getCurrentUser } from "@/lib/auth";
import { canUserAccessLessonResource, getLessonResourceById } from "@/lib/lms";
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

function buildDownloadName(title: string, storedFileName: string): string {
  const ext = extname(storedFileName);
  const trimmedTitle = title.trim();
  if (!trimmedTitle) return storedFileName;
  if (ext && !trimmedTitle.toLowerCase().endsWith(ext.toLowerCase())) {
    return `${trimmedTitle}${ext}`;
  }
  return trimmedTitle;
}

async function serveResourceFile(
  request: Request,
  context: { params: Promise<{ resourceId: string }> },
  isHead: boolean,
): Promise<Response> {
  const { resourceId } = await context.params;
  if (!POSITIVE_INT_RE.test(resourceId)) {
    return jsonError(400, "Identificador de recurso inválido.", isHead);
  }
  const id = Number(resourceId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return jsonError(400, "Identificador de recurso inválido.", isHead);
  }

  const meta = getLessonResourceById(id);
  if (!meta || meta.kind === "enlace" || !meta.fileName) {
    return jsonError(404, "Recurso no disponible.", isHead);
  }

  const user = await getCurrentUser();
  const access = canUserAccessLessonResource(id, user);
  if (!access.allowed) {
    const msg =
      access.status === 401
        ? "Inicia sesión para acceder a este recurso."
        : access.status === 403
          ? "No tienes acceso activo a este curso."
          : "Recurso no disponible.";
    return jsonError(access.status, msg, isHead);
  }

  const { resource } = access;
  if (resource.kind === "enlace" || !resource.fileName) {
    return jsonError(404, "Recurso no disponible.", isHead);
  }

  const filePath = getLmsFilePath(resource.fileName);
  if (!filePath) {
    return jsonError(404, "Recurso no disponible.", isHead);
  }

  const fileStat = await stat(filePath).catch(() => null);
  if (!fileStat || !fileStat.isFile()) {
    return jsonError(404, "Recurso no disponible.", isHead);
  }

  const mimeType = resource.mimeType || "application/octet-stream";
  const url = new URL(request.url);
  const wantsInline = url.searchParams.get("inline") === "1";
  const wantsDownload = url.searchParams.get("download") === "1";
  const canInline =
    resource.kind === "imagen" && ALLOWED_INLINE_IMAGE_MIMES.has(mimeType);
  const disposition: "inline" | "attachment" =
    wantsInline && !wantsDownload && canInline ? "inline" : "attachment";

  const downloadName = buildDownloadName(resource.title, resource.fileName);
  const headers: Record<string, string> = {
    "Content-Type": mimeType,
    "Content-Disposition": buildContentDisposition(disposition, downloadName),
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
  context: { params: Promise<{ resourceId: string }> },
) {
  return serveResourceFile(request, context, false);
}

export async function HEAD(
  request: Request,
  context: { params: Promise<{ resourceId: string }> },
) {
  return serveResourceFile(request, context, true);
}

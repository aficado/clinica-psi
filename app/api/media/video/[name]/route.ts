import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { getCurrentAdmin } from "@/lib/auth";
import { isVideoFilePublic } from "@/lib/content";
import {
  getMediaAccelRedirectPath,
  getVideoFilePath,
  isValidVideoFileName,
  parseByteRange,
} from "@/lib/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function serveVideo(
  request: Request,
  context: { params: Promise<{ name: string }> },
  isHead: boolean,
): Promise<Response> {
  const { name } = await context.params;
  if (!isValidVideoFileName(name)) {
    return new Response("Not Found", { status: 404 });
  }

  if (!isVideoFilePublic(name)) {
    const user = await getCurrentAdmin();
    if (!user) {
      return new Response("Not Found", { status: 404 });
    }
  }

  const accelPath = getMediaAccelRedirectPath(name);
  if (accelPath) {
    return new Response(null, {
      status: 200,
      headers: {
        "X-Accel-Redirect": accelPath,
        "Content-Type": "video/mp4",
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const filePath = getVideoFilePath(name);
  if (!filePath) {
    return new Response("Not Found", { status: 404 });
  }

  const fileStat = await stat(filePath).catch(() => null);
  if (!fileStat || !fileStat.isFile()) {
    return new Response("Not Found", { status: 404 });
  }

  const range = parseByteRange(request.headers.get("range"), fileStat.size);
  if (range === "unsatisfiable") {
    return new Response(null, {
      status: 416,
      headers: {
        "Content-Range": `bytes */${fileStat.size}`,
      },
    });
  }

  const contentLength = fileStat.size === 0 ? 0 : range.end - range.start + 1;
  const headers: Record<string, string> = {
    "Content-Type": "video/mp4",
    "Accept-Ranges": "bytes",
    "Content-Length": String(contentLength),
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  };

  if (range.partial) {
    headers["Content-Range"] = `bytes ${range.start}-${range.end}/${fileStat.size}`;
  }

  const status = range.partial ? 206 : 200;
  if (isHead) {
    return new Response(null, { status, headers });
  }

  const nodeStream = createReadStream(filePath, { start: range.start, end: range.end });
  const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;
  return new Response(webStream, { status, headers });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ name: string }> },
) {
  return serveVideo(request, context, false);
}

export async function HEAD(
  request: Request,
  context: { params: Promise<{ name: string }> },
) {
  return serveVideo(request, context, true);
}

import { NextResponse } from "next/server";
import { logAudit } from "@/lib/audit";
import { getClientIp, getCurrentAdmin } from "@/lib/auth";
import {
  MAX_LMS_IMAGE_BYTES,
  MAX_LMS_PDF_BYTES,
  saveLmsFileFromBuffer,
} from "@/lib/media";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type AllowedKind = "pdf" | "imagen" | "any";

function parseAllowedKind(raw: FormDataEntryValue | null): AllowedKind | null {
  if (raw === null || raw === "") return "any";
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (trimmed === "pdf" || trimmed === "imagen" || trimmed === "any") {
    return trimmed;
  }
  return null;
}

function sanitizeOriginalName(raw: string, fallback: string): string {
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[/\\]+/g, "_")
    .trim()
    .slice(0, 200);
  return cleaned || fallback;
}

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });
  }

  const ip = await getClientIp();
  const rl = checkRateLimit(`lms-resource-upload:${admin.id}:${ip}`, 40, 10 * 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { ok: false, error: "Demasiadas subidas seguidas. Intenta en unos momentos." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  const rawContentLength = request.headers.get("content-length");
  if (rawContentLength) {
    const contentLength = Number(rawContentLength);
    if (Number.isFinite(contentLength) && contentLength > MAX_LMS_PDF_BYTES + 1024 * 1024) {
      return NextResponse.json(
        { ok: false, error: "El archivo excede el límite máximo de 25 MB." },
        { status: 413 },
      );
    }
  }

  const form = await request.formData().catch(() => null);
  if (!form) {
    return NextResponse.json(
      { ok: false, error: "No se pudo leer el formulario de subida." },
      { status: 400 },
    );
  }

  const allowedKind = parseAllowedKind(form.get("kind"));
  if (!allowedKind) {
    return NextResponse.json(
      { ok: false, error: "Tipo de archivo permitido inválido." },
      { status: 400 },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: "Falta el archivo en el campo `file`." },
      { status: 400 },
    );
  }

  if (file.size <= 0) {
    return NextResponse.json(
      { ok: false, error: "El archivo está vacío." },
      { status: 400 },
    );
  }

  if (file.size > MAX_LMS_PDF_BYTES) {
    return NextResponse.json(
      { ok: false, error: "El archivo excede el límite máximo de 25 MB." },
      { status: 413 },
    );
  }

  if (allowedKind === "imagen" && file.size > MAX_LMS_IMAGE_BYTES) {
    return NextResponse.json(
      { ok: false, error: "La imagen excede el límite máximo de 10 MB." },
      { status: 413 },
    );
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const saved = await saveLmsFileFromBuffer(buf, allowedKind);
  if (!saved.ok) {
    return NextResponse.json({ ok: false, error: saved.error }, { status: 400 });
  }

  const originalName = sanitizeOriginalName(file.name, saved.fileName);

  logAudit(
    { email: admin.email, role: admin.role },
    "lms.recurso-subir",
    "lms_file",
    saved.fileName,
    `${saved.kind} · ${saved.mimeType} · ${saved.sizeBytes} bytes`,
  );

  return NextResponse.json(
    {
      ok: true,
      fileName: saved.fileName,
      kind: saved.kind,
      mimeType: saved.mimeType,
      sizeBytes: saved.sizeBytes,
      originalName,
    },
    { status: 200 },
  );
}

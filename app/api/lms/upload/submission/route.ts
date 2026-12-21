import { NextResponse } from "next/server";
import { logAudit } from "@/lib/audit";
import { getClientIp, getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getCourseExamById } from "@/lib/lms";
import { MAX_LMS_PDF_BYTES, saveLmsFileFromBuffer } from "@/lib/media";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const POSITIVE_INT_RE = /^\d+$/;

function sanitizeOriginalName(raw: string, fallback: string): string {
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[/\\]+/g, "_")
    .trim()
    .slice(0, 200);
  return cleaned || fallback;
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Inicia sesión para subir tu entrega." },
      { status: 401 },
    );
  }

  const ip = await getClientIp();
  const rl = checkRateLimit(`lms-submission-upload:${user.id}:${ip}`, 20, 10 * 60_000);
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
      { ok: false, error: "No se pudo leer el formulario de entrega." },
      { status: 400 },
    );
  }

  const rawExamId = form.get("examId");
  const examIdStr = typeof rawExamId === "string" ? rawExamId.trim() : "";
  if (!POSITIVE_INT_RE.test(examIdStr)) {
    return NextResponse.json(
      { ok: false, error: "Identificador de examen inválido." },
      { status: 400 },
    );
  }
  const examId = Number(examIdStr);
  if (!Number.isSafeInteger(examId) || examId <= 0) {
    return NextResponse.json(
      { ok: false, error: "Identificador de examen inválido." },
      { status: 400 },
    );
  }

  const exam = getCourseExamById(examId);
  if (!exam) {
    return NextResponse.json({ ok: false, error: "Examen no encontrado." }, { status: 404 });
  }

  if (user.role !== "admin") {
    const db = getDb();
    const courseRow = db
      .prepare("SELECT status FROM courses WHERE id = ? LIMIT 1")
      .get(exam.courseId) as { status: string } | undefined;
    if (!courseRow || courseRow.status !== "publicado") {
      return NextResponse.json(
        { ok: false, error: "Este curso no está disponible." },
        { status: 403 },
      );
    }

    const enrollment = db
      .prepare(
        `SELECT status FROM enrollments
         WHERE user_id = ? AND course_id = ? AND status = 'activa'
         LIMIT 1`,
      )
      .get(user.id, exam.courseId);
    if (!enrollment) {
      return NextResponse.json(
        { ok: false, error: "No tienes acceso activo a este curso." },
        { status: 403 },
      );
    }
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

  const buf = Buffer.from(await file.arrayBuffer());
  const saved = await saveLmsFileFromBuffer(buf, "any");
  if (!saved.ok) {
    return NextResponse.json({ ok: false, error: saved.error }, { status: 400 });
  }

  const originalName = sanitizeOriginalName(file.name, saved.fileName);

  logAudit(
    { email: user.email, role: user.role },
    "lms.entrega-subir",
    "lms_file",
    saved.fileName,
    `examen=${examId} · ${saved.kind} · ${saved.sizeBytes} bytes`,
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

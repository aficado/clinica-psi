import { NextResponse } from "next/server";
import { getClientIp, getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { checkRateLimit } from "@/lib/rate-limit";
import { MAX_IMAGE_BYTES, saveUploadedImage } from "@/lib/storage";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const ip = await getClientIp();
  const rl = checkRateLimit(`upload:${user.id}:${ip}`, 30, 10 * 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Demasiadas subidas seguidas." }, { status: 429 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Falta el archivo en el campo `file`." }, { status: 400 });
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: "La imagen excede el límite de 5 MB." }, { status: 413 });
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const saved = await saveUploadedImage(buf);
  if (!saved.ok) {
    return NextResponse.json({ error: saved.error }, { status: 400 });
  }

  logAudit(
    { email: user.email, role: user.role },
    "archivo.subir",
    "upload",
    saved.fileName,
    `${saved.mime} · ${saved.size} bytes`,
  );

  return NextResponse.json({ url: saved.url, fileName: saved.fileName, mime: saved.mime });
}

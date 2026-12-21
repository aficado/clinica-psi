import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export function GET() {
  try {
    const row = getDb().prepare("SELECT 1 AS ok").get() as { ok: number };
    return NextResponse.json({ ok: row?.ok === 1, timestamp: Date.now() });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}

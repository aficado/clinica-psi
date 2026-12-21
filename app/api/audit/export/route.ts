import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { formatAuditExport, queryAuditLogs } from "@/lib/audit";
import { getSiteProfile } from "@/lib/profile";
import { ISO_DATE_RE, zonedToUtcMs } from "@/lib/tz";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const url = new URL(request.url);
  const format = url.searchParams.get("format") === "txt" ? "txt" : "md";
  const fromDate = url.searchParams.get("from") ?? "";
  const toDate = url.searchParams.get("to") ?? "";
  const profile = getSiteProfile();

  const fromMs = ISO_DATE_RE.test(fromDate)
    ? zonedToUtcMs(fromDate, 0, 0, profile.timeZone)
    : undefined;
  const toMs = ISO_DATE_RE.test(toDate)
    ? zonedToUtcMs(toDate, 23, 59, profile.timeZone) + 59_999
    : undefined;

  const entries = queryAuditLogs({ fromMs, toMs, limit: 5000 });
  const content = formatAuditExport(entries, format, profile.timeZone);
  const filename = `registro-${fromDate || "inicio"}-a-${toDate || "hoy"}.${format}`;

  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": format === "md" ? "text/markdown; charset=utf-8" : "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
}

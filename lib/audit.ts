import { getDb } from "@/lib/db";
import { formatTimestampEs } from "@/lib/tz";

export interface AuditEntry {
  id: number;
  actorEmail: string;
  actorRole: string;
  action: string;
  entity: string;
  entityId: string | null;
  detail: string;
  createdAt: number;
}

export function logAudit(
  actor: { email: string; role: string },
  action: string,
  entity: string,
  entityId: string | null = null,
  detail = "",
): void {
  try {
    getDb()
      .prepare(
        `INSERT INTO audit_logs (actor_email, actor_role, action, entity, entity_id, detail, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(actor.email, actor.role, action, entity, entityId, detail.slice(0, 500), Date.now());
  } catch {
    // La auditoría nunca debe tumbar una operación principal.
  }
}

export function queryAuditLogs(params: {
  fromMs?: number;
  toMs?: number;
  limit?: number;
}): AuditEntry[] {
  const db = getDb();
  const limit = Math.min(Math.max(1, params.limit ?? 500), 5000);
  const clauses: string[] = [];
  const args: Array<number> = [];

  if (typeof params.fromMs === "number") {
    clauses.push("created_at >= ?");
    args.push(params.fromMs);
  }
  if (typeof params.toMs === "number") {
    clauses.push("created_at <= ?");
    args.push(params.toMs);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = db
    .prepare(
      `SELECT id, actor_email, actor_role, action, entity, entity_id, detail, created_at
       FROM audit_logs
       ${where}
       ORDER BY created_at DESC
       LIMIT ?`,
    )
    .all(...args, limit) as Array<{
    id: number;
    actor_email: string;
    actor_role: string;
    action: string;
    entity: string;
    entity_id: string | null;
    detail: string;
    created_at: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    actorEmail: r.actor_email,
    actorRole: r.actor_role,
    action: r.action,
    entity: r.entity,
    entityId: r.entity_id,
    detail: r.detail,
    createdAt: r.created_at,
  }));
}

export function formatAuditExport(
  entries: AuditEntry[],
  format: "md" | "txt",
  timeZone: string,
): string {
  if (format === "md") {
    const header = [
      "# Registro de actividad",
      "",
      `Zona horaria: ${timeZone} · Entradas: ${entries.length}`,
      "",
      "| Fecha | Actor | Acción | Entidad | ID | Detalle |",
      "|---|---|---|---|---|---|",
    ];
    const rows = entries.map((e) => {
      const safe = (s: string) => s.replaceAll("|", "\\|").replaceAll("\n", " ");
      return `| ${formatTimestampEs(e.createdAt, timeZone)} | ${safe(e.actorEmail)} (${e.actorRole}) | ${safe(e.action)} | ${safe(e.entity)} | ${safe(e.entityId ?? "-")} | ${safe(e.detail)} |`;
    });
    return [...header, ...rows, ""].join("\n");
  }

  const lines = entries.map(
    (e) =>
      `[${formatTimestampEs(e.createdAt, timeZone)}] ${e.actorEmail} (${e.actorRole}) | ${e.action} | ${e.entity}${e.entityId ? `#${e.entityId}` : ""}${e.detail ? ` — ${e.detail}` : ""}`,
  );
  return lines.join("\n") + "\n";
}

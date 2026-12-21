import { getDb } from "@/lib/db";
import { slugify } from "@/lib/utils";

export type Modality = "presencial" | "enlinea";

export interface ServiceFaq {
  q: string;
  a: string;
}

export interface ServiceItem {
  id: number;
  slug: string;
  name: string;
  category: string;
  durationMin: number;
  bufferMin: number;
  priceMxn: number | null;
  modalities: Modality[];
  summary: string;
  description: string;
  benefits: string[];
  faq: ServiceFaq[];
  imageUrl: string;
  position: number;
  visible: boolean;
  deletedAt: number | null;
}

interface ServiceRow {
  id: number;
  slug: string;
  name: string;
  category: string;
  duration_min: number;
  buffer_min: number;
  price_mxn: number | null;
  modalities_json: string;
  summary: string;
  description: string;
  benefits_json: string;
  faq_json: string;
  image_url: string;
  position: number;
  visible: number;
  deleted_at: number | null;
}

function parseJsonArray<T>(raw: string, fallback: T[]): T[] {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? (v as T[]) : fallback;
  } catch {
    return fallback;
  }
}

function mapRow(r: ServiceRow): ServiceItem {
  const mods = parseJsonArray<string>(r.modalities_json, ["presencial", "enlinea"]).filter(
    (m): m is Modality => m === "presencial" || m === "enlinea",
  );
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    category: r.category,
    durationMin: r.duration_min,
    bufferMin: r.buffer_min,
    priceMxn: r.price_mxn,
    modalities: mods.length > 0 ? mods : ["presencial"],
    summary: r.summary,
    description: r.description,
    benefits: parseJsonArray<string>(r.benefits_json, []),
    faq: parseJsonArray<ServiceFaq>(r.faq_json, []),
    imageUrl: r.image_url,
    position: r.position,
    visible: r.visible === 1,
    deletedAt: r.deleted_at,
  };
}

export function listVisibleServices(): ServiceItem[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM services
       WHERE deleted_at IS NULL AND visible = 1
       ORDER BY position ASC, id ASC`,
    )
    .all() as unknown as ServiceRow[];
  return rows.map(mapRow);
}

export function listAllServices(): ServiceItem[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM services
       WHERE deleted_at IS NULL
       ORDER BY position ASC, id ASC`,
    )
    .all() as unknown as ServiceRow[];
  return rows.map(mapRow);
}

export function getVisibleServiceBySlug(slug: string): ServiceItem | null {
  const row = getDb()
    .prepare(
      `SELECT * FROM services
       WHERE slug = ? AND deleted_at IS NULL AND visible = 1
       LIMIT 1`,
    )
    .get(slug) as unknown as ServiceRow | undefined;
  return row ? mapRow(row) : null;
}

export function getServiceById(id: number): ServiceItem | null {
  const row = getDb()
    .prepare(`SELECT * FROM services WHERE id = ? LIMIT 1`)
    .get(id) as unknown as ServiceRow | undefined;
  return row ? mapRow(row) : null;
}

export interface UpsertServiceInput {
  id?: number;
  name: string;
  slug?: string;
  category: string;
  durationMin: number;
  bufferMin: number;
  priceMxn: number | null;
  modalities: Modality[];
  summary: string;
  description: string;
  benefits: string[];
  faq: ServiceFaq[];
  imageUrl: string;
  visible: boolean;
}

export function upsertService(input: UpsertServiceInput): { ok: true; id: number; slug: string } | { ok: false; error: string } {
  const db = getDb();
  const name = input.name.trim();
  const slug = slugify(input.slug?.trim() || name);
  if (name.length < 3) return { ok: false, error: "El nombre del servicio debe tener al menos 3 caracteres." };
  if (!slug) return { ok: false, error: "No se pudo generar un identificador válido para el servicio." };
  if (input.modalities.length === 0) return { ok: false, error: "Selecciona al menos una modalidad." };

  const now = Date.now();
  const durationMin = Math.min(480, Math.max(15, Math.round(input.durationMin)));
  const bufferMin = Math.min(120, Math.max(0, Math.round(input.bufferMin)));
  const priceMxn = input.priceMxn && input.priceMxn > 0 ? Math.round(input.priceMxn) : null;

  if (input.id) {
    const clash = db
      .prepare("SELECT id FROM services WHERE slug = ? AND id != ? AND deleted_at IS NULL LIMIT 1")
      .get(slug, input.id) as { id: number } | undefined;
    if (clash) return { ok: false, error: "Ya existe otro servicio con esa URL." };

    // Si existe un registro borrado con el mismo slug, renombrarlo para liberar el slug
    db.prepare("UPDATE services SET slug = slug || '-del-' || id WHERE slug = ? AND id != ? AND deleted_at IS NOT NULL")
      .run(slug, input.id);

    db.prepare(
      `UPDATE services SET
        slug = ?, name = ?, category = ?, duration_min = ?, buffer_min = ?, price_mxn = ?,
        modalities_json = ?, summary = ?, description = ?, benefits_json = ?, faq_json = ?,
        image_url = ?, visible = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      slug,
      name,
      input.category.trim() || "Terapia",
      durationMin,
      bufferMin,
      priceMxn,
      JSON.stringify(input.modalities),
      input.summary.trim(),
      input.description.trim(),
      JSON.stringify(input.benefits.filter(Boolean)),
      JSON.stringify(input.faq.filter((f) => f.q.trim() && f.a.trim())),
      input.imageUrl.trim(),
      input.visible ? 1 : 0,
      now,
      input.id,
    );
    return { ok: true, id: input.id, slug };
  }

  const activeClash = db
    .prepare("SELECT id FROM services WHERE slug = ? AND deleted_at IS NULL LIMIT 1")
    .get(slug) as { id: number } | undefined;
  if (activeClash) return { ok: false, error: "Ya existe un servicio activo con ese nombre o URL." };

  db.prepare("UPDATE services SET slug = slug || '-del-' || id WHERE slug = ? AND deleted_at IS NOT NULL")
    .run(slug);

  const maxPos = (db.prepare("SELECT COALESCE(MAX(position), -1) AS m FROM services WHERE deleted_at IS NULL").get() as { m: number }).m;
  const res = db
    .prepare(
      `INSERT INTO services (
        slug, name, category, duration_min, buffer_min, price_mxn,
        modalities_json, summary, description, benefits_json, faq_json,
        image_url, position, visible, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      slug,
      name,
      input.category.trim() || "Terapia",
      durationMin,
      bufferMin,
      priceMxn,
      JSON.stringify(input.modalities),
      input.summary.trim(),
      input.description.trim(),
      JSON.stringify(input.benefits.filter(Boolean)),
      JSON.stringify(input.faq.filter((f) => f.q.trim() && f.a.trim())),
      input.imageUrl.trim(),
      maxPos + 1,
      input.visible ? 1 : 0,
      now,
      now,
    );

  return { ok: true, id: Number(res.lastInsertRowid), slug };
}

export function reorderService(id: number, direction: "up" | "down"): void {
  const all = listAllServices();
  const idx = all.findIndex((s) => s.id === id);
  if (idx === -1) return;
  const swapIdx = direction === "up" ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= all.length) return;

  const a = all[idx];
  const b = all[swapIdx];
  const db = getDb();
  const now = Date.now();
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("UPDATE services SET position = ?, updated_at = ? WHERE id = ?").run(swapIdx, now, a.id);
    db.prepare("UPDATE services SET position = ?, updated_at = ? WHERE id = ?").run(idx, now, b.id);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function toggleServiceVisible(id: number, visible: boolean): void {
  getDb()
    .prepare("UPDATE services SET visible = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL")
    .run(visible ? 1 : 0, Date.now(), id);
}

export function softDeleteService(id: number): void {
  getDb()
    .prepare("UPDATE services SET deleted_at = ?, updated_at = ? WHERE id = ?")
    .run(Date.now(), Date.now(), id);
}

export function restoreService(id: number): { ok: boolean; error?: string } {
  const db = getDb();
  const row = db.prepare("SELECT slug FROM services WHERE id = ?").get(id) as { slug: string } | undefined;
  if (!row) return { ok: false, error: "Servicio no encontrado." };
  const clash = db
    .prepare("SELECT 1 FROM services WHERE slug = ? AND id != ? AND deleted_at IS NULL LIMIT 1")
    .get(row.slug, id);
  if (clash) return { ok: false, error: "Ya existe otro servicio activo con la misma URL." };

  db.prepare("UPDATE services SET deleted_at = NULL, updated_at = ? WHERE id = ?").run(Date.now(), id);
  return { ok: true };
}

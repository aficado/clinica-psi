import { getDb } from "@/lib/db";
import { slugify } from "@/lib/utils";

/**
 * Dominio de contenido gratuito (Actividades en video + Biblioteca preventiva).
 * Módulo puro Node (cero imports `next/*`) para ejecutar directo en seed y tests.
 */

export type ContentSection = "actividad" | "preventivo";
export type ContentKind = "video" | "articulo";
export type ContentStatus = "borrador" | "publicado";

export interface ContentCategory {
  id: number;
  section: ContentSection;
  slug: string;
  name: string;
  description: string;
  position: number;
  visible: boolean;
  itemCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface ContentItem {
  id: number;
  section: ContentSection;
  kind: ContentKind;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  slug: string;
  title: string;
  summary: string;
  bodyMarkdown: string;
  videoFile: string;
  videoDurationSec: number;
  videoSizeBytes: number;
  coverImageUrl: string;
  position: number;
  status: ContentStatus;
  publishedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface UpsertCategoryInput {
  id?: number;
  section: ContentSection;
  name: string;
  slug?: string;
  description?: string;
  position?: number;
  visible?: boolean;
}

export interface UpsertContentItemInput {
  id?: number;
  section: ContentSection;
  kind: ContentKind;
  categoryId: number;
  title: string;
  slug?: string;
  summary: string;
  bodyMarkdown?: string;
  videoFile?: string;
  videoDurationSec?: number;
  videoSizeBytes?: number;
  coverImageUrl?: string;
  position?: number;
  status?: ContentStatus;
}

export interface ContentStats {
  actividadesPublicadas: number;
  actividadesBorrador: number;
  preventivoPublicado: number;
  preventivoBorrador: number;
}

function mapCategory(row: Record<string, unknown>): ContentCategory {
  return {
    id: Number(row.id),
    section: row.section === "actividad" ? "actividad" : "preventivo",
    slug: String(row.slug),
    name: String(row.name),
    description: String(row.description ?? ""),
    position: Number(row.position ?? 0),
    visible: Number(row.visible ?? 1) === 1,
    itemCount: Number(row.item_count ?? 0),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

function mapItem(row: Record<string, unknown>): ContentItem {
  return {
    id: Number(row.id),
    section: row.section === "actividad" ? "actividad" : "preventivo",
    kind: row.kind === "articulo" ? "articulo" : "video",
    categoryId: Number(row.category_id),
    categoryName: String(row.category_name ?? ""),
    categorySlug: String(row.category_slug ?? ""),
    slug: String(row.slug),
    title: String(row.title),
    summary: String(row.summary ?? ""),
    bodyMarkdown: String(row.body_markdown ?? ""),
    videoFile: String(row.video_file ?? ""),
    videoDurationSec: Number(row.video_duration_sec ?? 0),
    videoSizeBytes: Number(row.video_size_bytes ?? 0),
    coverImageUrl: String(row.cover_image_url ?? ""),
    position: Number(row.position ?? 0),
    status: row.status === "publicado" ? "publicado" : "borrador",
    publishedAt: row.published_at === null || row.published_at === undefined ? null : Number(row.published_at),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

function uniqueCategorySlug(section: ContentSection, desired: string, excludeId?: number): string {
  const base = slugify(desired) || "categoria";
  const db = getDb();
  let candidate = base;
  let n = 2;
  while (true) {
    const existing = excludeId
      ? db
          .prepare("SELECT id FROM content_categories WHERE section = ? AND slug = ? AND id != ? LIMIT 1")
          .get(section, candidate, excludeId)
      : db
          .prepare("SELECT id FROM content_categories WHERE section = ? AND slug = ? LIMIT 1")
          .get(section, candidate);
    if (!existing) return candidate;
    candidate = `${base}-${n++}`;
  }
}

function uniqueItemSlug(desired: string, excludeId?: number): string {
  const base = slugify(desired) || "contenido";
  const db = getDb();
  let candidate = base;
  let n = 2;
  while (true) {
    const existing = excludeId
      ? db.prepare("SELECT id FROM content_items WHERE slug = ? AND id != ? LIMIT 1").get(candidate, excludeId)
      : db.prepare("SELECT id FROM content_items WHERE slug = ? LIMIT 1").get(candidate);
    if (!existing) return candidate;
    candidate = `${base}-${n++}`;
  }
}

export function listCategories(
  section?: ContentSection,
  opts?: { onlyVisible?: boolean; onlyWithPublishedItems?: boolean },
): ContentCategory[] {
  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (section) {
    clauses.push("c.section = ?");
    params.push(section);
  }
  if (opts?.onlyVisible) {
    clauses.push("c.visible = 1");
  }

  const countFilter = opts?.onlyWithPublishedItems ? "AND i.status = 'publicado'" : "";
  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const having = opts?.onlyWithPublishedItems ? "HAVING item_count > 0" : "";

  const rows = getDb()
    .prepare(
      `SELECT c.*, COUNT(i.id) AS item_count
       FROM content_categories c
       LEFT JOIN content_items i ON i.category_id = c.id ${countFilter}
       ${where}
       GROUP BY c.id
       ${having}
       ORDER BY c.section ASC, c.position ASC, c.name ASC`,
    )
    .all(...params) as Array<Record<string, unknown>>;

  return rows.map(mapCategory);
}

export function getCategoryById(id: number): ContentCategory | null {
  const row = getDb()
    .prepare(
      `SELECT c.*, COUNT(i.id) AS item_count
       FROM content_categories c
       LEFT JOIN content_items i ON i.category_id = c.id
       WHERE c.id = ?
       GROUP BY c.id
       LIMIT 1`,
    )
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapCategory(row) : null;
}

export function upsertCategory(
  input: UpsertCategoryInput,
): { ok: true; id: number; slug: string } | { ok: false; error: string } {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) {
    return { ok: false, error: "El nombre de la categoría debe tener entre 2 y 80 caracteres." };
  }

  const db = getDb();
  const now = Date.now();
  const description = (input.description ?? "").trim().slice(0, 280);
  const visible = input.visible === false ? 0 : 1;

  if (input.id) {
    const existing = getCategoryById(input.id);
    if (!existing) return { ok: false, error: "Categoría no encontrada." };
    // No permitir cambiar section si ya tiene piezas asociadas
    if (existing.section !== input.section && existing.itemCount > 0) {
      return {
        ok: false,
        error: "No puedes cambiar de sección una categoría que ya tiene contenido asociado.",
      };
    }

    const slug = uniqueCategorySlug(input.section, input.slug?.trim() || name, existing.id);
    const position = input.position ?? existing.position;

    db.prepare(
      `UPDATE content_categories
       SET section = ?, slug = ?, name = ?, description = ?, position = ?, visible = ?, updated_at = ?
       WHERE id = ?`,
    ).run(input.section, slug, name, description, position, visible, now, existing.id);

    return { ok: true, id: existing.id, slug };
  }

  const slug = uniqueCategorySlug(input.section, input.slug?.trim() || name);
  const maxPos = (
    db
      .prepare("SELECT COALESCE(MAX(position), 0) AS m FROM content_categories WHERE section = ?")
      .get(input.section) as { m: number }
  ).m;
  const position = input.position ?? maxPos + 10;

  const res = db
    .prepare(
      `INSERT INTO content_categories (section, slug, name, description, position, visible, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(input.section, slug, name, description, position, visible, now, now);

  return { ok: true, id: Number(res.lastInsertRowid), slug };
}

export function deleteCategory(id: number): { ok: true } | { ok: false; error: string } {
  const cat = getCategoryById(id);
  if (!cat) return { ok: false, error: "Categoría no encontrada." };
  if (cat.itemCount > 0) {
    return {
      ok: false,
      error: `No se puede eliminar "${cat.name}" porque tiene ${cat.itemCount} pieza(s) asociada(s). Muévelas o elimínalas primero.`,
    };
  }
  getDb().prepare("DELETE FROM content_categories WHERE id = ?").run(id);
  return { ok: true };
}

export function listPublicContent(
  section: ContentSection,
  opts?: { categorySlug?: string; kind?: ContentKind; limit?: number },
): ContentItem[] {
  const clauses = ["ci.section = ?", "ci.status = 'publicado'", "cc.visible = 1"];
  const params: Array<string | number> = [section];

  if (opts?.categorySlug?.trim()) {
    clauses.push("cc.slug = ?");
    params.push(opts.categorySlug.trim());
  }
  if (opts?.kind) {
    clauses.push("ci.kind = ?");
    params.push(opts.kind);
  }

  const limitSql = opts?.limit && opts.limit > 0 ? `LIMIT ${Math.floor(opts.limit)}` : "";

  const rows = getDb()
    .prepare(
      `SELECT ci.*, cc.name AS category_name, cc.slug AS category_slug
       FROM content_items ci
       JOIN content_categories cc ON cc.id = ci.category_id
       WHERE ${clauses.join(" AND ")}
       ORDER BY ci.position ASC, COALESCE(ci.published_at, ci.created_at) DESC
       ${limitSql}`,
    )
    .all(...params) as Array<Record<string, unknown>>;

  return rows.map(mapItem);
}

export function getPublicContentBySlug(section: ContentSection, slug: string): ContentItem | null {
  const row = getDb()
    .prepare(
      `SELECT ci.*, cc.name AS category_name, cc.slug AS category_slug
       FROM content_items ci
       JOIN content_categories cc ON cc.id = ci.category_id
       WHERE ci.section = ? AND ci.slug = ? AND ci.status = 'publicado' AND cc.visible = 1
       LIMIT 1`,
    )
    .get(section, slug) as Record<string, unknown> | undefined;
  return row ? mapItem(row) : null;
}

export function listAllContent(section?: ContentSection): ContentItem[] {
  const where = section ? "WHERE ci.section = ?" : "";
  const params = section ? [section] : [];

  const rows = getDb()
    .prepare(
      `SELECT ci.*, cc.name AS category_name, cc.slug AS category_slug
       FROM content_items ci
       JOIN content_categories cc ON cc.id = ci.category_id
       ${where}
       ORDER BY ci.section ASC, ci.position ASC, ci.updated_at DESC`,
    )
    .all(...params) as Array<Record<string, unknown>>;

  return rows.map(mapItem);
}

export function getContentById(id: number): ContentItem | null {
  const row = getDb()
    .prepare(
      `SELECT ci.*, cc.name AS category_name, cc.slug AS category_slug
       FROM content_items ci
       JOIN content_categories cc ON cc.id = ci.category_id
       WHERE ci.id = ?
       LIMIT 1`,
    )
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapItem(row) : null;
}

export function isVideoFilePublic(videoFile: string): boolean {
  if (!videoFile) return false;
  const row = getDb()
    .prepare(
      `SELECT 1
       FROM content_items ci
       JOIN content_categories cc ON cc.id = ci.category_id
       WHERE ci.video_file = ? AND ci.status = 'publicado' AND cc.visible = 1
       LIMIT 1`,
    )
    .get(videoFile);
  return Boolean(row);
}

export function isVideoFileInUse(videoFile: string, excludeId?: number): boolean {
  if (!videoFile) return false;
  const row = excludeId
    ? getDb()
        .prepare("SELECT 1 FROM content_items WHERE video_file = ? AND id != ? LIMIT 1")
        .get(videoFile, excludeId)
    : getDb().prepare("SELECT 1 FROM content_items WHERE video_file = ? LIMIT 1").get(videoFile);
  return Boolean(row);
}

export function isCoverUrlInUse(coverUrl: string, excludeId?: number): boolean {
  if (!coverUrl) return false;
  const row = excludeId
    ? getDb()
        .prepare("SELECT 1 FROM content_items WHERE cover_image_url = ? AND id != ? LIMIT 1")
        .get(coverUrl, excludeId)
    : getDb().prepare("SELECT 1 FROM content_items WHERE cover_image_url = ? LIMIT 1").get(coverUrl);
  return Boolean(row);
}

export function countContentStats(): ContentStats {
  const rows = getDb()
    .prepare(
      `SELECT section, status, COUNT(*) AS c
       FROM content_items
       GROUP BY section, status`,
    )
    .all() as Array<{ section: string; status: string; c: number }>;

  const stats: ContentStats = {
    actividadesPublicadas: 0,
    actividadesBorrador: 0,
    preventivoPublicado: 0,
    preventivoBorrador: 0,
  };

  for (const r of rows) {
    if (r.section === "actividad" && r.status === "publicado") stats.actividadesPublicadas = Number(r.c);
    if (r.section === "actividad" && r.status === "borrador") stats.actividadesBorrador = Number(r.c);
    if (r.section === "preventivo" && r.status === "publicado") stats.preventivoPublicado = Number(r.c);
    if (r.section === "preventivo" && r.status === "borrador") stats.preventivoBorrador = Number(r.c);
  }
  return stats;
}

export function upsertContentItem(
  input: UpsertContentItemInput,
):
  | { ok: true; id: number; slug: string; replacedCoverUrl: string; replacedVideoFile: string }
  | { ok: false; error: string } {
  if (input.section === "actividad" && input.kind !== "video") {
    return { ok: false, error: "Las actividades gratuitas deben ser de tipo video." };
  }

  const title = input.title.trim();
  const summary = input.summary.trim();
  if (title.length < 3 || title.length > 140) {
    return { ok: false, error: "El título debe tener entre 3 y 140 caracteres." };
  }
  if (summary.length < 10 || summary.length > 400) {
    return { ok: false, error: "El resumen debe tener entre 10 y 400 caracteres." };
  }

  const category = getCategoryById(input.categoryId);
  if (!category) {
    return { ok: false, error: "La categoría seleccionada no existe." };
  }
  if (category.section !== input.section) {
    return { ok: false, error: "La categoría seleccionada pertenece a otra sección." };
  }

  const status: ContentStatus = input.status === "publicado" ? "publicado" : "borrador";
  const bodyMarkdown = (input.bodyMarkdown ?? "").trim();
  const videoFile = (input.videoFile ?? "").trim();
  const videoDurationSec = Math.max(0, Math.round(input.videoDurationSec ?? 0));
  const videoSizeBytes = Math.max(0, Math.round(input.videoSizeBytes ?? 0));
  const coverImageUrl = (input.coverImageUrl ?? "").trim();

  if (status === "publicado" && input.kind === "video" && !videoFile) {
    return { ok: false, error: "Sube un video antes de publicar esta pieza." };
  }
  if (status === "publicado" && input.kind === "articulo" && bodyMarkdown.length < 20) {
    return { ok: false, error: "Escribe al menos 20 caracteres de contenido antes de publicar el artículo." };
  }

  const db = getDb();
  const now = Date.now();

  if (input.id) {
    const existing = getContentById(input.id);
    if (!existing) return { ok: false, error: "Pieza de contenido no encontrada." };

    const slug = uniqueItemSlug(input.slug?.trim() || title, existing.id);
    const position = input.position ?? existing.position;
    const publishedAt =
      status === "publicado" ? (existing.publishedAt ?? now) : existing.publishedAt;

    const finalVideoFile = input.kind === "video" ? videoFile : "";
    const finalVideoDur = input.kind === "video" ? videoDurationSec : 0;
    const finalVideoSize = input.kind === "video" ? videoSizeBytes : 0;

    db.prepare(
      `UPDATE content_items
       SET section = ?, kind = ?, category_id = ?, slug = ?, title = ?, summary = ?,
           body_markdown = ?, video_file = ?, video_duration_sec = ?, video_size_bytes = ?,
           cover_image_url = ?, position = ?, status = ?, published_at = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      input.section,
      input.kind,
      input.categoryId,
      slug,
      title,
      summary,
      bodyMarkdown,
      finalVideoFile,
      finalVideoDur,
      finalVideoSize,
      coverImageUrl,
      position,
      status,
      publishedAt,
      now,
      existing.id,
    );

    const replacedCoverUrl =
      existing.coverImageUrl && existing.coverImageUrl !== coverImageUrl && !isCoverUrlInUse(existing.coverImageUrl)
        ? existing.coverImageUrl
        : "";
    const replacedVideoFile =
      existing.videoFile && existing.videoFile !== finalVideoFile && !isVideoFileInUse(existing.videoFile)
        ? existing.videoFile
        : "";

    return { ok: true, id: existing.id, slug, replacedCoverUrl, replacedVideoFile };
  }

  const slug = uniqueItemSlug(input.slug?.trim() || title);
  const maxPos = (
    db
      .prepare("SELECT COALESCE(MAX(position), 0) AS m FROM content_items WHERE section = ?")
      .get(input.section) as { m: number }
  ).m;
  const position = input.position ?? maxPos + 10;
  const publishedAt = status === "publicado" ? now : null;

  const finalVideoFile = input.kind === "video" ? videoFile : "";
  const finalVideoDur = input.kind === "video" ? videoDurationSec : 0;
  const finalVideoSize = input.kind === "video" ? videoSizeBytes : 0;

  const res = db
    .prepare(
      `INSERT INTO content_items (
        section, kind, category_id, slug, title, summary,
        body_markdown, video_file, video_duration_sec, video_size_bytes,
        cover_image_url, position, status, published_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.section,
      input.kind,
      input.categoryId,
      slug,
      title,
      summary,
      bodyMarkdown,
      finalVideoFile,
      finalVideoDur,
      finalVideoSize,
      coverImageUrl,
      position,
      status,
      publishedAt,
      now,
      now,
    );

  return {
    ok: true,
    id: Number(res.lastInsertRowid),
    slug,
    replacedCoverUrl: "",
    replacedVideoFile: "",
  };
}

export function deleteContentItem(
  id: number,
): { ok: true; deletedCoverUrl: string; deletedVideoFile: string } | { ok: false; error: string } {
  const existing = getContentById(id);
  if (!existing) return { ok: false, error: "Pieza de contenido no encontrada." };

  getDb().prepare("DELETE FROM content_items WHERE id = ?").run(id);

  const deletedCoverUrl =
    existing.coverImageUrl && !isCoverUrlInUse(existing.coverImageUrl) ? existing.coverImageUrl : "";
  const deletedVideoFile =
    existing.videoFile && !isVideoFileInUse(existing.videoFile) ? existing.videoFile : "";

  return { ok: true, deletedCoverUrl, deletedVideoFile };
}

export function seedDefaultContentCategories(): number {
  const existing = listCategories();
  if (existing.length > 0) return 0;

  const defaults: UpsertCategoryInput[] = [
    {
      section: "actividad",
      name: "Respiraciones",
      description: "Ejercicios guiados para regular el sistema nervioso y bajar el estrés.",
      position: 10,
    },
    {
      section: "actividad",
      name: "Yoga y movilidad",
      description: "Secuencias suaves para estirar, soltar tensión y mejorar postura.",
      position: 20,
    },
    {
      section: "actividad",
      name: "Movimiento y deporte",
      description: "Rutinas activas de bajo impacto para fortalecer el cuerpo en casa.",
      position: 30,
    },
    {
      section: "preventivo",
      name: "Psicología",
      description: "Guías prácticas sobre estrés, sueño, límites y salud emocional.",
      position: 10,
    },
    {
      section: "preventivo",
      name: "Medicina china",
      description: "Principios preventivos de equilibrio energético, descanso y hábitos.",
      position: 20,
    },
    {
      section: "preventivo",
      name: "Masajes y cuerpo",
      description: "Autocuidado corporal, ergonomía y prevención de sobrecarga muscular.",
      position: 30,
    },
    {
      section: "preventivo",
      name: "Nutrición",
      description: "Hábitos alimenticios cotidianos orientados al bienestar sostenido.",
      position: 40,
    },
  ];

  let created = 0;
  for (const cat of defaults) {
    const r = upsertCategory(cat);
    if (r.ok) created++;
  }
  return created;
}

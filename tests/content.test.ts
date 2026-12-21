import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const tempDir = mkdtempSync(join(tmpdir(), "raiz-viva-content-test-"));
const tempDbPath = join(tempDir, "content.db");

process.env.DATABASE_PATH = tempDbPath;
process.env.SESSION_SECRET = "b".repeat(64);

const { closeDb, getDb } = await import("@/lib/db");
const { getSiteProfile, updateSiteProfile, validateDirectAccessSlug } = await import("@/lib/profile");
const {
  countContentStats,
  deleteCategory,
  deleteContentItem,
  getPublicContentBySlug,
  isVideoFilePublic,
  listAllContent,
  listCategories,
  listPublicContent,
  seedDefaultContentCategories,
  upsertCategory,
  upsertContentItem,
} = await import("@/lib/content");

describe("Bloque 1A: migración 002, acceso directo y dominio de contenido", () => {
  before(() => {
    getDb();
  });

  after(() => {
    closeDb();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("1. aplica migración 002 y valida rutas reservadas del Acceso Directo", () => {
    const profile = getSiteProfile();
    assert.equal(profile.directAccessSlug, "acceso");
    assert.ok(profile.directAccessTitle.length > 0);

    // Rutas reservadas deben ser rechazadas
    for (const bad of ["admin", "/admin/", "agendar", "servicios", "actividades", "bienestar", "api", "aula", "robots.txt", "ab"]) {
      const r = validateDirectAccessSlug(bad);
      assert.equal(r.ok, false, `Debió rechazar "${bad}"`);
    }

    // Ruta válida con acentos/espacios se normaliza
    const okSlug = validateDirectAccessSlug(" Guía Clientes ");
    assert.equal(okSlug.ok, true);
    if (okSlug.ok) assert.equal(okSlug.slug, "guia-clientes");

    // updateSiteProfile ignora rutas reservadas y aplica rutas válidas
    const unchanged = updateSiteProfile({ directAccessSlug: "admin" });
    assert.equal(unchanged.directAccessSlug, "acceso");

    const updated = updateSiteProfile({
      directAccessSlug: "acceso-clinica",
      directAccessTitle: "Menú para pacientes",
    });
    assert.equal(updated.directAccessSlug, "acceso-clinica");
    assert.equal(updated.directAccessTitle, "Menú para pacientes");
  });

  it("2. siembra categorías por defecto de forma idempotente", () => {
    const first = seedDefaultContentCategories();
    assert.equal(first, 7);

    const second = seedDefaultContentCategories();
    assert.equal(second, 0);

    const actCats = listCategories("actividad");
    const prevCats = listCategories("preventivo");
    assert.equal(actCats.length, 3);
    assert.equal(prevCats.length, 4);
  });

  it("3. valida reglas de dominio: actividad solo video, cruce de sección y requisitos para publicar", () => {
    const actCat = listCategories("actividad")[0];
    const prevCat = listCategories("preventivo")[0];

    // Actividad como artículo debe rechazarse
    const badKind = upsertContentItem({
      section: "actividad",
      kind: "articulo",
      categoryId: actCat.id,
      title: "Intento artículo en actividad",
      summary: "Resumen suficientemente largo para validación.",
      bodyMarkdown: "Contenido largo de artículo que no debería entrar en actividad.",
      status: "borrador",
    });
    assert.equal(badKind.ok, false);

    // Categoría de otra sección debe rechazarse
    const crossSection = upsertContentItem({
      section: "actividad",
      kind: "video",
      categoryId: prevCat.id,
      title: "Video en categoría equivocada",
      summary: "Resumen suficientemente largo para validación.",
      status: "borrador",
    });
    assert.equal(crossSection.ok, false);

    // Publicar video sin videoFile debe rechazarse
    const emptyVideoPub = upsertContentItem({
      section: "actividad",
      kind: "video",
      categoryId: actCat.id,
      title: "Respiración 4-7-8",
      summary: "Rutina breve de respiración consciente para bajar ansiedad.",
      videoFile: "",
      status: "publicado",
    });
    assert.equal(emptyVideoPub.ok, false);

    // Publicar artículo sin cuerpo suficiente debe rechazarse
    const shortArticlePub = upsertContentItem({
      section: "preventivo",
      kind: "articulo",
      categoryId: prevCat.id,
      title: "Higiene del sueño",
      summary: "Guía práctica para mejorar el descanso nocturno.",
      bodyMarkdown: "Muy corto",
      status: "publicado",
    });
    assert.equal(shortArticlePub.ok, false);
  });

  it("4. aísla borradores y categorías ocultas de las consultas públicas", () => {
    const actCat = listCategories("actividad")[0];
    const videoName = "rvv-11111111-1111-4111-8111-111111111111.mp4";

    // Crear en borrador
    const created = upsertContentItem({
      section: "actividad",
      kind: "video",
      categoryId: actCat.id,
      title: "Respiración diafragmática guiada",
      summary: "Práctica de cinco minutos para relajar el diafragma y calmar el pulso.",
      videoFile: videoName,
      videoDurationSec: 300,
      videoSizeBytes: 12_000_000,
      status: "borrador",
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    assert.equal(listPublicContent("actividad").length, 0);
    assert.equal(getPublicContentBySlug("actividad", created.slug), null);
    assert.equal(isVideoFilePublic(videoName), false);
    assert.equal(listAllContent("actividad").length, 1);

    // Publicar
    const published = upsertContentItem({
      id: created.id,
      section: "actividad",
      kind: "video",
      categoryId: actCat.id,
      title: "Respiración diafragmática guiada",
      summary: "Práctica de cinco minutos para relajar el diafragma y calmar el pulso.",
      videoFile: videoName,
      videoDurationSec: 300,
      videoSizeBytes: 12_000_000,
      status: "publicado",
    });
    assert.equal(published.ok, true);
    assert.equal(listPublicContent("actividad").length, 1);
    assert.ok(getPublicContentBySlug("actividad", created.slug));
    assert.equal(isVideoFilePublic(videoName), true);

    // Ocultar categoría debe ocultar también el video al público
    const hiddenCat = upsertCategory({
      id: actCat.id,
      section: "actividad",
      name: actCat.name,
      description: actCat.description,
      visible: false,
    });
    assert.equal(hiddenCat.ok, true);
    assert.equal(listPublicContent("actividad").length, 0);
    assert.equal(isVideoFilePublic(videoName), false);

    // Restaurar visibilidad de categoría
    upsertCategory({
      id: actCat.id,
      section: "actividad",
      name: actCat.name,
      description: actCat.description,
      visible: true,
    });
    assert.equal(listPublicContent("actividad").length, 1);
  });

  it("5. reporta archivos reemplazados/eliminados y protege categorías con contenido", () => {
    const prevCat = listCategories("preventivo")[0];
    const oldCover = "/api/uploads/rv-11111111-1111-4111-8111-111111111111.jpg";
    const newCover = "/api/uploads/rv-22222222-2222-4222-8222-222222222222.jpg";

    const created = upsertContentItem({
      section: "preventivo",
      kind: "articulo",
      categoryId: prevCat.id,
      title: "Señales tempranas de agotamiento laboral",
      summary: "Cómo detectar fatiga crónica antes de llegar al colapso físico y emocional.",
      bodyMarkdown: "Dormir mal de forma persistente, irritabilidad y tensión muscular son señales tempranas.",
      coverImageUrl: oldCover,
      status: "publicado",
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    // No se debe poder eliminar la categoría mientras tenga esta pieza
    const blockedDel = deleteCategory(prevCat.id);
    assert.equal(blockedDel.ok, false);

    // Reemplazar portada debe reportar el archivo anterior para borrado físico
    const updated = upsertContentItem({
      id: created.id,
      section: "preventivo",
      kind: "articulo",
      categoryId: prevCat.id,
      title: "Señales tempranas de agotamiento laboral",
      summary: "Cómo detectar fatiga crónica antes de llegar al colapso físico y emocional.",
      bodyMarkdown: "Dormir mal de forma persistente, irritabilidad y tensión muscular son señales tempranas.",
      coverImageUrl: newCover,
      status: "publicado",
    });
    assert.equal(updated.ok, true);
    if (updated.ok) {
      assert.equal(updated.replacedCoverUrl, oldCover);
    }

    const stats = countContentStats();
    assert.equal(stats.preventivoPublicado, 1);
    assert.equal(stats.actividadesPublicadas, 1);

    // Eliminar pieza devuelve la portada actual para limpieza
    const removed = deleteContentItem(created.id);
    assert.equal(removed.ok, true);
    if (removed.ok) {
      assert.equal(removed.deletedCoverUrl, newCover);
    }

    // Ahora la categoría vacía sí puede eliminarse
    const extraCat = upsertCategory({ section: "preventivo", name: "Temporal" });
    assert.equal(extraCat.ok, true);
    if (extraCat.ok) {
      assert.equal(deleteCategory(extraCat.id).ok, true);
    }
  });
});

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const tempDir = mkdtempSync(join(tmpdir(), "raiz-viva-lms-test-"));
const tempDbPath = join(tempDir, "lms.db");

process.env.DATABASE_PATH = tempDbPath;
process.env.SESSION_SECRET = "c".repeat(64);

const { DatabaseSync } = await import("node:sqlite");
const { closeDb, getDb } = await import("@/lib/db");
const {
  authenticateUser,
  createDbSession,
  findUserByEmail,
  getUserFromSessionToken,
  hashPassword,
  registerStudentUser,
} = await import("@/lib/auth-core");
const { listCategories, seedDefaultContentCategories, upsertContentItem } = await import(
  "@/lib/content"
);
const {
  canUserStreamLessonVideo,
  countLmsStats,
  deleteCourse,
  deleteLesson,
  enrollStudentByEmail,
  getCourseDetailById,
  getCourseDetailBySlugForUser,
  getPublicCourseBySlug,
  isMediaFileReferencedAnywhere,
  listAllCourses,
  listEnrollments,
  listPublicCourses,
  listStudentCourses,
  recordLastLesson,
  requestEnrollment,
  setEnrollmentStatus,
  setLessonCompleted,
  upsertCourse,
  upsertLesson,
  upsertModule,
} = await import("@/lib/lms");

describe("Bloque 2A: migración 003_lms_core, auth multi-rol y dominio LMS", () => {
  const adminEmail = "admin@raizviva.test";
  const adminPass = "AdminSeguro#123";
  let adminUserId = 0;

  before(() => {
    // Crear BD en esquema v1/v2 con un admin existente ANTES de ejecutar migración 003
    const pre = new DatabaseSync(tempDbPath);
    pre.exec("PRAGMA foreign_keys = ON;");
    pre.exec(`
      CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at INTEGER NOT NULL);
      CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        full_name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin')),
        active INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        token_hash TEXT NOT NULL UNIQUE,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL,
        revoked_at INTEGER,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE content_categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        section TEXT NOT NULL CHECK (section IN ('actividad', 'preventivo')),
        slug TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        position INTEGER NOT NULL DEFAULT 0,
        visible INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        UNIQUE(section, slug)
      );
      CREATE TABLE content_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        section TEXT NOT NULL CHECK (section IN ('actividad', 'preventivo')),
        kind TEXT NOT NULL CHECK (kind IN ('video', 'articulo')),
        category_id INTEGER NOT NULL REFERENCES content_categories(id),
        slug TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        summary TEXT NOT NULL,
        body_markdown TEXT NOT NULL DEFAULT '',
        video_file TEXT NOT NULL DEFAULT '',
        video_duration_sec INTEGER NOT NULL DEFAULT 0,
        video_size_bytes INTEGER NOT NULL DEFAULT 0,
        cover_image_url TEXT NOT NULL DEFAULT '',
        position INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'borrador',
        published_at INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `);
    const now = Date.now();
    pre.prepare("INSERT INTO schema_migrations (version, name, applied_at) VALUES (1, '001_initial_schema', ?)").run(now);
    pre.prepare("INSERT INTO schema_migrations (version, name, applied_at) VALUES (2, '002_content_and_direct_access', ?)").run(now);
    const res = pre
      .prepare(
        "INSERT INTO users (id, email, password_hash, full_name, role, active, created_at, updated_at) VALUES (7, ?, ?, 'Dra. Elena Test', 'admin', 1, ?, ?)",
      )
      .run(adminEmail, hashPassword(adminPass), now, now);
    adminUserId = Number(res.lastInsertRowid);
    // Insertar sesión vinculada al admin id=7 para validar integridad FK tras reconstruir `users`
    pre
      .prepare(
        "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ('old_hash_for_fk_check', 7, ?, ?)",
      )
      .run(now + 60_000, now);
    pre.close();

    // Ahora getDb() aplica la migración 003_lms_core
    getDb();
  });

  after(() => {
    closeDb();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("1. migración 003_lms_core preserva admin existente, ID, FKs y registerStudentUser valida entradas", () => {
    const db = getDb();
    const fkErrors = db.prepare("PRAGMA foreign_key_check;").all();
    assert.equal(fkErrors.length, 0);

    const admin = authenticateUser(adminEmail, adminPass);
    assert.ok(admin);
    assert.equal(admin.id, adminUserId);
    assert.equal(admin.role, "admin");
    assert.equal(admin.phone, "");

    // Contraseña corta rechazada
    const shortPwd = registerStudentUser({
      fullName: "Ana Pérez",
      email: "ana@ejemplo.com",
      password: "1234",
    });
    assert.equal(shortPwd.ok, false);

    // Registro válido
    const created = registerStudentUser({
      fullName: "Ana Pérez",
      email: "ANA@Ejemplo.com",
      password: "PasswordSegura#2026",
      phone: "5512345678",
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;
    assert.equal(created.user.role, "student");
    assert.equal(created.user.email, "ana@ejemplo.com");
    assert.equal(created.user.phone, "5512345678");

    // Correo duplicado rechazado
    const dup = registerStudentUser({
      fullName: "Otra Ana",
      email: "ana@ejemplo.com",
      password: "PasswordSegura#2026",
    });
    assert.equal(dup.ok, false);
    if (!dup.ok) {
      assert.equal(dup.error, "Ya existe una cuenta registrada con ese correo.");
    }

    assert.ok(findUserByEmail("ANA@ejemplo.com"));
  });

  it("2. separación estricta de roles: alumno creado NO tiene rol admin", () => {
    const student = authenticateUser("ana@ejemplo.com", "PasswordSegura#2026");
    assert.ok(student);
    assert.equal(student.role, "student");
    assert.notEqual(student.role, "admin");

    const session = createDbSession(student.id);
    const fromSession = getUserFromSessionToken(session.rawToken);
    assert.ok(fromSession);
    assert.equal(fromSession.role, "student");
    assert.notEqual(fromSession.role, "admin");
  });

  it("3. CRUD curso -> módulo -> lección; rechaza publicar curso vacío; aísla borrador", () => {
    // No permite crear directamente publicado sin módulo/lección
    const badDirectPub = upsertCourse({
      title: "Curso vacío publicado",
      description: "Descripción suficientemente larga para pasar la validación de longitud mínima.",
      status: "publicado",
    });
    assert.equal(badDirectPub.ok, false);

    // Crear en borrador
    const draft = upsertCourse({
      title: "Manejo integral del estrés",
      subtitle: "Herramientas prácticas de psicología y respiración.",
      description: "Programa paso a paso para reconocer señales de estrés crónico y regular el sistema nervioso.",
      outcomes: ["Identificar detonantes diarios", "Aplicar pausas somáticas de 5 minutos"],
      level: "principiante",
      priceMxn: 1490,
      status: "borrador",
    });
    assert.equal(draft.ok, true);
    if (!draft.ok) return;

    // Publicar sin módulos/lecciones falla
    const pubEmpty = upsertCourse({
      id: draft.id,
      title: "Manejo integral del estrés",
      description: "Programa paso a paso para reconocer señales de estrés crónico y regular el sistema nervioso.",
      status: "publicado",
    });
    assert.equal(pubEmpty.ok, false);

    // Agregar módulo
    const mod = upsertModule({
      courseId: draft.id,
      title: "Módulo 1: Fundamentos",
      description: "Bases del estrés y regulación fisiológica.",
    });
    assert.equal(mod.ok, true);
    if (!mod.ok) return;

    // Publicar con módulo pero sin lecciones falla
    const pubNoLessons = upsertCourse({
      id: draft.id,
      title: "Manejo integral del estrés",
      description: "Programa paso a paso para reconocer señales de estrés crónico y regular el sistema nervioso.",
      status: "publicado",
    });
    assert.equal(pubNoLessons.ok, false);

    // Agregar lección preview y una privada
    const lessonPreview = upsertLesson({
      courseId: draft.id,
      moduleId: mod.id,
      title: "Bienvenida y mapa del curso",
      summary: "Conoce cómo sacar el máximo provecho a cada semana.",
      bodyMarkdown: "Bienvenido a este programa práctico.",
      videoFile: "rvv-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.mp4",
      videoDurationSec: 180,
      videoSizeBytes: 5_000_000,
      isPreview: true,
    });
    assert.equal(lessonPreview.ok, true);

    const lessonPrivate = upsertLesson({
      courseId: draft.id,
      moduleId: mod.id,
      title: "Respiración fisiológica avanzada",
      summary: "Técnica guiada para desactivar alerta en menos de tres minutos.",
      bodyMarkdown: "Contenido exclusivo para alumnos inscritos.",
      videoFile: "rvv-bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.mp4",
      videoDurationSec: 420,
      videoSizeBytes: 12_000_000,
      isPreview: false,
    });
    assert.equal(lessonPrivate.ok, true);

    // Mientras sigue en borrador no aparece en listPublicCourses ni getPublicCourseBySlug
    assert.equal(listPublicCourses().length, 0);
    assert.equal(getPublicCourseBySlug(draft.slug), null);
    assert.equal(listAllCourses().length, 1);

    // Publicar ahora sí funciona
    const pubOk = upsertCourse({
      id: draft.id,
      title: "Manejo integral del estrés",
      subtitle: "Herramientas prácticas de psicología y respiración.",
      description: "Programa paso a paso para reconocer señales de estrés crónico y regular el sistema nervioso.",
      outcomes: ["Identificar detonantes diarios", "Aplicar pausas somáticas de 5 minutos"],
      level: "principiante",
      priceMxn: 1490,
      status: "publicado",
    });
    assert.equal(pubOk.ok, true);

    const pubList = listPublicCourses();
    assert.equal(pubList.length, 1);
    assert.equal(pubList[0].moduleCount, 1);
    assert.equal(pubList[0].lessonCount, 2);
    assert.equal(pubList[0].totalDurationSec, 600);
    assert.equal(pubList[0].previewLessonCount, 1);

    // getPublicCourseBySlug NO expone videoFile de lecciones privadas
    const pubDetail = getPublicCourseBySlug(draft.slug);
    assert.ok(pubDetail);
    const lessons = pubDetail.modules[0].lessons;
    assert.equal(lessons[0].isPreview, true);
    assert.equal(lessons[0].videoFile, "rvv-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.mp4");
    assert.equal(lessons[1].isPreview, false);
    assert.equal(lessons[1].videoFile, "");
    assert.equal(lessons[1].bodyMarkdown, "");
  });

  it("4. flujo cobro manual 3A: pendiente (403) -> activa (allowed) -> revocada (403)", () => {
    const course = listPublicCourses()[0];
    const student = findUserByEmail("ana@ejemplo.com");
    assert.ok(student);
    const detail = getCourseDetailById(course.id);
    assert.ok(detail);
    const privateLesson = detail.modules[0].lessons[1];

    // Alumno solicita inscripción -> pendiente
    const req1 = requestEnrollment(student.id, course.id, "Transferencia SPEI ref 9942");
    assert.equal(req1.ok, true);
    if (!req1.ok) return;
    assert.equal(req1.status, "pendiente");

    // Idempotente si solicita otra vez
    const reqDup = requestEnrollment(student.id, course.id);
    assert.equal(reqDup.ok, true);
    if (reqDup.ok) assert.equal(reqDup.status, "pendiente");

    // Pendiente -> 403 y sin acceso al aula del curso
    assert.deepEqual(canUserStreamLessonVideo(privateLesson.id, student), {
      allowed: false,
      status: 403,
    });
    assert.equal(getCourseDetailBySlugForUser(course.slug, student), null);

    // Admin activa en 1 clic -> activa
    const act = setEnrollmentStatus(req1.id, "activa", "Pago confirmado");
    assert.equal(act.ok, true);
    assert.deepEqual(canUserStreamLessonVideo(privateLesson.id, student), {
      allowed: true,
      videoFile: privateLesson.videoFile,
    });
    const aulaAccess = getCourseDetailBySlugForUser(course.slug, student);
    assert.ok(aulaAccess);
    assert.equal(aulaAccess.isAdminPreview, false);

    // Admin revoca -> 403 nuevamente
    const rev = setEnrollmentStatus(req1.id, "revocada", "Reembolso solicitado");
    assert.equal(rev.ok, true);
    assert.deepEqual(canUserStreamLessonVideo(privateLesson.id, student), {
      allowed: false,
      status: 403,
    });
    assert.equal(getCourseDetailBySlugForUser(course.slug, student), null);

    // Reactivar por correo para pruebas posteriores
    const reEnroll = enrollStudentByEmail("ana@ejemplo.com", course.id, "activa", "Reactivada");
    assert.equal(reEnroll.ok, true);
    if (reEnroll.ok) assert.equal(reEnroll.status, "activa");
    assert.deepEqual(canUserStreamLessonVideo(privateLesson.id, student), {
      allowed: true,
      videoFile: privateLesson.videoFile,
    });

    const enrollments = listEnrollments({ status: "activa", courseId: course.id });
    assert.equal(enrollments.length, 1);
    assert.equal(enrollments[0].studentEmail, "ana@ejemplo.com");
  });

  it("5. vista previa gratuita: anónimo ve preview de curso publicado, nunca privada (401) ni borrador (404)", () => {
    const pubCourse = listPublicCourses()[0];
    const pubDetail = getCourseDetailById(pubCourse.id);
    assert.ok(pubDetail);
    const previewLesson = pubDetail.modules[0].lessons[0];
    const privateLesson = pubDetail.modules[0].lessons[1];

    // Anónimo en lección preview de curso publicado -> allowed
    assert.deepEqual(canUserStreamLessonVideo(previewLesson.id, null), {
      allowed: true,
      videoFile: previewLesson.videoFile,
    });

    // Anónimo en lección privada -> 401
    assert.deepEqual(canUserStreamLessonVideo(privateLesson.id, null), {
      allowed: false,
      status: 401,
    });

    // Crear curso en borrador con lección marcada como preview
    const draft = upsertCourse({
      title: "Curso secreto en borrador",
      description: "Contenido en preparación que todavía no debe filtrarse al público general.",
      status: "borrador",
    });
    assert.equal(draft.ok, true);
    if (!draft.ok) return;
    const mod = upsertModule({ courseId: draft.id, title: "Módulo único" });
    assert.equal(mod.ok, true);
    if (!mod.ok) return;
    const draftPreview = upsertLesson({
      courseId: draft.id,
      moduleId: mod.id,
      title: "Preview en borrador",
      videoFile: "rvv-cccccccc-cccc-4ccc-8ccc-cccccccccccc.mp4",
      isPreview: true,
    });
    assert.equal(draftPreview.ok, true);
    if (!draftPreview.ok) return;

    // Anónimo y alumno reciben 404 en preview de curso borrador
    assert.deepEqual(canUserStreamLessonVideo(draftPreview.id, null), {
      allowed: false,
      status: 404,
    });
    const student = findUserByEmail("ana@ejemplo.com");
    assert.ok(student);
    assert.deepEqual(canUserStreamLessonVideo(draftPreview.id, student), {
      allowed: false,
      status: 404,
    });
  });

  it("6. admin siempre puede previsualizar curso y video incluso en borrador", () => {
    const admin = authenticateUser(adminEmail, adminPass);
    assert.ok(admin);

    const draftCourse = listAllCourses().find((c) => c.status === "borrador");
    assert.ok(draftCourse);

    const preview = getCourseDetailBySlugForUser(draftCourse.slug, admin);
    assert.ok(preview);
    assert.equal(preview.isAdminPreview, true);

    const draftLesson = preview.course.modules[0].lessons[0];
    assert.deepEqual(canUserStreamLessonVideo(draftLesson.id, admin), {
      allowed: true,
      videoFile: draftLesson.videoFile,
    });
  });

  it("7. progreso persistente: marcar y desmarcar lecciones recalcula porcentaje y lastLessonId", () => {
    const course = listPublicCourses()[0];
    const student = findUserByEmail("ana@ejemplo.com");
    assert.ok(student);
    const detail = getCourseDetailById(course.id);
    assert.ok(detail);
    const [lesson1, lesson2] = detail.modules[0].lessons;

    const p1 = setLessonCompleted(student.id, lesson1.id, true);
    assert.equal(p1.ok, true);
    if (p1.ok) {
      assert.equal(p1.completedCount, 1);
      assert.equal(p1.totalLessons, 2);
      assert.equal(p1.progressPercent, 50);
    }

    let cards = listStudentCourses(student.id);
    assert.equal(cards.length, 1);
    assert.equal(cards[0].progressPercent, 50);
    assert.equal(cards[0].completedLessons, 1);
    assert.equal(cards[0].lastLessonId, lesson1.id);
    assert.equal(cards[0].nextLessonSlug, lesson2.slug);

    // Completar segunda lección -> 100%
    const p2 = setLessonCompleted(student.id, lesson2.id, true);
    assert.equal(p2.ok, true);
    if (p2.ok) assert.equal(p2.progressPercent, 100);

    // Desmarcar primera lección -> 50%
    const u1 = setLessonCompleted(student.id, lesson1.id, false);
    assert.equal(u1.ok, true);
    if (u1.ok) {
      assert.equal(u1.completedCount, 1);
      assert.equal(u1.progressPercent, 50);
    }

    recordLastLesson(student.id, course.id, lesson2.id);
    cards = listStudentCourses(student.id);
    assert.equal(cards[0].lastLessonId, lesson2.id);
    assert.equal(cards[0].nextLessonSlug, lesson1.slug);

    const stats = countLmsStats();
    assert.equal(stats.cursosPublicados, 1);
    assert.equal(stats.cursosBorrador, 1);
    assert.equal(stats.inscripcionesActivas, 1);
    assert.equal(stats.totalAlumnos, 1);
  });

  it("8. limpieza de medios: solo reporta archivos no referenciados en content_items, courses o course_lessons", () => {
    seedDefaultContentCategories();
    const actCat = listCategories("actividad")[0];
    const sharedVideo = "rvv-dddddddd-dddd-4ddd-8ddd-dddddddddddd.mp4";
    const uniqueVideo = "rvv-eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee.mp4";
    const sharedCover = "/api/uploads/rv-shared-cover.jpg";
    const uniqueCover = "/api/uploads/rv-unique-cover.jpg";

    // Referenciar sharedVideo y sharedCover en content_items
    const contentRef = upsertContentItem({
      section: "actividad",
      kind: "video",
      categoryId: actCat.id,
      title: "Video compartido",
      summary: "Video referenciado tanto en actividades como en un curso LMS.",
      videoFile: sharedVideo,
      coverImageUrl: sharedCover,
      status: "borrador",
    });
    assert.equal(contentRef.ok, true);

    const course = upsertCourse({
      title: "Curso de limpieza de medios",
      description: "Curso temporal para validar el conteo de referencias cruzadas de archivos.",
      coverImageUrl: sharedCover,
      status: "borrador",
    });
    assert.equal(course.ok, true);
    if (!course.ok) return;

    const mod = upsertModule({ courseId: course.id, title: "Módulo media" });
    assert.equal(mod.ok, true);
    if (!mod.ok) return;

    const lShared = upsertLesson({
      courseId: course.id,
      moduleId: mod.id,
      title: "Lección con video compartido",
      videoFile: sharedVideo,
    });
    assert.equal(lShared.ok, true);
    if (!lShared.ok) return;

    const lUnique = upsertLesson({
      courseId: course.id,
      moduleId: mod.id,
      title: "Lección con video único",
      videoFile: uniqueVideo,
    });
    assert.equal(lUnique.ok, true);
    if (!lUnique.ok) return;

    assert.equal(isMediaFileReferencedAnywhere("video", sharedVideo), true);
    assert.equal(isMediaFileReferencedAnywhere("cover", sharedCover), true);

    // Reemplazar video compartido por vacío NO debe reportarlo para borrado (sigue en content_items)
    const replaceShared = upsertLesson({
      id: lShared.id,
      courseId: course.id,
      moduleId: mod.id,
      title: "Lección con video compartido",
      videoFile: "",
    });
    assert.equal(replaceShared.ok, true);
    if (replaceShared.ok) assert.equal(replaceShared.replacedVideoFile, "");

    // Reemplazar portada compartida por uniqueCover NO reporta sharedCover
    const replaceCover = upsertCourse({
      id: course.id,
      title: "Curso de limpieza de medios",
      description: "Curso temporal para validar el conteo de referencias cruzadas de archivos.",
      coverImageUrl: uniqueCover,
      status: "borrador",
    });
    assert.equal(replaceCover.ok, true);
    if (replaceCover.ok) assert.equal(replaceCover.replacedCoverUrl, "");

    // Volver a poner sharedVideo para probar deleteCourse
    upsertLesson({
      id: lShared.id,
      courseId: course.id,
      moduleId: mod.id,
      title: "Lección con video compartido",
      videoFile: sharedVideo,
    });

    // Borrar lección única sí devuelve uniqueVideo
    const delUnique = deleteLesson(lUnique.id);
    assert.equal(delUnique.ok, true);
    if (delUnique.ok) assert.equal(delUnique.deletedVideoFile, uniqueVideo);

    // Borrar curso devuelve uniqueCover (no referenciada), pero NO sharedVideo (sigue en content_items)
    const delCourse = deleteCourse(course.id);
    assert.equal(delCourse.ok, true);
    if (delCourse.ok) {
      assert.equal(delCourse.deletedCoverUrl, uniqueCover);
      assert.deepEqual(delCourse.deletedVideoFiles, []);
    }
  });
});

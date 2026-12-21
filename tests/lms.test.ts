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
  addLessonResource,
  canUserAccessAttemptFile,
  canUserAccessExamFile,
  canUserAccessLessonResource,
  canUserStreamLessonVideo,
  computeCourseProgress,
  countLmsStats,
  deleteCourse,
  deleteCourseExam,
  deleteLesson,
  deleteLessonResource,
  deleteModule,
  enrollStudentByEmail,
  getCourseDetailById,
  getCourseDetailBySlugForUser,
  getCourseExamById,
  getPublicCourseBySlug,
  isLmsFileReferencedAnywhere,
  isMediaFileReferencedAnywhere,
  listAllCourses,
  listEnrollments,
  listExamAttemptsForAdmin,
  listLessonResources,
  listPublicCourses,
  listStudentCourses,
  recordLastLesson,
  requestEnrollment,
  reviewExamAttempt,
  setCourseSegmentCount,
  setEnrollmentStatus,
  setLessonCompleted,
  setLessonCountsForProgress,
  submitExamAttempt,
  upsertCourse,
  upsertCourseExam,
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
      assert.deepEqual(delCourse.deletedLmsFiles, []);
    }
  });

  it("9. LMS v2: creación rápida con description vacía, plannedLessonsCount e initialSegmentCount = 3", () => {
    const created = upsertCourse({
      title: "Taller de mindfulness v2",
      description: "",
      plannedLessonsCount: 12,
      initialSegmentCount: 3,
      status: "borrador",
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const detail = getCourseDetailById(created.id);
    assert.ok(detail);
    assert.equal(detail.plannedLessonsCount, 12);
    assert.equal(detail.modules.length, 3);
    assert.deepEqual(
      detail.modules.map((m) => m.title),
      ["Segmento 1", "Segmento 2", "Segmento 3"],
    );

    // Publicar con lección SIN video funciona
    const l1 = upsertLesson({
      courseId: created.id,
      moduleId: detail.modules[0].id,
      title: "Guía escrita de lectura",
      summary: "Lección de lectura y recursos descargables.",
      bodyMarkdown: "Instrucciones completas.",
    });
    assert.equal(l1.ok, true);

    const pub = upsertCourse({
      id: created.id,
      title: "Taller de mindfulness v2",
      description: "",
      status: "publicado",
    });
    assert.equal(pub.ok, true);
  });

  it("10. LMS v2: setCourseSegmentCount aumenta, reduce vacío y bloquea reducción con contenido", () => {
    const course = listAllCourses().find((c) => c.title === "Taller de mindfulness v2");
    assert.ok(course);

    // Aumentar 3 -> 5
    const grow = setCourseSegmentCount(course.id, 5);
    assert.equal(grow.ok, true);
    if (grow.ok) {
      assert.equal(grow.segmentCount, 5);
      assert.equal(grow.createdCount, 2);
    }

    // Límites inválidos
    assert.equal(setCourseSegmentCount(course.id, 0).ok, false);
    assert.equal(setCourseSegmentCount(course.id, 21).ok, false);

    // Reducir vacío 5 -> 4
    const shrinkOk = setCourseSegmentCount(course.id, 4);
    assert.equal(shrinkOk.ok, true);
    if (shrinkOk.ok) assert.equal(shrinkOk.removedCount, 1);

    // Agregar examen al segmento 4 -> debe bloquear reducir a 3
    let detail = getCourseDetailById(course.id)!;
    const seg4 = detail.modules[3];
    const ex = upsertCourseExam({
      courseId: course.id,
      moduleId: seg4.id,
      title: "Evaluación segmento 4",
      externalUrl: "https://ejemplo.com/quiz",
    });
    assert.equal(ex.ok, true);
    if (!ex.ok) return;

    const blockedByExam = setCourseSegmentCount(course.id, 3);
    assert.equal(blockedByExam.ok, false);

    deleteCourseExam(ex.id);

    // Agregar lección al segmento 4 -> también bloquea reducir a 3
    const tempLesson = upsertLesson({
      courseId: course.id,
      moduleId: seg4.id,
      title: "Lección en segmento 4",
    });
    assert.equal(tempLesson.ok, true);
    if (!tempLesson.ok) return;
    assert.equal(setCourseSegmentCount(course.id, 3).ok, false);

    // Mover lección al segmento 2 (actualiza posición al final del nuevo segmento)
    detail = getCourseDetailById(course.id)!;
    const seg2 = detail.modules[1];
    const moved = upsertLesson({
      id: tempLesson.id,
      courseId: course.id,
      moduleId: seg2.id,
      title: "Lección movida a segmento 2",
    });
    assert.equal(moved.ok, true);

    // Toggle countsForProgress
    const toggledOff = setLessonCountsForProgress(tempLesson.id, false);
    assert.equal(toggledOff.ok, true);
    if (toggledOff.ok) assert.equal(toggledOff.countsForProgress, false);

    // Ahora reducir 4 -> 3 funciona porque segmento 4 quedó vacío
    const shrinkAfterMove = setCourseSegmentCount(course.id, 3);
    assert.equal(shrinkAfterMove.ok, true);
  });

  it("11. LMS v2: recursos adjuntos (pdf, imagen, enlace) y control de acceso", () => {
    const course = listAllCourses().find((c) => c.title === "Taller de mindfulness v2")!;
    const detail = getCourseDetailById(course.id)!;
    const lesson = detail.modules[0].lessons[0];
    const student = findUserByEmail("ana@ejemplo.com")!;
    const admin = authenticateUser(adminEmail, adminPass)!;

    // Rechazar URL javascript: y nombre de archivo inválido
    assert.equal(
      addLessonResource({
        lessonId: lesson.id,
        courseId: course.id,
        kind: "enlace",
        title: "Enlace malo",
        url: "javascript:alert(1)",
      }).ok,
      false,
    );
    assert.equal(
      addLessonResource({
        lessonId: lesson.id,
        courseId: course.id,
        kind: "pdf",
        title: "PDF inválido",
        fileName: "../secret.pdf",
      }).ok,
      false,
    );

    const pdfFile = "rvf-11111111-1111-4111-8111-111111111111.pdf";
    const imgFile = "rvf-22222222-2222-4222-8222-222222222222.png";

    const rPdf = addLessonResource({
      lessonId: lesson.id,
      courseId: course.id,
      kind: "pdf",
      title: "Cuaderno de ejercicios",
      fileName: pdfFile,
      mimeType: "application/pdf",
      sizeBytes: 1024,
    });
    assert.equal(rPdf.ok, true);
    if (!rPdf.ok) return;

    const rImg = addLessonResource({
      lessonId: lesson.id,
      courseId: course.id,
      kind: "imagen",
      title: "Infografía de respiración",
      fileName: imgFile,
      mimeType: "image/png",
      sizeBytes: 512,
    });
    assert.equal(rImg.ok, true);

    const rLink = addLessonResource({
      lessonId: lesson.id,
      courseId: course.id,
      kind: "enlace",
      title: "Lectura complementaria",
      url: "https://ejemplo.com/guia",
    });
    assert.equal(rLink.ok, true);

    assert.equal(listLessonResources(lesson.id).length, 3);
    assert.equal(isLmsFileReferencedAnywhere(pdfFile), true);

    // Control de acceso: lección privada
    assert.deepEqual(canUserAccessLessonResource(rPdf.id, null), {
      allowed: false,
      status: 401,
    });
    assert.deepEqual(canUserAccessLessonResource(rPdf.id, student), {
      allowed: false,
      status: 403,
    });
    assert.equal(canUserAccessLessonResource(rPdf.id, admin).allowed, true);

    // Activar inscripción del alumno -> acceso permitido
    const enroll = enrollStudentByEmail("ana@ejemplo.com", course.id, "activa");
    assert.equal(enroll.ok, true);
    assert.equal(canUserAccessLessonResource(rPdf.id, student).allowed, true);

    // Borrar recurso PDF devuelve archivo huérfano
    const delRes = deleteLessonResource(rPdf.id);
    assert.equal(delRes.ok, true);
    if (delRes.ok) assert.equal(delRes.deletedFileName, pdfFile);
    assert.equal(isLmsFileReferencedAnywhere(pdfFile), false);
  });

  it("12. LMS v2: exámenes híbridos y consolidación de progreso por segmento", () => {
    const student = findUserByEmail("ana@ejemplo.com")!;
    const admin = authenticateUser(adminEmail, adminPass)!;

    const course = upsertCourse({
      title: "Curso híbrido de progreso",
      description: "",
      initialSegmentCount: 2,
      status: "borrador",
    });
    assert.equal(course.ok, true);
    if (!course.ok) return;

    let detail = getCourseDetailById(course.id)!;
    const [seg1, seg2] = detail.modules;

    // Seg 1: 2 lecciones contables + 1 opcional
    const s1l1 = upsertLesson({ courseId: course.id, moduleId: seg1.id, title: "S1 L1" });
    const s1l2 = upsertLesson({ courseId: course.id, moduleId: seg1.id, title: "S1 L2" });
    const s1Opt = upsertLesson({
      courseId: course.id,
      moduleId: seg1.id,
      title: "S1 Opcional",
      countsForProgress: false,
    });
    // Seg 2: 2 lecciones contables (sin examen)
    const s2l1 = upsertLesson({ courseId: course.id, moduleId: seg2.id, title: "S2 L1" });
    const s2l2 = upsertLesson({ courseId: course.id, moduleId: seg2.id, title: "S2 L2" });
    assert.ok(s1l1.ok && s1l2.ok && s1Opt.ok && s2l1.ok && s2l2.ok);

    // Validar examen vacío rechazado y opción múltiple con <3 opciones rechazada
    assert.equal(
      upsertCourseExam({ courseId: course.id, moduleId: seg1.id, title: "Vacío" }).ok,
      false,
    );
    assert.equal(
      upsertCourseExam({
        courseId: course.id,
        moduleId: seg1.id,
        title: "Mal MC",
        questions: [{ kind: "opcion_multiple", prompt: "¿?", options: ["Única", "Segunda"], correctOptionIndex: 0 }],
      }).ok,
      false,
    );

    // Examen 100% opción múltiple en Seg 1
    const exMc = upsertCourseExam({
      courseId: course.id,
      moduleId: seg1.id,
      title: "Quiz segmento 1",
      passingScore: 70,
      questions: [
        {
          kind: "opcion_multiple",
          prompt: "¿Cuál es la técnica base?",
          options: ["Respirar rápido", "Respiración diafragmática", "Contener el aire"],
          correctOptionIndex: 1,
        },
        {
          kind: "opcion_multiple",
          prompt: "¿Cuánto dura una pausa útil?",
          options: ["3 minutos", "5 horas", "20 segundos"],
          correctOptionIndex: 0,
        },
      ],
    });
    assert.equal(exMc.ok, true);
    if (!exMc.ok) return;

    upsertCourse({ id: course.id, title: "Curso híbrido de progreso", status: "publicado" });
    enrollStudentByEmail("ana@ejemplo.com", course.id, "activa");

    const exam = getCourseExamById(exMc.id)!;
    const [q1, q2] = exam.questions;

    // Completar Seg 2 (sin examen) -> consolida 50% inmediato (2/4, opcional no cuenta!)
    setLessonCompleted(student.id, s2l1.id, true);
    const pAfterS2 = setLessonCompleted(student.id, s2l2.id, true);
    assert.equal(pAfterS2.ok, true);
    if (pAfterS2.ok) {
      assert.equal(pAfterS2.totalLessons, 4);
      assert.equal(pAfterS2.completedCount, 2);
      assert.equal(pAfterS2.progressPercent, 50);
    }

    // Completar Seg 1 (incluye opcional) -> sigue en 50% porque falta aprobar examen
    setLessonCompleted(student.id, s1l1.id, true);
    setLessonCompleted(student.id, s1l2.id, true);
    const pBeforeExam = setLessonCompleted(student.id, s1Opt.id, true);
    assert.equal(pBeforeExam.ok, true);
    if (pBeforeExam.ok) {
      assert.equal(pBeforeExam.progressPercent, 50);
      assert.equal(pBeforeExam.progress.totalCompletedCountableLessons, 4);
      assert.equal(pBeforeExam.progress.totalConsolidatedLessons, 2);
    }

    // Reprobar examen (0/2 = 0%) -> sigue 50%
    const failAttempt = submitExamAttempt({
      userId: student.id,
      examId: exam.id,
      answers: { [String(q1.id)]: 0, [String(q2.id)]: 1 },
    });
    assert.equal(failAttempt.ok, true);
    if (!failAttempt.ok) return;
    assert.equal(failAttempt.attempt.status, "reprobado");
    assert.equal(failAttempt.attempt.scorePercent, 0);
    assert.equal(failAttempt.progress.progressPercent, 50);

    // Aprobar examen (2/2 = 100%) -> consolida 100%!
    const passAttempt = submitExamAttempt({
      userId: student.id,
      examId: exam.id,
      answers: { [String(q1.id)]: 1, [String(q2.id)]: 0 },
    });
    assert.equal(passAttempt.ok, true);
    if (!passAttempt.ok) return;
    assert.equal(passAttempt.attempt.status, "aprobado");
    assert.equal(passAttempt.attempt.scorePercent, 100);
    assert.equal(passAttempt.progress.progressPercent, 100);

    // Verificar consistencia en listStudentCourses y listEnrollments
    const card = listStudentCourses(student.id).find((c) => c.courseId === course.id);
    assert.ok(card);
    assert.equal(card.totalLessons, 4);
    assert.equal(card.completedLessons, 4);
    assert.equal(card.progressPercent, 100);

    const enrollRow = listEnrollments({ courseId: course.id })[0];
    assert.equal(enrollRow.progressPercent, 100);

    // Verificar ocultamiento de correctOptionIndex en vista alumno y catálogo público
    const studentView = getCourseDetailBySlugForUser(course.slug, student)!;
    assert.equal(studentView.course.modules[0].exams[0].questions[0].correctOptionIndex, null);
    const pubView = getPublicCourseBySlug(course.slug)!;
    assert.equal(pubView.modules[0].exams[0].questions[0].correctOptionIndex, null);

    // Verificar computeCourseProgress directamente con segmento vacío
    detail = getCourseDetailById(course.id)!;
    const manualProg = computeCourseProgress(
      detail,
      new Set([s1l1.id, s1l2.id, s2l1.id, s2l2.id]),
      new Set([exam.id]),
    );
    assert.equal(manualProg.progressPercent, 100);

    // Verificar ocultamiento de attachmentFile en catálogo público y acceso protegido a archivo de examen
    const examAttachment = "rvf-33333333-3333-4333-8333-333333333333.pdf";
    const exWithFile = upsertCourseExam({
      courseId: course.id,
      moduleId: seg1.id,
      title: "Guía práctica en PDF",
      attachmentFile: examAttachment,
      attachmentName: "guia.pdf",
      attachmentMime: "application/pdf",
      attachmentSizeBytes: 2048,
    });
    assert.equal(exWithFile.ok, true);
    if (!exWithFile.ok) return;

    const pubViewWithFile = getPublicCourseBySlug(course.slug)!;
    assert.equal(pubViewWithFile.modules[0].exams[1].attachmentFile, "");
    assert.deepEqual(canUserAccessExamFile(exWithFile.id, null), { allowed: false, status: 401 });
    assert.equal(canUserAccessExamFile(exWithFile.id, student).allowed, true);
    assert.equal(canUserAccessExamFile(exWithFile.id, admin).allowed, true);
  });

  it("13. LMS v2: revisión manual docente en abiertas, archivos y enlace externo", () => {
    const student = findUserByEmail("ana@ejemplo.com")!;
    const admin = authenticateUser(adminEmail, adminPass)!;

    const course = upsertCourse({
      title: "Curso de revisión docente",
      description: "",
      initialSegmentCount: 2,
      status: "borrador",
    });
    assert.equal(course.ok, true);
    if (!course.ok) return;

    const detail = getCourseDetailById(course.id)!;
    const [seg1, seg2] = detail.modules;
    const l1 = upsertLesson({ courseId: course.id, moduleId: seg1.id, title: "Clase 1" });
    const l2 = upsertLesson({ courseId: course.id, moduleId: seg2.id, title: "Clase 2" });
    assert.ok(l1.ok && l2.ok);

    // Seg 1: examen mixto (MC + abierta)
    const exMixed = upsertCourseExam({
      courseId: course.id,
      moduleId: seg1.id,
      title: "Reflexión + test",
      passingScore: 100,
      questions: [
        {
          kind: "opcion_multiple",
          prompt: "2 + 2 =",
          options: ["3", "4", "5"],
          correctOptionIndex: 1,
        },
        {
          kind: "abierta",
          prompt: "Describe tu plan de práctica semanal.",
        },
      ],
    });
    assert.equal(exMixed.ok, true);
    if (!exMixed.ok) return;

    // Seg 2: examen externo (siempre pasa a pendiente_revision)
    const exExternal = upsertCourseExam({
      courseId: course.id,
      moduleId: seg2.id,
      title: "Formulario externo",
      externalUrl: "https://forms.ejemplo.com/encuesta",
    });
    assert.equal(exExternal.ok, true);
    if (!exExternal.ok) return;

    upsertCourse({ id: course.id, title: "Curso de revisión docente", status: "publicado" });
    enrollStudentByEmail("ana@ejemplo.com", course.id, "activa");
    setLessonCompleted(student.id, l1.id, true);
    setLessonCompleted(student.id, l2.id, true);

    const mixedExam = getCourseExamById(exMixed.id)!;
    const [qMc, qOpen] = mixedExam.questions;

    // Si MC falla -> reprobado inmediato aunque tenga pregunta abierta
    const badMixed = submitExamAttempt({
      userId: student.id,
      examId: mixedExam.id,
      answers: { [String(qMc.id)]: 0, [String(qOpen.id)]: "Mi plan" },
    });
    assert.equal(badMixed.ok, true);
    if (!badMixed.ok) return;
    assert.equal(badMixed.attempt.status, "reprobado");
    assert.equal(badMixed.progress.progressPercent, 0);

    // Si MC aprueba + abierta respondida -> pendiente_revision (0% consolidado)
    const subFile = "rvf-44444444-4444-4444-8444-444444444444.pdf";
    const pendingMixed = submitExamAttempt({
      userId: student.id,
      examId: mixedExam.id,
      answers: { [String(qMc.id)]: 1, [String(qOpen.id)]: "Practicaré 10 minutos cada mañana." },
      submissionFile: subFile,
      submissionName: "evidencia.pdf",
      submissionMime: "application/pdf",
      submissionSizeBytes: 3000,
    });
    assert.equal(pendingMixed.ok, true);
    if (!pendingMixed.ok) return;
    assert.equal(pendingMixed.attempt.status, "pendiente_revision");
    assert.equal(pendingMixed.attempt.scorePercent, 100);
    assert.equal(pendingMixed.progress.progressPercent, 0);
    assert.equal(pendingMixed.progress.segments[0].pendingReviewExams, 1);

    // Acceso a evidencia de entrega: dueño y admin sí, anónimo no
    assert.deepEqual(canUserAccessAttemptFile(pendingMixed.attempt.id, null), {
      allowed: false,
      status: 401,
    });
    assert.equal(canUserAccessAttemptFile(pendingMixed.attempt.id, student).allowed, true);
    assert.equal(canUserAccessAttemptFile(pendingMixed.attempt.id, admin).allowed, true);

    assert.equal(countLmsStats().entregasPendientes >= 1, true);
    assert.equal(
      listExamAttemptsForAdmin({ status: "pendiente_revision", courseId: course.id }).length,
      1,
    );

    // Envío de examen externo en Seg 2 queda pendiente_revision -> progreso sigue en 0%
    const extSub = submitExamAttempt({
      userId: student.id,
      examId: exExternal.id,
      answers: {},
      studentNote: "Ya envié el formulario externo.",
    });
    assert.equal(extSub.ok, true);
    if (!extSub.ok) return;
    assert.equal(extSub.attempt.status, "pendiente_revision");
    assert.equal(extSub.progress.progressPercent, 0);
    assert.equal(extSub.progress.segments[1].pendingReviewExams, 1);

    // Admin aprueba entrega externa de Seg 2 -> consolida 1/2 = 50%
    const reviewedExt = reviewExamAttempt({
      attemptId: extSub.attempt.id,
      status: "aprobado",
      reviewerNote: "Formulario recibido.",
    });
    assert.equal(reviewedExt.ok, true);
    if (reviewedExt.ok) {
      assert.equal(reviewedExt.attempt.status, "aprobado");
      assert.ok(reviewedExt.attempt.reviewedAt);
    }

    const midCard = listStudentCourses(student.id).find((c) => c.courseId === course.id)!;
    assert.equal(midCard.progressPercent, 50);

    // Admin aprueba entrega mixta de Seg 1 -> consolida 2/2 = 100%
    const reviewedMixed = reviewExamAttempt({
      attemptId: pendingMixed.attempt.id,
      status: "aprobado",
      reviewerNote: "Excelente constancia propuesta.",
    });
    assert.equal(reviewedMixed.ok, true);
    if (reviewedMixed.ok) {
      assert.equal(reviewedMixed.attempt.status, "aprobado");
      assert.ok(reviewedMixed.attempt.reviewedAt);
    }

    const finalCard = listStudentCourses(student.id).find((c) => c.courseId === course.id)!;
    assert.equal(finalCard.progressPercent, 100);

    // Limpieza en cascada de LMS files en deleteModule
    const delSeg1 = deleteModule(seg1.id);
    assert.equal(delSeg1.ok, true);
    if (delSeg1.ok) {
      assert.deepEqual(delSeg1.deletedLmsFiles, [subFile]);
    }
    assert.equal(isLmsFileReferencedAnywhere(subFile), false);
  });

  it("14. LMS v2: validaciones de opciones múltiples y reglas de calificación", () => {
    const student = findUserByEmail("ana@ejemplo.com")!;

    const course = upsertCourse({
      title: "Curso reglas de evaluación",
      description: "",
      initialSegmentCount: 1,
      status: "borrador",
    });
    assert.equal(course.ok, true);
    if (!course.ok) return;

    const detail = getCourseDetailById(course.id)!;
    const [seg1] = detail.modules;
    const lesson = upsertLesson({ courseId: course.id, moduleId: seg1.id, title: "Clase única" });
    assert.equal(lesson.ok, true);

    // (a) Pregunta de opción múltiple con 2 opciones -> ok:false y error menciona "3 opciones"
    const twoOptionsRes = upsertCourseExam({
      courseId: course.id,
      moduleId: seg1.id,
      title: "Examen inválido 2 opciones",
      questions: [
        {
          kind: "opcion_multiple",
          prompt: "Pregunta con solo 2 opciones",
          options: ["Opción A", "Opción B"],
          correctOptionIndex: 0,
        },
      ],
    });
    assert.equal(twoOptionsRes.ok, false);
    if (!twoOptionsRes.ok) {
      assert.match(twoOptionsRes.error, /3 opciones/);
    }

    // (b) Examen 100% opción múltiple aprueba y reprueba al instante según passingScore
    const mcOnlyRes = upsertCourseExam({
      courseId: course.id,
      moduleId: seg1.id,
      title: "Solo opción múltiple",
      passingScore: 70,
      questions: [
        {
          kind: "opcion_multiple",
          prompt: "Pregunta 1",
          options: ["Incorrecta 1", "Correcta", "Incorrecta 2"],
          correctOptionIndex: 1,
        },
        {
          kind: "opcion_multiple",
          prompt: "Pregunta 2",
          options: ["Incorrecta A", "Incorrecta B", "Correcta"],
          correctOptionIndex: 2,
        },
      ],
    });
    assert.equal(mcOnlyRes.ok, true);
    if (!mcOnlyRes.ok) return;

    // (c) Examen solo con pregunta abierta
    const openOnlyRes = upsertCourseExam({
      courseId: course.id,
      moduleId: seg1.id,
      title: "Solo abierta",
      questions: [
        {
          kind: "abierta",
          prompt: "Explica un aprendizaje clave de la sesión.",
        },
      ],
    });
    assert.equal(openOnlyRes.ok, true);
    if (!openOnlyRes.ok) return;

    // (d) Examen solo con externalUrl
    const extOnlyRes = upsertCourseExam({
      courseId: course.id,
      moduleId: seg1.id,
      title: "Solo enlace externo",
      externalUrl: "https://forms.ejemplo.com/solo-externo",
    });
    assert.equal(extOnlyRes.ok, true);
    if (!extOnlyRes.ok) return;

    upsertCourse({ id: course.id, title: "Curso reglas de evaluación", status: "publicado" });
    enrollStudentByEmail("ana@ejemplo.com", course.id, "activa");

    const mcExam = getCourseExamById(mcOnlyRes.id)!;
    const [mcQ1, mcQ2] = mcExam.questions;

    // 1/2 = 50% < 70 -> reprobado al instante
    const mcFail = submitExamAttempt({
      userId: student.id,
      examId: mcExam.id,
      answers: { [String(mcQ1.id)]: 1, [String(mcQ2.id)]: 0 },
    });
    assert.equal(mcFail.ok, true);
    if (!mcFail.ok) return;
    assert.equal(mcFail.attempt.status, "reprobado");
    assert.equal(mcFail.attempt.scorePercent, 50);
    assert.ok(mcFail.attempt.reviewedAt);

    // 2/2 = 100% >= 70 -> aprobado al instante
    const mcPass = submitExamAttempt({
      userId: student.id,
      examId: mcExam.id,
      answers: { [String(mcQ1.id)]: 1, [String(mcQ2.id)]: 2 },
    });
    assert.equal(mcPass.ok, true);
    if (!mcPass.ok) return;
    assert.equal(mcPass.attempt.status, "aprobado");
    assert.equal(mcPass.attempt.scorePercent, 100);
    assert.ok(mcPass.attempt.reviewedAt);

    // (c) Solo abierta -> pendiente_revision
    const openExam = getCourseExamById(openOnlyRes.id)!;
    const openSub = submitExamAttempt({
      userId: student.id,
      examId: openExam.id,
      answers: { [String(openExam.questions[0].id)]: "Aprendí a regular mi respiración." },
    });
    assert.equal(openSub.ok, true);
    if (!openSub.ok) return;
    assert.equal(openSub.attempt.status, "pendiente_revision");
    assert.equal(openSub.attempt.scorePercent, null);
    assert.equal(openSub.attempt.reviewedAt, null);

    // (d) Solo externalUrl -> pendiente_revision
    const extSub = submitExamAttempt({
      userId: student.id,
      examId: extOnlyRes.id,
      answers: {},
    });
    assert.equal(extSub.ok, true);
    if (!extSub.ok) return;
    assert.equal(extSub.attempt.status, "pendiente_revision");
    assert.equal(extSub.attempt.scorePercent, null);
    assert.equal(extSub.attempt.reviewedAt, null);
  });
});

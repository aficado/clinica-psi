import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";

/**
 * Capa de persistencia local (node:sqlite) con migraciones versionadas,
 * claves foráneas activas, WAL y busy_timeout.
 * Toda consulta SQL vive en `lib/` detrás de funciones de repositorio para
 * permitir migración futura a PostgreSQL sin tocar rutas ni UI.
 */

export function resolveDbPath(): string {
  const configured = process.env.DATABASE_PATH?.trim();
  if (!configured) return join(process.cwd(), "data", "raiz-viva.db");
  return isAbsolute(configured) ? configured : join(process.cwd(), configured);
}

interface Migration {
  version: number;
  name: string;
  sql: string;
  disableForeignKeys?: boolean;
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: "001_initial_schema",
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        email         TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        full_name     TEXT NOT NULL,
        role          TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin')),
        active        INTEGER NOT NULL DEFAULT 1,
        created_at    INTEGER NOT NULL,
        updated_at    INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        token_hash TEXT NOT NULL UNIQUE,
        user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL,
        revoked_at INTEGER,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS ix_sessions_user ON sessions(user_id);
      CREATE INDEX IF NOT EXISTS ix_sessions_expires ON sessions(expires_at);

      CREATE TABLE IF NOT EXISTS site_profile (
        id                  TEXT PRIMARY KEY,
        brand_name          TEXT NOT NULL,
        professional_name   TEXT NOT NULL,
        professional_role   TEXT NOT NULL,
        tagline             TEXT NOT NULL,
        hero_title          TEXT NOT NULL,
        hero_subtitle       TEXT NOT NULL,
        hero_image_url      TEXT NOT NULL DEFAULT '/images/hero.svg',
        about_bio           TEXT NOT NULL,
        about_image_url     TEXT NOT NULL DEFAULT '/images/avatar.svg',
        credentials_json    TEXT NOT NULL DEFAULT '[]',
        whatsapp_number     TEXT NOT NULL DEFAULT '',
        whatsapp_display    TEXT NOT NULL DEFAULT '',
        contact_email       TEXT NOT NULL DEFAULT '',
        address             TEXT NOT NULL DEFAULT '',
        city                TEXT NOT NULL DEFAULT '',
        hours_text          TEXT NOT NULL DEFAULT '',
        map_query           TEXT NOT NULL DEFAULT '',
        map_embed_url       TEXT NOT NULL DEFAULT '',
        instagram_url       TEXT NOT NULL DEFAULT '',
        facebook_url        TEXT NOT NULL DEFAULT '',
        booking_enabled     INTEGER NOT NULL DEFAULT 1,
        booking_window_days INTEGER NOT NULL DEFAULT 60,
        cancel_cutoff_hours INTEGER NOT NULL DEFAULT 24,
        time_zone           TEXT NOT NULL DEFAULT 'America/Mexico_City',
        notify_email        TEXT NOT NULL DEFAULT '',
        updated_at          INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS services (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        slug            TEXT NOT NULL UNIQUE,
        name            TEXT NOT NULL,
        category        TEXT NOT NULL,
        duration_min    INTEGER NOT NULL DEFAULT 50 CHECK (duration_min BETWEEN 15 AND 480),
        buffer_min      INTEGER NOT NULL DEFAULT 10 CHECK (buffer_min BETWEEN 0 AND 120),
        price_mxn       INTEGER,
        modalities_json TEXT NOT NULL DEFAULT '["presencial","enlinea"]',
        summary         TEXT NOT NULL,
        description     TEXT NOT NULL,
        benefits_json   TEXT NOT NULL DEFAULT '[]',
        faq_json        TEXT NOT NULL DEFAULT '[]',
        image_url       TEXT NOT NULL DEFAULT '',
        position        INTEGER NOT NULL DEFAULT 0,
        visible         INTEGER NOT NULL DEFAULT 1,
        deleted_at      INTEGER,
        created_at      INTEGER NOT NULL,
        updated_at      INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS ix_services_order ON services(visible, position);

      CREATE TABLE IF NOT EXISTS availability_rules (
        day_of_week INTEGER PRIMARY KEY CHECK (day_of_week BETWEEN 0 AND 6),
        open_hour   INTEGER NOT NULL CHECK (open_hour BETWEEN 0 AND 23),
        close_hour  INTEGER NOT NULL CHECK (close_hour BETWEEN 0 AND 23 AND close_hour >= open_hour),
        active      INTEGER NOT NULL DEFAULT 1,
        updated_at  INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS date_exceptions (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        date_from  TEXT NOT NULL,
        date_to    TEXT NOT NULL,
        kind       TEXT NOT NULL DEFAULT 'bloqueo' CHECK (kind IN ('vacaciones', 'festivo', 'bloqueo')),
        note       TEXT NOT NULL DEFAULT '',
        start_hour INTEGER CHECK (start_hour IS NULL OR (start_hour BETWEEN 0 AND 23)),
        end_hour   INTEGER CHECK (end_hour IS NULL OR (end_hour BETWEEN 0 AND 23)),
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS ix_exceptions_range ON date_exceptions(date_from, date_to);

      CREATE TABLE IF NOT EXISTS appointments (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        token         TEXT NOT NULL UNIQUE,
        service_id    INTEGER NOT NULL REFERENCES services(id),
        service_name  TEXT NOT NULL,
        modality      TEXT NOT NULL CHECK (modality IN ('presencial', 'enlinea')),
        date_iso      TEXT NOT NULL,
        hour          INTEGER NOT NULL CHECK (hour BETWEEN 0 AND 23),
        duration_min  INTEGER NOT NULL,
        buffer_min    INTEGER NOT NULL DEFAULT 0,
        patient_name  TEXT NOT NULL,
        patient_email TEXT NOT NULL,
        patient_phone TEXT NOT NULL DEFAULT '',
        note          TEXT NOT NULL DEFAULT '',
        consent       INTEGER NOT NULL DEFAULT 1,
        status        TEXT NOT NULL DEFAULT 'confirmada' CHECK (status IN ('confirmada', 'completada', 'cancelada')),
        cancelled_at  INTEGER,
        created_at    INTEGER NOT NULL,
        updated_at    INTEGER NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS ux_appt_slot
        ON appointments(date_iso, hour) WHERE status = 'confirmada';
      CREATE INDEX IF NOT EXISTS ix_appt_date ON appointments(date_iso, status);

      CREATE TABLE IF NOT EXISTS notifications (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        appointment_id INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
        kind           TEXT NOT NULL CHECK (kind IN ('admin_nueva_cita', 'confirmacion', 'confirmacion_reprogramada', 'recordatorio', 'cancelacion')),
        to_email       TEXT NOT NULL,
        subject        TEXT NOT NULL DEFAULT '',
        body_text      TEXT NOT NULL DEFAULT '',
        body_html      TEXT NOT NULL DEFAULT '',
        due_at         INTEGER NOT NULL,
        locked_at      INTEGER,
        sent_at        INTEGER,
        attempts       INTEGER NOT NULL DEFAULT 0,
        provider       TEXT NOT NULL DEFAULT 'pendiente',
        detail         TEXT NOT NULL DEFAULT '',
        created_at     INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS ix_notif_due ON notifications(sent_at, due_at);

      CREATE TABLE IF NOT EXISTS audit_logs (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        actor_email TEXT NOT NULL,
        actor_role  TEXT NOT NULL,
        action      TEXT NOT NULL,
        entity      TEXT NOT NULL,
        entity_id   TEXT,
        detail      TEXT NOT NULL DEFAULT '',
        created_at  INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS ix_audit_created ON audit_logs(created_at DESC);
    `,
  },
  {
    version: 2,
    name: "002_content_and_direct_access",
    sql: `
      ALTER TABLE site_profile ADD COLUMN direct_access_slug TEXT NOT NULL DEFAULT 'acceso';
      ALTER TABLE site_profile ADD COLUMN direct_access_title TEXT NOT NULL DEFAULT 'Acceso directo';
      ALTER TABLE site_profile ADD COLUMN direct_access_subtitle TEXT NOT NULL DEFAULT 'Encuentra en un solo lugar las citas, terapias, actividades gratuitas y contenido preventivo.';

      CREATE TABLE IF NOT EXISTS content_categories (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        section     TEXT NOT NULL CHECK (section IN ('actividad', 'preventivo')),
        slug        TEXT NOT NULL,
        name        TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        position    INTEGER NOT NULL DEFAULT 0,
        visible     INTEGER NOT NULL DEFAULT 1,
        created_at  INTEGER NOT NULL,
        updated_at  INTEGER NOT NULL,
        UNIQUE(section, slug)
      );
      CREATE INDEX IF NOT EXISTS ix_content_cat_section
        ON content_categories(section, visible, position);

      CREATE TABLE IF NOT EXISTS content_items (
        id                 INTEGER PRIMARY KEY AUTOINCREMENT,
        section            TEXT NOT NULL CHECK (section IN ('actividad', 'preventivo')),
        kind               TEXT NOT NULL CHECK (kind IN ('video', 'articulo')),
        category_id        INTEGER NOT NULL REFERENCES content_categories(id),
        slug               TEXT NOT NULL UNIQUE,
        title              TEXT NOT NULL,
        summary            TEXT NOT NULL,
        body_markdown      TEXT NOT NULL DEFAULT '',
        video_file         TEXT NOT NULL DEFAULT '',
        video_duration_sec INTEGER NOT NULL DEFAULT 0 CHECK (video_duration_sec >= 0),
        video_size_bytes   INTEGER NOT NULL DEFAULT 0 CHECK (video_size_bytes >= 0),
        cover_image_url    TEXT NOT NULL DEFAULT '',
        position           INTEGER NOT NULL DEFAULT 0,
        status             TEXT NOT NULL DEFAULT 'borrador' CHECK (status IN ('borrador', 'publicado')),
        published_at       INTEGER,
        created_at         INTEGER NOT NULL,
        updated_at         INTEGER NOT NULL,
        CHECK (section != 'actividad' OR kind = 'video')
      );
      CREATE INDEX IF NOT EXISTS ix_content_items_pub
        ON content_items(section, status, category_id, position);
      CREATE INDEX IF NOT EXISTS ix_content_items_video
        ON content_items(video_file) WHERE video_file != '';
    `,
  },
  {
    version: 3,
    name: "003_lms_core",
    disableForeignKeys: true,
    sql: `
      CREATE TABLE users_new (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        email         TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        full_name     TEXT NOT NULL,
        phone         TEXT NOT NULL DEFAULT '',
        role          TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('admin', 'student')),
        active        INTEGER NOT NULL DEFAULT 1,
        created_at    INTEGER NOT NULL,
        updated_at    INTEGER NOT NULL
      );
      INSERT INTO users_new (id, email, password_hash, full_name, phone, role, active, created_at, updated_at)
        SELECT id, email, password_hash, full_name, '', role, active, created_at, updated_at FROM users;
      DROP TABLE users;
      ALTER TABLE users_new RENAME TO users;

      CREATE TABLE IF NOT EXISTS courses (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        slug            TEXT NOT NULL UNIQUE,
        title           TEXT NOT NULL,
        subtitle        TEXT NOT NULL DEFAULT '',
        description     TEXT NOT NULL,
        outcomes_json   TEXT NOT NULL DEFAULT '[]',
        level           TEXT NOT NULL DEFAULT 'todos' CHECK (level IN ('principiante', 'intermedio', 'avanzado', 'todos')),
        price_mxn       INTEGER,
        cover_image_url TEXT NOT NULL DEFAULT '',
        status          TEXT NOT NULL DEFAULT 'borrador' CHECK (status IN ('borrador', 'publicado')),
        position        INTEGER NOT NULL DEFAULT 0,
        published_at    INTEGER,
        created_at      INTEGER NOT NULL,
        updated_at      INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS ix_courses_pub
        ON courses(status, position, published_at DESC);

      CREATE TABLE IF NOT EXISTS course_modules (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        course_id   INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        title       TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        position    INTEGER NOT NULL DEFAULT 0,
        created_at  INTEGER NOT NULL,
        updated_at  INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS ix_modules_course
        ON course_modules(course_id, position);

      CREATE TABLE IF NOT EXISTS course_lessons (
        id                 INTEGER PRIMARY KEY AUTOINCREMENT,
        course_id          INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        module_id          INTEGER NOT NULL REFERENCES course_modules(id) ON DELETE CASCADE,
        slug               TEXT NOT NULL,
        title              TEXT NOT NULL,
        summary            TEXT NOT NULL DEFAULT '',
        body_markdown      TEXT NOT NULL DEFAULT '',
        video_file         TEXT NOT NULL DEFAULT '',
        video_duration_sec INTEGER NOT NULL DEFAULT 0 CHECK (video_duration_sec >= 0),
        video_size_bytes   INTEGER NOT NULL DEFAULT 0 CHECK (video_size_bytes >= 0),
        is_preview         INTEGER NOT NULL DEFAULT 0,
        position           INTEGER NOT NULL DEFAULT 0,
        created_at         INTEGER NOT NULL,
        updated_at         INTEGER NOT NULL,
        UNIQUE(course_id, slug)
      );
      CREATE INDEX IF NOT EXISTS ix_lessons_module
        ON course_lessons(module_id, position);
      CREATE INDEX IF NOT EXISTS ix_lessons_video
        ON course_lessons(video_file) WHERE video_file != '';

      CREATE TABLE IF NOT EXISTS enrollments (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        course_id      INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        status         TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'activa', 'revocada')),
        payment_note   TEXT NOT NULL DEFAULT '',
        last_lesson_id INTEGER,
        requested_at   INTEGER NOT NULL,
        activated_at   INTEGER,
        revoked_at     INTEGER,
        updated_at     INTEGER NOT NULL,
        UNIQUE(user_id, course_id)
      );
      CREATE INDEX IF NOT EXISTS ix_enrollments_user
        ON enrollments(user_id, status);
      CREATE INDEX IF NOT EXISTS ix_enrollments_status
        ON enrollments(status, requested_at DESC);

      CREATE TABLE IF NOT EXISTS lesson_progress (
        user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        lesson_id    INTEGER NOT NULL REFERENCES course_lessons(id) ON DELETE CASCADE,
        course_id    INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        completed_at INTEGER NOT NULL,
        PRIMARY KEY (user_id, lesson_id)
      );
      CREATE INDEX IF NOT EXISTS ix_progress_user_course
        ON lesson_progress(user_id, course_id);
    `,
  },
  {
    version: 4,
    name: "004_lms_v2_segments_resources_exams",
    sql: `
      ALTER TABLE courses ADD COLUMN planned_lessons_count INTEGER NOT NULL DEFAULT 0 CHECK (planned_lessons_count >= 0);
      ALTER TABLE course_lessons ADD COLUMN counts_for_progress INTEGER NOT NULL DEFAULT 1 CHECK (counts_for_progress IN (0, 1));

      CREATE TABLE IF NOT EXISTS lesson_resources (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        lesson_id   INTEGER NOT NULL REFERENCES course_lessons(id) ON DELETE CASCADE,
        course_id   INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        kind        TEXT NOT NULL CHECK (kind IN ('pdf', 'imagen', 'enlace')),
        title       TEXT NOT NULL,
        file_name   TEXT NOT NULL DEFAULT '',
        mime_type   TEXT NOT NULL DEFAULT '',
        size_bytes  INTEGER NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
        url         TEXT NOT NULL DEFAULT '',
        position    INTEGER NOT NULL DEFAULT 0,
        created_at  INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS ix_lesson_resources_lesson
        ON lesson_resources(lesson_id, position);
      CREATE INDEX IF NOT EXISTS ix_lesson_resources_file
        ON lesson_resources(file_name) WHERE file_name != '';

      CREATE TABLE IF NOT EXISTS course_exams (
        id                    INTEGER PRIMARY KEY AUTOINCREMENT,
        course_id             INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        module_id             INTEGER NOT NULL REFERENCES course_modules(id) ON DELETE CASCADE,
        title                 TEXT NOT NULL,
        instructions          TEXT NOT NULL DEFAULT '',
        passing_score         INTEGER NOT NULL DEFAULT 70 CHECK (passing_score >= 0 AND passing_score <= 100),
        auto_approve_external INTEGER NOT NULL DEFAULT 0 CHECK (auto_approve_external IN (0, 1)),
        attachment_file       TEXT NOT NULL DEFAULT '',
        attachment_name       TEXT NOT NULL DEFAULT '',
        attachment_mime       TEXT NOT NULL DEFAULT '',
        attachment_size_bytes INTEGER NOT NULL DEFAULT 0 CHECK (attachment_size_bytes >= 0),
        external_url          TEXT NOT NULL DEFAULT '',
        external_label        TEXT NOT NULL DEFAULT '',
        position              INTEGER NOT NULL DEFAULT 0,
        created_at            INTEGER NOT NULL,
        updated_at            INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS ix_exams_course_module
        ON course_exams(course_id, module_id, position);

      CREATE TABLE IF NOT EXISTS exam_questions (
        id                   INTEGER PRIMARY KEY AUTOINCREMENT,
        exam_id              INTEGER NOT NULL REFERENCES course_exams(id) ON DELETE CASCADE,
        kind                 TEXT NOT NULL CHECK (kind IN ('opcion_multiple', 'abierta')),
        prompt               TEXT NOT NULL,
        options_json         TEXT NOT NULL DEFAULT '[]',
        correct_option_index INTEGER,
        position             INTEGER NOT NULL DEFAULT 0,
        created_at           INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS ix_exam_questions_exam
        ON exam_questions(exam_id, position);

      CREATE TABLE IF NOT EXISTS exam_attempts (
        id                    INTEGER PRIMARY KEY AUTOINCREMENT,
        exam_id               INTEGER NOT NULL REFERENCES course_exams(id) ON DELETE CASCADE,
        course_id             INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        user_id               INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        answers_json          TEXT NOT NULL DEFAULT '{}',
        student_note          TEXT NOT NULL DEFAULT '',
        submission_file       TEXT NOT NULL DEFAULT '',
        submission_name       TEXT NOT NULL DEFAULT '',
        submission_mime       TEXT NOT NULL DEFAULT '',
        submission_size_bytes INTEGER NOT NULL DEFAULT 0 CHECK (submission_size_bytes >= 0),
        mc_correct            INTEGER NOT NULL DEFAULT 0,
        mc_total              INTEGER NOT NULL DEFAULT 0,
        score_percent         INTEGER,
        status                TEXT NOT NULL DEFAULT 'pendiente_revision' CHECK (status IN ('aprobado', 'pendiente_revision', 'reprobado')),
        reviewer_note         TEXT NOT NULL DEFAULT '',
        submitted_at          INTEGER NOT NULL,
        reviewed_at           INTEGER
      );
      CREATE INDEX IF NOT EXISTS ix_exam_attempts_user_exam
        ON exam_attempts(user_id, exam_id, submitted_at DESC);
      CREATE INDEX IF NOT EXISTS ix_exam_attempts_status
        ON exam_attempts(status, submitted_at DESC);
    `,
  },
];

let instance: DatabaseSync | null = null;
let currentPath: string | null = null;

function applyMigrations(conn: DatabaseSync): void {
  conn.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version    INTEGER PRIMARY KEY,
      name       TEXT NOT NULL,
      applied_at INTEGER NOT NULL
    );
  `);

  const applied = new Set(
    (conn.prepare("SELECT version FROM schema_migrations").all() as Array<{ version: number }>).map(
      (r) => r.version,
    ),
  );

  for (const m of MIGRATIONS) {
    if (applied.has(m.version)) continue;
    if (m.disableForeignKeys) {
      conn.exec("PRAGMA foreign_keys = OFF;");
    }
    try {
      conn.exec("BEGIN IMMEDIATE");
      try {
        conn.exec(m.sql);
        conn
          .prepare("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)")
          .run(m.version, m.name, Date.now());
        conn.exec("COMMIT");
      } catch (err) {
        conn.exec("ROLLBACK");
        throw err;
      }
    } finally {
      if (m.disableForeignKeys) {
        conn.exec("PRAGMA foreign_keys = ON;");
        const fkErrors = conn.prepare("PRAGMA foreign_key_check;").all();
        if (fkErrors.length > 0) {
          throw new Error(
            `Error de integridad referencial tras migración ${m.name}: ${JSON.stringify(fkErrors)}`,
          );
        }
      }
    }
  }
}

export function getDb(): DatabaseSync {
  const path = resolveDbPath();
  if (instance && currentPath === path) return instance;
  if (instance) {
    instance.close();
    instance = null;
  }

  mkdirSync(dirname(path), { recursive: true });
  const conn = new DatabaseSync(path);
  conn.exec("PRAGMA journal_mode = WAL;");
  conn.exec("PRAGMA busy_timeout = 5000;");
  conn.exec("PRAGMA foreign_keys = ON;");
  applyMigrations(conn);

  instance = conn;
  currentPath = path;
  return conn;
}

export function closeDb(): void {
  if (instance) {
    instance.close();
    instance = null;
    currentPath = null;
  }
}

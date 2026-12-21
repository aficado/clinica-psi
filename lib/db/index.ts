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

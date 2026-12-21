# Arquitectura LMS Núcleo — `raiz-viva` (Fase 2)

> Basada en patrones modernos de LMS (Teachable, Kajabi, Podia, Maven): reproductor Master-Detail sin distracciones, reanudación automática (`last_lesson_id`), progreso persistente y separación estricta entre gestión administrativa y aula del alumno.

## 1. Modelo de autenticación y roles (mismo login admin, apartado separado)

| Actor | Login | Rol en `users` | Qué puede acceder | Qué tiene bloqueado |
|---|---|---|---|---|
| **Profesional / Admin** | `/admin/login` (único login para clínica y LMS) | `admin` | `/admin/*` (Clínica) + `/admin/lms/*` (Apartado LMS separado) + vista previa de `/aula/*` y videos privados | — |
| **Alumno** | `/aula/login` · autorregistro en `/aula/registro` | `student` | `/aula`, `/aula/[courseSlug]` (solo cursos `activa`), `/api/lms/video/[lessonId]` (solo cursos `activa` o lecciones `is_preview`) | `/admin/*`, `/admin/lms/*`, `/api/media/upload`, `/api/media/video/upload`, `/api/audit/export`, borradores |
| **Visitante** | Sin cuenta | — | `/`, `/servicios`, `/agendar`, `/actividades`, `/bienestar`, `/cursos`, `/cursos/[slug]`, videos `is_preview = 1` de cursos publicados | `/admin/*`, `/aula/*`, lecciones privadas |

**Regla crítica de seguridad:**
- Todas las rutas `/admin/*`, `/api/media/upload`, `/api/media/video/upload`, `/api/audit/export` y preview de borradores en `/api/media/video/[name]` usan `getCurrentAdmin()` (`role === 'admin'`).
- Ningún video de curso (`course_lessons.video_file`) se marca como público en `content_items`; los alumnos solo reproducen lecciones vía `/api/lms/video/[lessonId]`.

## 2. Separación visual y de navegación

1. **Panel Admin (`AdminShell`):** conserva el mismo login `/admin/login` y divide el menú lateral en dos bloques diferenciados:
   - **Clínica:** Inicio, Agenda, Servicios, Contenido gratuito, Perfil y sitio.
   - **Academia (LMS):** Cursos y temario (`/admin/lms`), Inscripciones (`/admin/lms/inscripciones`, con contador de pendientes) y acceso directo a Vista previa Aula (`/aula`).
2. **Portal del Alumno (`/aula`):** layout propio libre de distracciones (oculta el header/footer comercial de `SiteChrome`), con barra superior minimalista (marca, Mis cursos, Catálogo, tema claro/oscuro, perfil/salir).
3. **Reproductor Master-Detail (`/aula/[courseSlug]`):**
   - Barra lateral de temario (persistente en desktop, cajón deslizable en móvil 390 px) con progreso general (`%`) y módulos plegables con checks por lección.
   - Escenario principal: video 16:9 con control de velocidad (`0.75x`–`2x`) y modo enfoque, notas estructuradas de la lección y barra inferior `Anterior` / **`Marcar completada y siguiente`**.
   - Persistencia automática de `last_lesson_id` en `enrollments` para retomar donde el alumno lo dejó.

## 3. Esquema SQLite — Migración `003_lms_core`

- Reconstrucción segura de `users` (`PRAGMA foreign_keys = OFF` fuera de transacción → `CHECK (role IN ('admin', 'student'))` + columna `phone` → `PRAGMA foreign_keys = ON` + `PRAGMA foreign_key_check`).
- Tablas nuevas: `courses`, `course_modules`, `course_lessons`, `enrollments`, `lesson_progress`.
- Borrado físico garantizado de videos/portadas al reemplazar o eliminar cursos/lecciones (respetando referencias en `content_items` y `course_lessons`).

## 4. Despliegue VPS con Nginx (`deploy/`)

- `deploy/nginx.conf`: reverse proxy a `127.0.0.1:3000`, `client_max_body_size 310m`, bloque `location /internal-videos/ { internal; alias ...; }` para `X-Accel-Redirect` (Next.js autoriza y Nginx sirve los rangos `HTTP 206` sin bloquear Node).
- `deploy/raiz-viva.service`: unidad `systemd`.
- `deploy/backup-sqlite.sh`: respaldo online consistente (`sqlite3 .backup`) + respaldo de `storage/` con rotación.

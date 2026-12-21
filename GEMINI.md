# GEMINI.md — Contexto del proyecto `raiz-viva`

> **Plataforma integral de 1 profesional de terapia + LMS (v2.2 — Fases 1 y 2 completadas).**
> **Ruta:** `/home/aficado/raiz-viva` · **Launcher SSD:** `/home/aficado/levan.sh`
> **Especificación y arquitectura:** [spec.md](./specs/001-plataforma-clinica/spec.md) · [plan.md](./specs/001-plataforma-clinica/plan.md) · [lms-architecture.md](./specs/001-plataforma-clinica/lms-architecture.md) · [tasks.md](./specs/001-plataforma-clinica/tasks.md)

---

## 1. Propósito, alcance y fases

Aplicación monolítica modular en Next.js 15 + `node:sqlite` (WAL) + almacenamiento local fuera de `public/`, validada primero en local durante varios días y luego desplegada en 1 VPS propio con Nginx + HTTPS.

### Fase 1 — Activa (Sitio principal + Citas + Contenido gratuito + Acceso directo)
1. **Terapias y agenda real** *(ya operativo)*: catálogo de servicios administrable, agenda sin cuentas (`/agendar`, `/mi-cita/[token]`), IANA TZ, duración+buffer reales, bloqueos con nota privada, anti-doble-reserva (`BEGIN IMMEDIATE` + `ux_appt_slot`) y cola de correos (Resend/SMTP).
2. **Actividades gratuitas (`/actividades`)**: videos informativos autohospedados de bienestar (deportes, yoga, respiraciones) filtrables por categoría.
3. **Contenido preventivo (`/bienestar`)**: artículos y videos autohospedados por disciplina (psicología, medicina china, masajes, nutrición).
4. **Acceso directo oculto (`/acceso` por defecto, editable en admin)**: ruta compartible por enlace directo, excluida de navegación/footer/sitemap y con `noindex, nofollow`, sin contraseña.
5. **Cumplimiento legal**: aviso visible de carácter informativo (no sustituye diagnóstico médico) en todo contenido gratuito y aviso de privacidad LFPDPPP actualizado para pacientes y alumnos.
6. **Panel admin (`/admin`)**: autenticación real en BD y 5 secciones operativas (`Inicio`, `Agenda`, `Servicios`, `Contenido`, `Perfil y sitio`) + `/admin/registro`.

### Fase 2 — Completada (LMS núcleo + paquete VPS Nginx)
1. Cuentas de alumno (`role = student`, autorregistro en `/aula/registro`) separadas del admin; todos los endpoints y rutas de admin blindados con `getCurrentAdmin()`.
2. Mismo login de admin (`/admin/login`) que dirige al selector post-login (`/admin/entrar`) para elegir entre **Panel Clínica** (`/admin`) y **Panel Academia · LMS** (`/admin/lms`: `Resumen`, `Cursos` + editor `/admin/lms/cursos/[id]`, `Inscripciones`, `Alumnos`), con sidebars 100% separados (`AdminShell` y `LmsAdminShell`).
3. Cursos → módulos → lecciones en video autohospedado privado (`/api/lms/video/[lessonId]`, HTTP `206 Range` local / `X-Accel-Redirect` Nginx, clases muestra `isPreview` en `/cursos/[slug]`).
4. Cobro manual externo (`3A`): activación/revocación de inscripciones en 1 clic desde `/admin/lms/inscripciones` y seguimiento persistente de avance por lección (`%` + `last_lesson_id`).
5. Paquete de despliegue VPS en `deploy/` (`nginx.conf`, `raiz-viva.service`, `backup-sqlite.sh`, `README-VPS.md`).

### Excluido de Fase 1 y MVP Fase 2 (diferido a Fase 3)
- Constancias PDF, pasarelas de pago automáticas (Stripe/Mercado Pago), multi-profesional, GSAP/Three.js, embeds de YouTube/Vimeo (todo video se autohospeda detrás de `MediaProvider` hoy, migrable a Bunny/R2 después sin cambiar UI).

---

## 2. Arranque y comandos

```bash
cd /home/aficado/raiz-viva
npm install              # primera vez
npm run seed             # esquema + admin inicial desde .env.local + datos base (idempotente)
npm run typecheck        # tsc --noEmit (debe ser 0)
npm test                 # pruebas de integración reales (node:test en os.tmpdir())
npm run build            # build de producción
/home/aficado/levan.sh   # levanta en 0.0.0.0:3000 (acepta puerto opcional)
npm run notifications    # procesa cola de correos vencidos (carga .env.local)
```

---

## 3. Arquitectura y mapa del código

| Capa | Ubicación | Responsabilidad |
|---|---|---|
| **Especificación** | `specs/001-plataforma-clinica/` | `spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md` (Spec-Kit). |
| **BD y migraciones** | `lib/db/index.ts` | `node:sqlite`, `WAL`, `busy_timeout=5000`, `PRAGMA foreign_keys = ON`, `schema_migrations` (`001` base, `002` contenido/acceso directo, `003` LMS Fase 2). |
| **Autenticación** | `lib/auth-core.ts`, `lib/auth.ts`, `middleware.ts` | `users` (`scryptSync` + salt + `timingSafeEqual`), `sessions` revocables (SHA-256 + `SESSION_SECRET` sin fallback). Cookie `rv_session` `HttpOnly`. |
| **Agenda y TZ** | `lib/schedule.ts`, `lib/tz.ts` | Horas inclusivas (`h <= close`), duración+buffer reales, `BEGIN IMMEDIATE` + `ux_appt_slot`, IANA TZ desde `site_profile.time_zone`. |
| **Storage e imágenes** | `lib/storage.ts`, `app/api/media/upload`, `app/api/uploads/[name]` | Imágenes JPG/PNG/WebP ≤ 5 MB por magic bytes fuera de `public/` (`./storage/uploads/`). Borrado físico al reemplazar. |
| **Video autohospedado** | `lib/media.ts`, `app/api/media/video/*` | `MediaProvider`: tope 300 MB, magic bytes + `ffprobe`, compresión `ffmpeg` (H.264 720p + `faststart`) a `./storage/videos/`, streaming `HTTP 206 Range` en local y `X-Accel-Redirect` con `MEDIA_ACCEL_PREFIX` en Nginx VPS. |
| **Contenido gratuito** | `lib/content.ts`, `app/actividades/*`, `app/bienestar/*`, `app/[directSlug]` | Categorías, videos de actividades, artículos/videos preventivos, acceso directo oculto `noindex`. |
| **LMS núcleo** | `lib/lms.ts`, `lib/actions-lms.ts`, `app/cursos/*`, `app/aula/*`, `app/admin/entrar`, `app/admin/lms/*`, `app/api/lms/video/[lessonId]` | Cursos, módulos, lecciones, inscripciones manuales (`3A`), progreso persistente, reproductor Master-Detail, panel admin LMS separado (`LmsAdminShell`) y streaming privado autenticado. |
| **Despliegue VPS** | `deploy/{nginx.conf,raiz-viva.service,backup-sqlite.sh,README-VPS.md}` | Nginx con `X-Accel-Redirect` (`/internal-videos/`), `310m` upload, `systemd` y backup online SQLite WAL + `storage/`. |
| **Correo** | `lib/mailer.ts`, `scripts/process-notifications.mjs` | Resend o SMTP con timeout, bloqueo atómico (`locked_at`) y tope de 5 intentos. |
| **Server Actions** | `lib/actions.ts` | Validación Zod, rate limit (`lib/rate-limit.ts`), `requireAdmin()`, auditoría (`lib/audit.ts`) y `revalidatePath`. |

---

## 4. Guardrails obligatorios (no romper)

1. **Sin secretos ni contraseñas en código fuente:** `SESSION_SECRET` y credenciales viven solo en `.env.local`. Jamás imprimir credenciales en `/admin/login`.
2. **Horas inclusivas (`h <= closeHour`)** y **duración + buffer reales** (`occupiedHourSpan`) con `BEGIN IMMEDIATE` + `ux_appt_slot`.
3. **Privacidad de bloqueos:** `date_exceptions.note` es exclusiva del admin.
4. **Zona horaria IANA:** todos los cálculos de agenda usan `lib/tz.ts` + `site_profile.time_zone`.
5. **Medios seguros y control de disco:** imágenes por magic bytes (≤ 5 MB, sin SVG); videos validados por magic bytes + `ffprobe` (≤ 300 MB), transcodificados a H.264 720p `faststart` con limpieza obligatoria de temporales y borrado físico al reemplazar/eliminar.
6. **Borradores y Acceso Directo oculto:** nunca exponer piezas en borrador al público ni enlazar el Acceso Directo en header, footer o `sitemap.ts`; siempre emitir `noindex, nofollow`.
7. **Aviso legal visible:** toda vista de actividades gratuitas y contenido preventivo incluye el aviso informativo no médico.
8. **Respeto estricto de fases:** no codificar Fase 2 (LMS) hasta completar y validar Fase 1 en local.
9. **`force-dynamic`** en toda página que lea SQLite.
10. **Verificación obligatoria antes de cerrar cada tarea:** `npm run typecheck && npm test && npm run build`.

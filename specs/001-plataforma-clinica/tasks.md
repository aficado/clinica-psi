# Tasks: Plataforma Integral Clínica + Contenido Gratuito + LMS

**Input**: [spec.md](./spec.md) y [plan.md](./plan.md)
**Regla de ejecución**: Completar y validar **Fase 1** en local (varios días de uso real) antes de iniciar **Fase 2 (LMS)**. Cada tarea termina verificada con `npm run typecheck && npm test && npm run build`.

---

## FASE 1 — Sitio principal, Citas, Contenido Gratuito y Acceso Directo

### Bloque 1A: Esquema de datos y dominio base (Bloqueante)
- [x] **T001** Añadir migración `002_content_and_direct_access` en `lib/db/index.ts` (`site_profile.direct_access_*`, `content_categories`, `content_items`, índices) + seed idempotente de categorías base (Actividades: Yoga, Respiraciones, Movimiento/Deportes; Preventivo: Psicología, Medicina china, Masajes, Nutrición) en `scripts/seed.ts`.
- [x] **T002** Extender `lib/profile.ts` con `directAccessSlug`, `directAccessTitle`, `directAccessSubtitle` y validación estricta que bloquee rutas reservadas (`admin`, `agendar`, `servicios`, `actividades`, `bienestar`, `contacto`, `nosotros`, `privacidad`, `mi-cita`, `api`, `aula`, `robots.txt`, `sitemap.xml`).
- [x] **T003** Crear módulo de dominio `lib/content.ts` (CRUD categorías y piezas `actividad`/`preventivo`, filtros públicos solo `status='publicado'`, borrado físico de video/portada al reemplazar o eliminar, cero imports `next/*`).
- [x] **T004** Añadir pruebas de integración en `tests/content.test.ts` cubriendo migración `002`, aislamiento de borradores, rutas reservadas del Acceso Directo y CRUD de categorías/piezas.

**Checkpoint 1A**: `npm run typecheck && npm test` en verde antes de tocar rutas/UI.

---

### Bloque 1B: Motor de video autohospedado (`1C`, ≤ 300 MB, `ffmpeg` 720p `faststart`)
- [x] **T005** Crear `lib/media.ts` (adaptador `MediaProvider`):
  - Validación por magic bytes (MP4/MOV `ftyp`, WebM EBML) + verificación real con `ffprobe`.
  - Transcodificación controlada con `ffmpeg` (`libx264`, `-vf scale=-2:min(720,ih)`, `-movflags +faststart`, audio AAC 128k, límite de tiempo y limpieza garantizada de temporales en `finally`).
  - Lectura de metadatos (`durationSec`, `sizeBytes`) y borrado físico seguro por nombre validado (`^rvv-[a-f0-9-]{36}\.mp4$`).
- [x] **T006** Crear `app/api/media/video/upload/route.ts` (solo admin autenticado + rate limit + streaming a disco temporal sin cargar 300 MB en RAM + rechazo > 300 MB + auditoría).
- [x] **T007** Crear `app/api/media/video/[name]/route.ts`:
  - Verifica que el video pertenezca a una pieza `publicado` (o que el solicitante sea admin autenticado).
  - Si `MEDIA_ACCEL_PREFIX` está configurada (VPS Nginx), responde `X-Accel-Redirect`.
  - En local, sirve `HTTP 206 Partial Content` (`Accept-Ranges: bytes`, `Content-Range`, `Content-Length`) por stream.
- [x] **T008** Añadir pruebas en `tests/media.test.ts` generando un MP4 real mínimo con `ffmpeg` en `os.tmpdir()`, validando transcodificación `faststart`, rechazo de archivos falsos y cálculo de rangos `206`.

**Checkpoint 1B**: Subida, optimización y reproducción por rangos probados con archivo real.

---

### Bloque 1C: Vistas públicas de Contenido Gratuito y Cumplimiento Legal (D2)
- [x] **T009** [P] Crear componentes base `components/VideoPlayer.tsx` (HTML5 accesible, `preload="metadata"`, `playsInline`, poster) y `components/MedicalDisclaimer.tsx` (aviso legal D2 reutilizable).
- [x] **T010** Crear sección **Actividades gratuitas**: `app/actividades/page.tsx` (filtros por categoría + cards de video + aviso D2) y `app/actividades/[slug]/page.tsx` (reproductor, descripción, actividades relacionadas y CTA a citas).
- [x] **T011** Crear sección **Contenido preventivo**: `app/bienestar/page.tsx` (filtros por disciplina + artículos y videos + aviso D2) y `app/bienestar/[slug]/page.tsx` (lectura tipográfica limpia o reproductor de video, aviso D2 y CTA a servicios/citas).
- [x] **T012** Actualizar `app/privacidad/page.tsx` con aviso LFPDPPP actualizado cubriendo pacientes de terapia y futuros alumnos del LMS.
- [x] **T013** Actualizar `app/sitemap.ts` para incluir `/actividades`, `/bienestar` y piezas publicadas (excluyendo estrictamente borradores y Acceso Directo).

**Checkpoint 1C**: Ambas secciones públicas funcionales en escritorio y móvil 390 px, con aviso legal D2 visible.

---

### Bloque 1D: Acceso Directo Oculto (D1)
- [x] **T014** Crear `app/[directSlug]/page.tsx` (solo resuelve si `directSlug === profile.directAccessSlug`; cualquier otro slug responde `notFound()`).
  - `robots: { index: false, follow: false }` en metadata + header `X-Robots-Tag: noindex, nofollow`.
  - Sin header/footer completo de navegación invasiva: vista hub móvil rápida con accesos directos a Agendar cita, Servicios, Actividades gratuitas, Contenido preventivo, WhatsApp y (preparado) Aula de alumnos cuando se active Fase 2.
- [x] **T015** Verificar que ni `components/Header.tsx`, ni `components/Footer.tsx`, ni `app/sitemap.ts` enlacen jamás a la ruta del Acceso Directo.

---

### Bloque 1E: Panel Admin de Contenido y Acceso Directo
- [x] **T016** Añadir Server Actions en `lib/actions.ts` para CRUD de categorías, CRUD de contenido gratuito (con publicación/borrador y borrado físico de medios) y edición del slug/textos del Acceso Directo (todo con `requireAdmin()`, Zod, `logAudit`, `revalidatePath`).
- [x] **T017** Crear `app/admin/contenido/page.tsx` y `components/admin/ContentAdmin.tsx` (tabs: Actividades en video / Preventivo / Categorías, uploader de video con barra/estado real de carga y optimización, vista previa y borrador/publicado).
- [x] **T018** Actualizar `components/admin/AdminShell.tsx` (añadir 5ª sección `Contenido`), `components/admin/ProfileAdmin.tsx` (campo editable de ruta del Acceso Directo + botón "Copiar enlace") y `app/admin/page.tsx` (resumen de piezas publicadas + acceso rápido al enlace directo).

**Checkpoint 1E**: Flujo admin completo de principio a fin sin tocar código ni BD manualmente.

---

### Bloque 1F: Pulido Frontend (`design-taste-frontend` + `taste-copywriting` + `unslop`) y QA Local
- [x] **T019** Revisar y refinar página principal (`app/page.tsx`), navegación (`components/Header.tsx`, `components/Footer.tsx`) y vistas nuevas aplicando `design-taste-frontend`, `taste-copywriting` y `unslop` (jerarquía clara de Terapias + Actividades gratuitas + Preventivo, cero clichés AI, copy directo en español).
- [x] **T020** Silenciar warning de workspace root en `next.config.ts` (`outputFileTracingRoot`) e inicializar repositorio Git en `/home/aficado/raiz-viva` con commit limpio de Fase 1.
- [x] **T021** Verificación integral: `npm run typecheck && npm test && npm run build` + prueba E2E real con Playwright MCP en `1280×720` y `390×844` (home, agendar, actividades + reproducción de video real, bienestar, acceso directo `noindex`, login admin + subir/publicar/borrar contenido).
- [x] **T022** Levantar en local con `/home/aficado/levan.sh` y operar varios días de prueba real con la clínica antes de abrir Fase 2.

---

## FASE 2 — LMS Núcleo y Migración a VPS (COMPLETADA)

- [x] **T023** Migración `003_lms_core`: habilitar rol `student` en `users` + tablas `courses`, `course_modules`, `course_lessons`, `enrollments`, `lesson_progress`.
- [x] **T024** Auth y registro de alumnos (`app/aula/login`, `app/aula/registro`), manteniendo separación estricta entre `student` y `admin` (`getCurrentAdmin()` en todos los endpoints/rutas de admin; mismo login admin con apartado LMS separado).
- [x] **T025** Dominio LMS (`lib/lms.ts`) + pruebas de integración (`tests/lms.test.ts`), incluyendo bloqueo estricto de acceso a cursos no inscritos o revocados.
- [x] **T026** Streaming privado autenticado (`app/api/lms/video/[lessonId]/route.ts`) verificando sesión + `enrollments.status = 'activa'` (Range 206 local / `X-Accel-Redirect` Nginx).
- [x] **T027** Catálogo público de cursos (`app/cursos/page.tsx`, `app/cursos/[slug]/page.tsx`) con solicitud de inscripción manual (3A) y clases muestra.
- [x] **T028** Portal del alumno (`app/aula/page.tsx`, `app/aula/[courseSlug]/page.tsx`) con reproductor Master-Detail, control de velocidad, modo enfoque y progreso persistente por lección (% avance).
- [x] **T029** Gestión LMS en apartado separado (`/admin/lms` y `/admin/lms/inscripciones`: CRUD cursos/módulos/lecciones + activación/revocación en 1 clic usando el mismo login de admin).
- [x] **T030** Activar botones de acceso a Cursos y Aula dentro del Acceso Directo oculto (D1), Home, Header, Footer y Sitemap.
- [x] **T031** Paquete de despliegue VPS (`deploy/nginx.conf` con `X-Accel-Redirect` y límite `client_max_body_size 310m`, `deploy/raiz-viva.service`, `deploy/backup-sqlite.sh`, `deploy/README-VPS.md`).
- [x] **T032** Verificación E2E completa por ciclos (2 ciclos ejecutados con agentes Helium hasta 0 hallazgos abiertos).

*(Fuera de alcance actual: Constancias PDF y pagos automáticos con pasarela — quedan para Fase 3 cuando el LMS opere con alumnos reales.)*

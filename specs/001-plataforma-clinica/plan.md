# Implementation Plan: Plataforma Integral Clínica + Contenido Gratuito + LMS

**Feature Directory**: `specs/001-plataforma-clinica` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

## Summary

Evolucionar `/home/aficado/raiz-viva` en dos fases estrictas sobre la arquitectura monolítica modular existente (Next.js 15 + TypeScript + `node:sqlite` WAL + storage local fuera de `public/`):

- **Fase 1 (inmediata, pruebas locales):** añadir el motor de video autohospedado (`ffmpeg` H.264 720p + `faststart`, HTTP `206 Range`, preparado para Nginx `X-Accel-Redirect`), el dominio de contenido gratuito (Actividades en video + Biblioteca preventiva con artículos/videos), el Acceso Directo oculto editable (`noindex`), el panel `/admin/contenido`, cumplimiento legal (aviso no médico + privacidad LFPDPPP) y refinamiento visual con `design-taste-frontend` + `taste-copywriting` + `unslop`.
- **Fase 2 (tras validar Fase 1 varios días en local):** construir el LMS núcleo (`role = student`, `/aula`, cursos → módulos → lecciones, activación manual en 1 clic, streaming privado autenticado y progreso por lección) + empaquetado de despliegue VPS con Nginx.

## Technical Context

- **Language/Version**: TypeScript 5.8 / Node.js 22 (`node:sqlite`, `node:test`, `--experimental-strip-types`)
- **Primary Dependencies**: Next.js 15.5 (App Router), React 19, Tailwind CSS 4, Zod, Nodemailer, `ffmpeg`/`ffprobe` (binarios del sistema en `/usr/bin/ffmpeg`)
- **Storage**:
  - BD: SQLite WAL (`./data/raiz-viva.db`) con migraciones incrementales en `lib/db/index.ts` (`001` existente, `002_content_and_direct_access` en Fase 1, `003_lms_core` en Fase 2).
  - Medios: `./storage/uploads/` (imágenes JPG/PNG/WebP ≤ 5 MB) y `./storage/videos/` (videos MP4 H.264 optimizados ≤ 300 MB entrada), siempre fuera de `public/`.
- **Media Delivery**:
  - Local: Route Handler streaming `HTTP 206 Partial Content` (`Accept-Ranges: bytes`, lectura por chunks `createReadStream`, sin cargar el archivo completo en RAM).
  - VPS (Nginx): variable opcional `MEDIA_ACCEL_PREFIX` (ej. `/internal-videos`). Cuando está definida, Next.js valida permisos y responde con header `X-Accel-Redirect: /internal-videos/<file>` para que Nginx entregue los bytes sin bloquear Node.js.
- **Testing**: `npm run typecheck` (`tsc --noEmit`), `npm test` (`node:test` sobre SQLite temporal en `os.tmpdir()`), `npm run build` y QA visual/funcional con Playwright MCP (1280×720 y 390×844).
- **Target Platform**: Linux local/Tailscale (validación inicial) → VPS Linux único + Nginx + HTTPS + backups WAL diarios.
- **Constraints**:
  - Disco local disponible actual: `39 GB` libres → tope estricto de subida `300 MB`, borrado inmediato de archivos temporales crudos tras transcodificación `ffmpeg`, borrado físico al reemplazar/eliminar.
  - Seguridad: magic bytes obligatorios para imágenes y videos (`ftyp` MP4/MOV o EBML WebM + validación real con `ffprobe`), sin secretos en código, rutas de administración verificadas en servidor, ningún video del LMS servido sin comprobar sesión + inscripción activa.

## Constitution / Guardrail Check

- [x] Todo SQL y lógica de dominio encapsulado en `lib/` (módulos puros sin `next/*` para `seed` y `test`).
- [x] Sin dependencias pesadas innecesarias (`gsap`, `three`, `puppeteer`).
- [x] Adaptador `MediaProvider` en `lib/media.ts` para desacoplar disco local de Bunny Stream / R2 en el futuro.
- [x] Fase 2 (LMS) estrictamente separada en migración `003` y tareas posteriores a la validación local de Fase 1.
- [x] Constancias PDF y pagos automáticos excluidos de Fase 1 y del MVP de Fase 2.

## Data Model Additions

### Migración `002_content_and_direct_access` (Fase 1)
1. `site_profile` (ALTER TABLE):
   - `direct_access_slug TEXT NOT NULL DEFAULT 'acceso'`
   - `direct_access_title TEXT NOT NULL DEFAULT 'Acceso directo'`
   - `direct_access_subtitle TEXT NOT NULL DEFAULT ''`
2. `content_categories`:
   - `id`, `section` (`'actividad' | 'preventivo'`), `slug` (UNIQUE por `section`), `name`, `description`, `position`, `visible`, `created_at`, `updated_at`.
3. `content_items`:
   - `id`, `section` (`'actividad' | 'preventivo'`), `kind` (`'video' | 'articulo'`), `category_id` (FK `content_categories`), `slug` (UNIQUE), `title`, `summary`, `body_markdown` (texto estructurado seguro sin HTML crudo), `video_file` (nombre seguro `rvv-<uuid>.mp4` o `''`), `video_duration_sec`, `video_size_bytes`, `cover_image_url`, `position`, `status` (`'borrador' | 'publicado'`), `published_at`, `created_at`, `updated_at`.

### Migración `003_lms_core` (Fase 2 — diferida)
- Reestructuración/extensión de `users.role` a `CHECK (role IN ('admin', 'student'))`.
- Tablas `courses`, `course_modules`, `course_lessons`, `enrollments`, `lesson_progress`.

## Project Structure (cambios planificados)

```text
raiz-viva/
├── specs/001-plataforma-clinica/
│   ├── spec.md
│   ├── plan.md
│   ├── tasks.md
│   └── checklists/requirements.md
├── lib/
│   ├── db/index.ts                 # + migración 002 (Fase 1) y 003 (Fase 2)
│   ├── media.ts                    # MediaProvider local + validación magic bytes/ffprobe + ffmpeg 720p faststart + Range/X-Accel
│   ├── content.ts                  # Repositorio categorías + piezas de actividades y preventivo
│   ├── profile.ts                  # + directAccessSlug con bloqueo de rutas reservadas
│   └── actions.ts                  # + acciones CRUD contenido + categorías + direct access
├── app/
│   ├── api/media/video/upload/route.ts    # Upload admin streaming a temp + ffprobe + ffmpeg
│   ├── api/media/video/[name]/route.ts    # Streaming público (solo videos publicados) Range 206 / X-Accel-Redirect
│   ├── actividades/page.tsx               # Videos gratuitos de bienestar + aviso legal D2
│   ├── actividades/[slug]/page.tsx        # Detalle + reproductor de video de actividad
│   ├── bienestar/page.tsx                 # Biblioteca preventiva (artículos y videos por disciplina) + aviso legal D2
│   ├── bienestar/[slug]/page.tsx          # Detalle de artículo o video preventivo
│   ├── [directSlug]/page.tsx              # Catch controlado SOLO si coincide con site_profile.direct_access_slug (noindex)
│   ├── privacidad/page.tsx                # Actualizada LFPDPPP (pacientes + alumnos)
│   └── admin/contenido/page.tsx           # 5ta sección admin: gestión de videos, artículos y enlace directo
├── components/
│   ├── VideoPlayer.tsx                    # Reproductor HTML5 limpio con poster, controles nativos y accesibilidad
│   ├── MedicalDisclaimer.tsx              # Aviso informativo no médico reutilizable (D2)
│   └── admin/ContentAdmin.tsx             # CRUD categorías + piezas + uploader de video con estado
└── deploy/                                # (Fase 2) nginx.conf (X-Accel-Redirect) + backup script + systemd
```

## Complexity Tracking

| Decisión | Por qué es necesaria | Alternativa más simple rechazada |
|---|---|---|
| Transcodificación `ffmpeg` H.264 720p + `faststart` al subir | Videos grabados desde celular (HEVC/MOV/4K) fallan en navegadores web o pesan >200 MB por minuto y no inician progresivamente | Guardar MP4 crudo satura disco (39 GB) y rompe reproducción instantánea en móvil/Safari |
| Abstracción `MediaProvider` + `MEDIA_ACCEL_PREFIX` | Permite probar hoy 100% local (`1C`) y pasar a Nginx `X-Accel-Redirect` en VPS o Bunny/R2 después sin tocar UI | Servir archivos desde `public/` impide control de acceso del LMS y expone borradores |

# GEMINI.md — Contexto del proyecto `raiz-viva`

> **Plataforma integral de 1 profesional de terapia + LMS v2 (migración `004`).**
> **PENDIENTES INMEDIATOS PARA LA SIGUIENTE SESIÓN:** leer primero [PENDIENTES_SIGUIENTE_SESION.md](./PENDIENTES_SIGUIENTE_SESION.md).
> **Repositorio:** `https://github.com/aficado/clinica-psi` (rama `main`)
> **Especificación y arquitectura:** [spec.md](./specs/001-plataforma-clinica/spec.md) · [plan.md](./specs/001-plataforma-clinica/plan.md) · [lms-architecture.md](./specs/001-plataforma-clinica/lms-architecture.md) · [tasks.md](./specs/001-plataforma-clinica/tasks.md)

---

## 1. Propósito, alcance y estado actual

Aplicación monolítica modular en Next.js 15 + `node:sqlite` (WAL) + almacenamiento local fuera de `public/`, validada en local y lista para desplegar en 1 VPS propio con Nginx + HTTPS.

### Sitio clínico público y contenido gratuito
1. **Home (`/`) y Servicios (`/servicios`)**: únicamente terapias de la clínica, agenda sin cuentas (`/agendar`, `/mi-cita/[token]`) y recursos gratuitos (`Actividades` y `Preventivo`). Tipografía humana única **Instrument Sans** (`font-synthesis: none`, **cero monospace** y **cero `text-xs`** en Home — todo texto legible ≥ `14px`), contenedor amplio (`max-w-[1360px]`), **header flotante esmerilado** (`Header.tsx` en modo claro y carbón-piedra suave en `html.dark`, con `pt-24` en subpáginas) y Home serena con:
   - Hero diurno cálido (`#f2ebe1 → #f8f4ee`) con **Three.js** (`GLTFLoader` + `RoomEnvironment` + `PCFShadowMap`) usando el modelo CC0 real `potted_plant_02` (`public/models/hero-plant.glb`); sin barra de 4 tabs ni tira compacta de 3 columnas bajo los botones.
   - **Servicios *pinned* (`#servicios`, única sección *pinned*, CSS `position: sticky`, `lg:h-[235vh]`)** que recorre los 4 servicios principales con crossfade fotográfico, paneles opacos (`bg-white` en claro / `#242725` en `html.dark`), `lg:pt-20` de despeje bajo el header flotante y selector accesible por teclado (`role="tablist"`, `ArrowLeft`/`ArrowRight`).
   - **Interludio panorámico fluido (`#espacio`)** inmediatamente después de `#servicios` para restaurar el scroll natural antes del siguiente bloque.
   - **Proceso clínico fluido (`#proceso`, sin bloqueo *pinned*, estilo *photo-chapters*)**: columna izquierda anclada (`lg:sticky lg:top-28`) con índice `IntersectionObserver` y 3 tarjetas editoriales limpias de 2 niveles a la derecha (sin jarrón 3D ni etiquetas flotantes sobre las fotos).
   - **Liana botánica 3D tejida (`WeavingVine3D.tsx`, desktop `lg+`)**: tallo cónico 3D + corredor helicoidal + ~40 hojas curvas esculpidas y 9 botones terracota en `z-[1]` que crece estrictamente de **arriba hacia abajo** (`0% → 100%`, entrando desde fuera del borde superior), se mece alternando izquierda/derecha, rota suavemente en perspectiva con el scroll y se teje **detrás** de tarjetas y `<footer>` (`z-10`). Funciona incluso con `prefers-reduced-motion: reduce` (sin balanceo ocioso) y no se inicializa en móvil `< 1024px`.
   - **GSAP ScrollTrigger** (`open` scrub en `#espacio`, `batch` en tarjetas, wordmark parallax en cierre en verde pizarra suave `#31413a`). **Cero** referencias a clases ni cursos de paga en Home, Header, Servicios ni `sitemap.xml`.
2. **Actividades gratuitas (`/actividades`)**: videos informativos autohospedados de bienestar filtrables por categoría.
3. **Contenido preventivo (`/bienestar`)**: artículos y videos autohospedados por disciplina.
4. **Cursos gratuitos (`/cursos`)**: página vacía reservada únicamente para futuros cursos gratuitos (sin cursos de paga, sin precios, sin enlaces a `/aula` ni `/admin`; `/cursos/[slug]` devuelve `404`).
5. **Footer público**: enlace discreto `Acceso alumnos` (`/aula/login`) en la franja inferior del sitio clínico (oculto en `/cursos`).
6. **Acceso directo oculto (`/acceso` por defecto, editable en admin)**: ruta compartible por enlace directo, excluida de header/footer/sitemap y con `noindex, nofollow`.
7. **Cumplimiento legal**: aviso visible informativo no médico (`MedicalDisclaimer`) y aviso de privacidad LFPDPPP en `/privacidad`.

### LMS privado (`/aula/*` y `/admin/lms/*`)
1. **Separación de paneles admin**: login único (`/admin/login`) -> selector post-login (`/admin/entrar`) -> **Panel Clínica** (`/admin/*`, `AdminShell`) o **Panel Academia · LMS** (`/admin/lms/*`, `LmsAdminShell`: `Resumen`, `Cursos`, `Entregas`, `Inscripciones`, `Alumnos`). Cero botones `"Previsualizar"` en el panel LMS. Sin columna ni etiqueta general `"Publicado"` en Resumen ni Cursos (solo marca discreta `"Borrador"` en los que lo son); cada curso tiene acciones individuales `"Guardar como borrador"` / `"Publicar curso"` dentro de su editor.
2. **Cursos, segmentos y progreso consolidado**:
   - Cada curso define nombre, lecciones planeadas (`planned_lessons_count`) y segmentos (`course_modules`, mostrados como `Segmentos`).
   - Cada lección tiene `counts_for_progress` (checkbox `Cuenta para %`), descripción/instrucciones markdown, video protegido sin descarga (`/api/lms/video/[lessonId]`), archivos descargables privados (PDF máx. 25 MB, imágenes máx. 10 MB vía `/api/lms/resource/[resourceId]`) y enlaces externos.
   - **Progreso (`computeCourseProgress`)**: denominador `N` = lecciones con `counts_for_progress = 1`. Segmentos sin examen consolidan de inmediato; segmentos con examen consolidan al aprobar el examen del segmento. **Sin certificados** por completar segmentos.
3. **Exámenes y entregas (`/admin/lms/entregas`)**:
   - Editor en modal centrado (`max-w-3xl`), calificación mínima numérica sin flechitas (`0..100`) y preguntas de opción múltiple con mínimo **3 opciones**.
   - Enlace a formulario externo directo (`externalUrl`, sin etiqueta editable `externalLabel`).
   - Sin aprobación automática (`autoApproveExternal` eliminado): las preguntas de opción múltiple se evalúan al instante; los exámenes con preguntas abiertas, archivo o enlace externo **siempre** pasan a revisión manual del docente en `/admin/lms/entregas` (si la parte de opción múltiple no alcanza la mínima, reprueba al instante).
4. **Cobro manual externo (`3A`)**: alumnos con `role = 'student'` (`/aula/login`, `/aula/registro`), activación/revocación de inscripciones en 1 clic desde `/admin/lms/inscripciones`.
5. **Paquete de despliegue VPS**: `deploy/` (`nginx.conf`, `raiz-viva.service`, `backup-sqlite.sh`, `README-VPS.md`).

### Excluido (diferido a Fase 3)
- Constancias/certificados PDF, pasarelas de pago automáticas (Stripe/Mercado Pago), multi-profesional, embeds de YouTube/Vimeo.

---

## 2. Arranque y comandos

```bash
npm install              # primera vez
npm run seed             # esquema + admin inicial desde .env.local + datos base (idempotente)
npm run typecheck        # tsc --noEmit (debe ser 0)
npm test                 # pruebas de integración reales (node:test en os.tmpdir())
npm run build            # build de producción
npm run notifications    # procesa cola de correos vencidos (carga .env.local)
```

---

## 3. Arquitectura y mapa del código

| Capa | Ubicación | Responsabilidad |
|---|---|---|
| **Pendientes activos** | `PENDIENTES_SIGUIENTE_SESION.md` | Cambios obligatorios pedidos por el usuario para el siguiente turno. |
| **Especificación** | `specs/001-plataforma-clinica/` | `spec.md`, `plan.md`, `lms-architecture.md`, `tasks.md`, `checklists/requirements.md`. |
| **BD y migraciones** | `lib/db/index.ts` | `node:sqlite`, `WAL`, `busy_timeout=5000`, `PRAGMA foreign_keys = ON`, migraciones `001`–`004` (`004_lms_v2_segments_resources_exams`). |
| **Autenticación** | `lib/auth-core.ts`, `lib/auth.ts`, `middleware.ts` | Multi-rol (`admin` \| `student`), `scryptSync` + `timingSafeEqual`, sesiones revocables (`rv_session` `HttpOnly`), `getCurrentAdmin()` obligatorio en todo `/admin*`. |
| **Agenda y TZ** | `lib/schedule.ts`, `lib/tz.ts` | Horas inclusivas (`h <= close`), duración+buffer reales, `BEGIN IMMEDIATE` + `ux_appt_slot`, bloqueo de reprogramación a misma hora/ocupadas, IANA TZ. |
| **Medios privados y video** | `lib/storage.ts`, `lib/media.ts`, `app/api/media/*`, `app/api/lms/*` | Imágenes clínica (`./storage/uploads/`), videos H.264 720p `faststart` ≤ 300 MB (`./storage/videos/`, Range `206` / `X-Accel-Redirect`, `inline` sin descarga), archivos LMS PDF/imágenes (`./storage/lms-files/`, descarga protegida `401`/`403`). |
| **Contenido gratuito** | `lib/content.ts`, `app/actividades/*`, `app/bienestar/*`, `app/[directSlug]` | Categorías, videos de actividades, artículos/videos preventivos, acceso directo oculto `noindex`. |
| **LMS v2** | `lib/lms.ts`, `lib/actions-lms.ts`, `app/aula/*`, `app/admin/entrar`, `app/admin/lms/*`, `components/lms/*`, `components/admin/Lms*` | Segmentos, lecciones con adjuntos/enlaces, progreso consolidado por examen, entregas y revisión docente. |
| **Despliegue VPS** | `deploy/{nginx.conf,raiz-viva.service,backup-sqlite.sh,README-VPS.md}` | Nginx con `X-Accel-Redirect` (`/internal-videos/`), `310m` upload, `systemd` y backup online SQLite WAL + `storage/`. |

---

## 4. Guardrails obligatorios (no romper)

1. **Sin suposiciones fuera de alcance:** no inventar opciones, toggles ni automatismos que el usuario no haya pedido.
2. **Sin secretos ni medios en Git:** `.env`, `.env.local`, `data/*.db*`, `storage/`, imágenes raster, videos y PDFs nunca se commitean.
3. **Blindaje de roles:** toda ruta y API de administración exige `getCurrentAdmin()` (`role === 'admin'`); archivos y videos del LMS validan inscripción activa (`401`/`403`).
4. **Horas inclusivas (`h <= closeHour`)** y **duración + buffer reales** con `BEGIN IMMEDIATE` + `ux_appt_slot`.
5. **Privacidad:** `date_exceptions.note`, borradores y `correctOptionIndex` de exámenes jamás se exponen a clientes/alumnos.
6. **Pureza de `lib/`:** módulos de dominio en `lib/` (excepto `lib/auth.ts`, `lib/actions.ts`, `lib/actions-lms.ts`) no importan `next/*`.
7. **`force-dynamic`** en toda página que lea SQLite.
8. **Verificación obligatoria antes de cerrar cada tarea:** `npm run typecheck && npm test && npm run build` + validación visual en navegador real (`1280×800` y `390×844`).

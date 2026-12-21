# AGENTS.md — Instrucciones para agentes en `raiz-viva`

Al iniciar una sesión, lee en este orden antes de editar código:
1. [PENDIENTES_SIGUIENTE_SESION.md](./PENDIENTES_SIGUIENTE_SESION.md)
2. [GEMINI.md](./GEMINI.md)
3. [specs/001-plataforma-clinica/tasks.md](./specs/001-plataforma-clinica/tasks.md)

## Reglas operativas

1. **Disciplina de alcance y cero suposiciones:**
   - No inventar opciones, automatismos ni funcionalidades que el usuario no haya solicitado explícitamente.
   - Si una regla funcional tiene ambigüedad, preguntar de forma corta y directa antes de implementar.
   - No agregar dependencias pesadas (`gsap`, `three`, `puppeteer`) ni funcionalidades fuera de alcance (certificados PDF, pasarelas de pago, multi-profesional, embeds de YouTube/Vimeo) sin aprobación explícita.
2. **Arquitectura por capas:**
   - Toda consulta SQL y regla de dominio va en `lib/`.
   - `lib/actions.ts`, `lib/actions-lms.ts` y `app/api/**` solo validan entrada (Zod), aplican rate limit / auth (`requireAdmin()` / `getCurrentAdmin()` / `requireAuthenticatedUser()`), auditan (`logAudit`) y revalidan rutas.
   - Los módulos puros en `lib/` (excepto `lib/auth.ts`, `lib/actions.ts`, `lib/actions-lms.ts`) no deben importar `next/*` para que `npm run seed` y `npm test` corran directo en Node 22.
3. **Seguridad y medios:**
   - Nunca introducir contraseñas hardcodeadas ni secretos fallback; nunca commitear `.env`, `.env.local`, `data/*.db*`, `storage/` ni archivos multimedia.
   - Toda ruta y API de `/admin` verifica `getCurrentAdmin()` en servidor (adicional al `middleware.ts`).
   - Todo JSON-LD usa `safeJsonLd()`. Toda URL de mapa pasa por `sanitizeMapEmbedUrl()`. Todo archivo subido (imagen, PDF, video) se valida por magic bytes (+ `ffprobe` y transcodificación `ffmpeg` H.264 720p `faststart` ≤ 300 MB para videos) con borrado físico garantizado de temporales y huérfanos.
   - Videos del LMS: solo streaming `inline` sin botón de descarga (`controlsList="nodownload"`). PDFs e imágenes del LMS: descarga protegida (`401`/`403`) con `Content-Disposition: attachment`.
   - Nunca exponer `date_exceptions.note`, piezas en borrador, `correctOptionIndex` de exámenes ni cursos privados del LMS en el sitio público (`/`, `/servicios`, `/cursos`, `sitemap.xml`).
   - Nunca enlazar la ruta del Acceso Directo en navegación pública, footer ni sitemap; mantener `noindex, nofollow`.
4. **Frontend de calidad (sin estética genérica de IA):**
   - Aplicar las skills `unslop`, `design-taste-frontend` y `taste-copywriting` en toda vista nueva o modificada.
   - Respetar tokens de `app/globals.css` (claro y `html.dark` WCAG AA), escala de 4px, sentence case (sin `uppercase tracking-*`), cero emojis decorativos, cero signos `!`, cero botones `"Previsualizar"` en `/admin/lms/*`, móvil `390px` sin desborde horizontal.
   - Comprobar visualmente en navegador real (`1280×800` y `390×844`) antes de dar por cerrada cualquier entrega visual.
5. **Pruebas y cierre:**
   - Antes de dar por terminada cualquier tarea, ejecutar:
     ```bash
     npm run typecheck
     npm test
     npm run build
     ```
   - Las pruebas deben usar bases y carpetas temporales en `os.tmpdir()`, nunca tocar `data/raiz-viva.db` ni `./storage/`.
   - Actualizar [PENDIENTES_SIGUIENTE_SESION.md](./PENDIENTES_SIGUIENTE_SESION.md) y [GEMINI.md](./GEMINI.md) al cerrar cambios relevantes.

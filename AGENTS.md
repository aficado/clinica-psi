# AGENTS.md — Instrucciones para agentes en `raiz-viva`

Lee [GEMINI.md](./GEMINI.md) y [specs/001-plataforma-clinica/tasks.md](./specs/001-plataforma-clinica/tasks.md) antes de modificar archivos.

## Reglas operativas

1. **Disciplina de fases y alcance:**
   - Seguir el orden exacto de [tasks.md](./specs/001-plataforma-clinica/tasks.md). Completar y validar **Fase 1** en local antes de abrir **Fase 2 (LMS)**.
   - No agregar dependencias pesadas (`gsap`, `three`, `puppeteer`) ni funcionalidades fuera de especificación (constancias PDF, pasarelas de pago, multi-profesional, embeds de YouTube/Vimeo) sin aprobación explícita.
2. **Arquitectura por capas:**
   - Toda consulta SQL y regla de dominio va en `lib/`.
   - `lib/actions.ts` y `app/api/**` solo validan entrada, aplican rate limit / auth (`requireAdmin()` o futuro `requireStudent()`), auditan (`logAudit`) y revalidan rutas.
   - Los módulos puros en `lib/` (excepto `lib/auth.ts` y `lib/actions.ts`) no deben importar `next/*` para que `npm run seed` y `npm test` corran directo en Node 22.
3. **Seguridad y medios:**
   - Nunca introducir contraseñas hardcodeadas ni secretos fallback.
   - Toda ruta de `/admin` verifica `getCurrentUser()` en servidor (adicional al `middleware.ts`).
   - Todo JSON-LD usa `safeJsonLd()`. Toda URL de mapa pasa por `sanitizeMapEmbedUrl()`. Toda imagen pasa por `detectImageByMagicBytes()`. Todo video pasa por validación real + `ffprobe` + transcodificación `ffmpeg` (≤ 300 MB) con borrado garantizado de temporales.
   - Nunca exponer `date_exceptions.note`, piezas en borrador ni videos privados del LMS sin autorización verificada.
   - Nunca enlazar la ruta del Acceso Directo en navegación pública, footer ni sitemap; mantener `noindex, nofollow` y bloquear rutas reservadas.
4. **Frontend de calidad:**
   - Aplicar las skills instaladas (`design-taste-frontend`, `taste-copywriting`, `unslop`) en toda vista nueva o rediseñada.
   - Respetar tokens de `app/globals.css` (claro/oscuro WCAG AA), móvil 390 px sin desborde horizontal, `prefers-reduced-motion`, cero emojis decorativos ni `<TodoChip>`.
5. **Pruebas y cierre:**
   - Antes de dar por terminada cualquier tarea, ejecutar:
     ```bash
     npm run typecheck
     npm test
     npm run build
     ```
   - Las pruebas deben usar bases y carpetas temporales en `os.tmpdir()`, nunca tocar `data/raiz-viva.db` ni `./storage/`.
   - Actualizar [tasks.md](./specs/001-plataforma-clinica/tasks.md) y [GEMINI.md](./GEMINI.md) al cerrar cada bloque.

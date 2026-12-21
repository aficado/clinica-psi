# Pendientes para la siguiente sesión — Raíz Viva LMS

> Leer este archivo al iniciar la siguiente sesión y ejecutar todos los cambios antes de abrir cualquier nueva funcionalidad.

## Reglas obligatorias (NO suponer nada fuera de lo pedido)
- **No inventar opciones ni toggles que el usuario no haya solicitado.**
- Validar visualmente en navegador real (`1280×800` y `390×844`) cada ajuste antes de darlo por terminado.
- Aplicar `unslop`, `design-taste-frontend` y `taste-copywriting` con criterio real de diseño (no patrones genéricos de IA ni formularios apretados).

## Completados (2026-12-21)

### 1. Modal centrado y profesional para agregar/editar examen — Completado
- `components/admin/LmsCourseEditor.tsx`: reemplazado el drawer lateral por modal centrado (`max-w-3xl`), cabecera/pie fijos, scroll interno fluido, bloqueo de scroll en `body`, cierre con `Escape` y jerarquía limpia por secciones.

### 2. Mínimo 3 opciones al crear pregunta de opción múltiple — Completado
- `components/admin/LmsCourseEditor.tsx`, `lib/lms.ts`, `tests/lms.test.ts`: las preguntas nuevas de tipo `opcion_multiple` inician con 3 opciones, se rellenan a 3 al editar exámenes previos con menos de 3, no se permite eliminar por debajo de 3 y la validación cliente/servidor exige mínimo 3 opciones.

### 3. Quitar el campo confuso "Etiqueta del botón" / "Abrir formulario" — Completado
- `components/admin/LmsCourseEditor.tsx`, `components/lms/ExamRunner.tsx`, `lib/lms.ts`, `lib/actions-lms.ts`: eliminado `externalLabel` de formulario, payloads, validaciones y UI del aula; queda únicamente `externalUrl` con título fijo `"Formulario externo"` y enlace `"Abrir formulario"`.

### 4. Calificación mínima sin flechitas de incremento/decremento — Completado
- `components/admin/LmsCourseEditor.tsx`: campo `type="text" inputMode="numeric" pattern="[0-9]*" maxLength={3}` con `passingScoreText` filtrando solo dígitos `0..100` (permite borrar y escribir sin spinners).

### 5. Eliminar por completo la opción inventada "Aprobación automática al entregar" — Completado
- `components/admin/LmsCourseEditor.tsx`, `lib/lms.ts`, `lib/actions-lms.ts`, `components/lms/ExamRunner.tsx`, `tests/lms.test.ts`: eliminado `autoApproveExternal` de UI, validaciones, lógica de calificación y pruebas. Las preguntas abiertas, archivos y enlaces externos siempre pasan a revisión manual (`pendiente_revision`) en `/admin/lms/entregas`; si la parte de opción múltiple no alcanza la calificación mínima, reprueba al instante.

## Pendientes
- Sin pendientes activos en este momento. Definir siguiente funcionalidad antes de editar código.

## Entorno y Git
- El token de GitHub está guardado localmente en `.env` (`GITHUB_TOKEN`, excluido por `.gitignore`) para reutilización por agentes.
- Repositorio remoto: `https://github.com/aficado/clinica-psi.git` (rama `main`).
- Tras aplicar futuros cambios: ejecutar `npm run typecheck && npm test && npm run build`, comprobar en navegador real, reiniciar en el VPS Linux con `/home/aficado/levan.sh 3000` (no aplica en Windows) y hacer commit + push.

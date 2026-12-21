# Pendientes para la siguiente sesión — Raíz Viva LMS

> Leer este archivo al iniciar la siguiente sesión y ejecutar todos los cambios antes de abrir cualquier nueva funcionalidad.

## Reglas obligatorias (NO suponer nada fuera de lo pedido)
- **No inventar opciones ni toggles que el usuario no haya solicitado.**
- Validar visualmente en navegador real (`1280×800` y `390×844`) cada ajuste antes de darlo por terminado.
- Aplicar `unslop`, `design-taste-frontend` y `taste-copywriting` con criterio real de diseño (no patrones genéricos de IA ni formularios apretados).

## Cambios exactos solicitados en Exámenes (`/admin/lms/cursos/[id]` y `/aula/[courseSlug]`)

### 1. Modal centrado y profesional para agregar/editar examen
- **Archivo principal:** `components/admin/LmsCourseEditor.tsx`
- Cambiar la interfaz de agregar/editar examen de un **drawer lateral** a un **modal centrado** amplio, limpio y profesional (`max-w-3xl` o similar, con buena jerarquía visual, respiración real y scroll interno fluido).
- Mejorar el estilo visual y tipografía general (quitar el aspecto genérico en etiquetas/letras/bloques y darle acabado profesional coherente con la marca).

### 2. Mínimo 3 opciones al crear pregunta de opción múltiple
- **Archivos:** `components/admin/LmsCourseEditor.tsx`, `lib/lms.ts`, `lib/actions-lms.ts`, `tests/lms.test.ts`
- Al añadir una pregunta nueva de tipo `opcion_multiple`, debe iniciar automáticamente con **3 opciones** (no 2).
- El mínimo permitido al editar/eliminar opciones y en la validación backend debe ser **3 opciones**.

### 3. Quitar el campo confuso "Etiqueta del botón" / "Abrir formulario"
- **Archivos:** `components/admin/LmsCourseEditor.tsx`, `components/lms/ExamRunner.tsx`, `lib/actions-lms.ts`
- Eliminar el input de etiqueta editable (`"Abrir formulario"` / `externalLabel`) del formulario de examen.
- Dejar únicamente el campo directo para pegar el **enlace al formulario externo** (`externalUrl`). En el Aula de alumnos mostrar un enlace/botón claro y directo hacia esa URL.

### 4. Calificación mínima sin flechitas de incremento/decremento
- **Archivo:** `components/admin/LmsCourseEditor.tsx`
- El campo de **Calificación mínima (%)** NO debe mostrar ni permitir flechitas (`spinners`) de `input[type="number"]`.
- Debe editarse únicamente borrando y escribiendo el número (por ejemplo `type="text" inputMode="numeric"` filtrando dígitos `0..100`).

### 5. Eliminar por completo la opción inventada "Aprobación automática al entregar"
- **Archivos:** `components/admin/LmsCourseEditor.tsx`, `lib/lms.ts`, `lib/actions-lms.ts`, `components/lms/ExamRunner.tsx`, `tests/lms.test.ts`
- Quitar completamente el checkbox/toggle `autoApproveExternal` / `"Aprobación automática al entregar"` de la UI, validaciones y lógica de calificación.
- Regla real sin suposiciones:
  - Preguntas de **opción múltiple**: se evalúan al instante contra la opción correcta. Si el examen es 100% opción múltiple, aprueba o reprueba al instante según la calificación mínima.
  - Preguntas **abiertas** o entregas de **archivo/enlace externo**: **nunca** se aprueban automáticamente; siempre pasan a revisión manual del docente en `/admin/lms/entregas` (una respuesta abierta no puede evaluarse automáticamente porque puede redactarse de múltiples formas válidas).

## Entorno y Git
- El token de GitHub está guardado localmente en `.env` (`GITHUB_TOKEN`, excluido por `.gitignore`) para reutilización por agentes.
- Repositorio remoto: `https://github.com/aficado/clinica-psi.git` (rama `main`).
- Tras aplicar los cambios de esta lista: ejecutar `npm run typecheck && npm test && npm run build`, comprobar en navegador real, reiniciar con `/home/aficado/levan.sh 3000` y hacer commit + push.

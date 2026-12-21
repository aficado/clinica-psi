# Feature Specification: Plataforma Integral Clínica + Contenido Gratuito + LMS

**Feature Directory**: `specs/001-plataforma-clinica`
**Created**: 2026-12-21
**Status**: Approved (Fase 1 activa · Fase 2 LMS diferida tras validación local de Fase 1)

## Clarifications

### Session 2026-12-21
- Q: Formato y alojamiento de videos (cursos y contenido gratuito)? → A: 100% autohospedados en servidor propio por el momento (sin embeds de YouTube/Vimeo), con tope de 300 MB por video y optimización automática para reproducción fluida en móvil.
- Q: Alcance del LMS? → A: LMS núcleo (cuentas de alumno, cursos → módulos → lecciones, avance por lección). Constancias PDF postergadas para después del MVP del LMS.
- Q: Cobro de cursos? → A: Cobro manual externo; el alumno se registra por su cuenta y el profesional activa sus cursos pagados con 1 clic en el panel administrativo.
- Q: Naturaleza de actividades gratuitas? → A: Videos informativos con rutinas/actividades de bienestar (deportes, yoga, respiraciones, etc.) integrados en la página, sin reservas de eventos presenciales.
- Q: Contenido preventivo? → A: Área pública de información preventiva (artículos y videos) organizada por disciplinas (psicología, medicina china, masajes, nutrición, etc.), administrada por el profesional.
- Q: Qué es el "acceso directo"? → A: Una ruta oculta editable desde el panel (por defecto `/acceso`), no visible en menús, pie de página ni buscadores (`noindex`), sin contraseña, para compartir por enlace directo a clientes con accesos centralizados a citas, servicios, actividades gratuitas, contenido preventivo, contacto y (en Fase 2) aula de alumnos.
- Q: Operación y despliegue? → A: 1 solo profesional/administrador. Validación de varios días en servidor local antes de migrar a un VPS propio con dominio y HTTPS.
- Q: Cumplimiento legal? → A: Aviso visible de que el contenido preventivo y de actividades es informativo y no sustituye diagnóstico médico, más aviso de privacidad actualizado para pacientes y alumnos.
- Q: Estrategia de entrega? → A: Dividida en tareas pequeñas en 2 fases estrictas: Fase 1 (página principal, citas, contenido gratuito y acceso directo oculto) → validación en local → Fase 2 (LMS).

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Agendar y gestionar una cita terapéutica (Priority: P1 · Fase 1 — Base existente)

Un visitante explora las terapias ofrecidas, consulta disponibilidad real y agenda una cita sin crear cuenta; recibe enlace único para consultar, reprogramar o cancelar dentro de la ventana permitida.

**Why this priority**: Es la fuente principal de ingresos inmediatos de la clínica y ya cuenta con implementación base que debe mantenerse estable.

**Independent Test**: Reservar una cita en un horario disponible, verificar que ese horario y su margen de tiempo dejan de aparecer disponibles, reprogramar desde el enlace único y cancelar respetando la política de antelación.

**Acceptance Scenarios**:
1. **Given** un servicio visible y un horario libre dentro de la ventana de agenda, **When** el paciente completa sus datos y confirma, **Then** la cita queda confirmada, bloquea su duración más margen y entrega enlace privado de gestión.
2. **Given** dos intentos simultáneos sobre el mismo horario, **When** ambos confirman, **Then** solo una reserva tiene éxito y la segunda recibe un mensaje claro de horario no disponible.

---

### User Story 2 - Consumir videos gratuitos de actividades de bienestar (Priority: P1 · Fase 1)

Un cliente entra a la sección pública de actividades gratuitas, filtra por tipo de práctica (deportes, yoga, respiraciones, etc.) y reproduce videos informativos directamente desde el sitio en celular o escritorio.

**Why this priority**: Cumple el objetivo del profesional de ofrecer valor gratuito inmediato que atraiga y fidelice clientes.

**Independent Test**: Publicar un video desde administración en la categoría "Respiraciones", abrir la sección pública en móvil, filtrar por categoría y reproducir avanzando en la línea de tiempo sin errores.

**Acceptance Scenarios**:
1. **Given** videos publicados en actividades gratuitas, **When** un visitante abre la sección y selecciona una categoría, **Then** ve solo las actividades activas de esa categoría con título, duración estimada, resumen y reproductor funcional.
2. **Given** cualquier pantalla de actividades gratuitas, **When** el visitante la visualiza, **Then** aparece un aviso claro de carácter informativo que no sustituye atención médica profesional.

---

### User Story 3 - Consultar biblioteca de contenido preventivo (Priority: P1 · Fase 1)

Un visitante navega información preventiva clasificada por disciplina (psicología, medicina china, masajes, nutrición, etc.), leyendo artículos claros o viendo videos educativos publicados por el profesional.

**Why this priority**: Posiciona la autoridad clínica del profesional en múltiples disciplinas y conecta naturalmente con la reserva de citas.

**Independent Test**: Crear un artículo preventivo en "Medicina china" y un video preventivo en "Nutrición", verificar filtrado por disciplina, lectura en móvil y enlace directo para agendar una terapia relacionada.

**Acceptance Scenarios**:
1. **Given** artículos y videos preventivos publicados en varias disciplinas, **When** el visitante filtra por una disciplina, **Then** obtiene solo las piezas de esa disciplina con lectura cómoda y aviso informativo legal visible.
2. **Given** una pieza en estado borrador, **When** un visitante intenta abrir su dirección directa, **Then** el sistema no la expone públicamente (devuelve no encontrado).

---

### User Story 4 - Usar el acceso directo oculto compartido por el profesional (Priority: P1 · Fase 1)

El profesional comparte un enlace directo por WhatsApp a sus clientes; al abrirlo en el celular, el cliente ve un tablero limpio con accesos directos a citas, servicios, actividades gratuitas, biblioteca preventiva, contacto directo y (cuando esté activo) aula de alumnos. Esta página nunca aparece en el menú principal ni en buscadores.

**Why this priority**: Resuelve directamente la petición literal del cliente de tener un punto de entrada centralizado y compartible sin recargar la navegación principal.

**Independent Test**: Abrir la ruta configurada (por defecto `/acceso`) en móvil, comprobar todos los accesos, verificar que no existe enlace hacia ella en el menú principal ni en el mapa del sitio, y confirmar que los encabezados indican no indexación.

**Acceptance Scenarios**:
1. **Given** un visitante en la página principal o cualquier página pública, **When** inspecciona la navegación, pie de página y mapa del sitio, **Then** no existe ningún enlace hacia la ruta del acceso directo.
2. **Given** un cliente que abre el enlace del acceso directo en un teléfono de 390 px, **When** carga la vista, **Then** puede llegar en 1 toque a agendar cita, ver servicios, entrar a actividades gratuitas, leer contenido preventivo o escribir por WhatsApp.
3. **Given** que el profesional cambia el identificador de ruta del acceso directo en su panel, **When** guarda el cambio, **Then** la nueva ruta responde inmediatamente y la anterior deja de responder.

---

### User Story 5 - Administrar contenido gratuito y acceso directo desde un solo panel (Priority: P1 · Fase 1)

El profesional inicia sesión en su panel administrativo y gestiona categorías, sube videos locales (hasta 300 MB), redacta artículos preventivos, publica o oculta contenido, reemplaza o elimina archivos sin dejar basura y copia el enlace del acceso directo.

**Why this priority**: Sin autogestión simple, el sitio depende de un programador para cada video o artículo nuevo.

**Independent Test**: Iniciar sesión como administrador, subir un video real de prueba, editar su título y categoría, ocultarlo (borrador), volverlo a publicar y eliminarlo verificando limpieza del archivo.

**Acceptance Scenarios**:
1. **Given** el profesional autenticado sube un video válido menor o igual a 300 MB, **When** termina la carga y optimización, **Then** el video queda guardado, listo para reproducción rápida y vinculado al contenido.
2. **Given** el profesional sube un archivo inválido (no video real) o mayor a 300 MB, **When** envía el formulario, **Then** el sistema rechaza el archivo con un mensaje claro y no guarda nada en disco.

---

### User Story 6 - Tomar cursos en línea en el LMS núcleo (Priority: P2 · Fase 2 — Posterior a validación local de Fase 1)

Una persona interesada en aprender las prácticas de la clínica crea una cuenta de alumno, solicita acceso a un curso (pagando por fuera), el profesional activa su inscripción con 1 clic, y el alumno accede a módulos y lecciones en video privado registrando su avance.

**Why this priority**: Segunda línea de negocio clave del profesional, dependiente de validar primero estabilidad, video autohospedado y operación en local durante Fase 1.

**Independent Test**: Registrar un alumno, comprobar que NO puede reproducir videos del curso antes de la activación, activarlo desde el panel admin, reproducir lecciones marcando avance hasta 100% y revocar acceso comprobando bloqueo inmediato.

**Acceptance Scenarios**:
1. **Given** un alumno registrado sin inscripción activa en un curso, **When** intenta abrir una lección o solicitar su archivo de video directamente, **Then** el acceso es denegado.
2. **Given** una inscripción activada por el administrador, **When** el alumno completa lecciones, **Then** su porcentaje de avance se guarda de forma persistente y refleja el estado real en su portal.

---

### Edge Cases

- **Video de gran tamaño o conexión lenta en móvil:** Un video mal empaquetado tarda minutos en iniciar; todo video subido debe quedar optimizado para inicio progresivo y búsqueda por rangos de tiempo.
- **Acceso directo con ruta inválida o reservada:** El administrador no puede configurar como ruta del acceso directo una ruta del sistema (`/admin`, `/agendar`, `/servicios`, `/actividades`, `/bienestar`, `/contacto`, `/nosotros`, `/privacidad`, `/api`, `/aula`).
- **Borrado o reemplazo de contenido con video/portada:** Al reemplazar o eliminar un video o imagen asociada, el archivo anterior debe eliminarse físicamente para no agotar el disco.
- **Contenido en borrador o desactivado:** Nunca debe aparecer en listados públicos, filtros, sitemap ni ser accesible por URL directa sin sesión administrativa.
- **Corte de carga o fallo de procesamiento de video:** Si la optimización falla, el archivo temporal se limpia y el contenido no queda publicado con un video roto.
- **Privacidad de pacientes y alumnos:** Ningún dato personal de citas o alumnos se filtra en rutas públicas ni en respuestas de error.

---

## Requirements *(mandatory)*

### Functional Requirements

**Fase 1 — Sitio público, citas, contenido gratuito y acceso directo**
- **FR-001**: El sistema DEBE mantener operativas todas las capacidades vigentes de servicios, agenda real de 1 profesional, autogestión de cita por enlace único, perfil editable y cola de correos.
- **FR-002**: El sistema DEBE ofrecer una sección pública de **Actividades gratuitas** con videos informativos filtrables por categoría (ej. deportes, yoga, respiraciones).
- **FR-003**: El sistema DEBE ofrecer una sección pública de **Contenido preventivo** con artículos y videos filtrables por disciplina (ej. psicología, medicina china, masajes, nutrición).
- **FR-004**: Todo video gratuito DEBE alojarse en el propio servidor tras validación real de formato y límite máximo de 300 MB, quedando optimizado para reproducción progresiva y salto en línea de tiempo en escritorio y móvil.
- **FR-005**: El sistema DEBE incluir un apartado de **Acceso Directo** accesible únicamente por enlace directo, excluido de navegación principal, pie de página, sitemap y motores de búsqueda (`noindex, nofollow`).
- **FR-006**: El administrador DEBE poder editar el identificador de ruta del Acceso Directo (por defecto `/acceso`), rechazando rutas reservadas del sistema, y copiar el enlace listo para compartir.
- **FR-007**: El Acceso Directo DEBE mostrar en una sola vista móvil y escritorio enlaces directos hacia: agendar cita, catálogo de servicios, actividades gratuitas, contenido preventivo, contacto/WhatsApp y (cuando Fase 2 esté activa) acceso a cursos/alumnos.
- **FR-008**: Todas las vistas de actividades gratuitas y contenido preventivo DEBEN mostrar un aviso legal claro indicando que el material es informativo y no sustituye diagnóstico ni tratamiento médico.
- **FR-009**: La página de privacidad DEBE cubrir de forma clara el tratamiento de datos personales de pacientes de terapia y futuros alumnos conforme a la normativa aplicable (LFPDPPP).
- **FR-010**: El panel administrativo DEBE permitir crear, editar, ordenar, publicar/ocultar (borrador) y eliminar categorías y piezas de contenido gratuito (videos y artículos) con portada opcional y borrado físico de medios al reemplazar o eliminar.
- **FR-011**: La página principal DEBE comunicar claramente en pocos segundos los pilares de la clínica (terapias con agenda, actividades gratuitas y biblioteca preventiva) sin exponer el Acceso Directo oculto.

**Fase 2 — LMS núcleo (bloqueado hasta validar Fase 1 en local)**
- **FR-012**: El sistema DEBE permitir el registro y autenticación de cuentas con rol `student`, completamente separadas del rol `admin`.
- **FR-013**: El administrador DEBE poder crear y gestionar cursos, módulos ordenados y lecciones (video autohospedado y texto/recursos de apoyo) en estado borrador o publicado.
- **FR-014**: El alumno DEBE poder ver el catálogo de cursos públicos, solicitar inscripción (flujo de cobro manual externo) y consultar sus cursos activos en un portal propio (`/aula`).
- **FR-015**: El administrador DEBE poder activar o revocar la inscripción de un alumno a un curso con 1 acción desde el panel administrativo.
- **FR-016**: Todo video de una lección del LMS DEBE exigir sesión autenticada e inscripción activa en el curso correspondiente antes de entregar cualquier fragmento de media.
- **FR-017**: El alumno DEBE poder marcar lecciones como completadas y visualizar su porcentaje de avance por curso de forma persistente.
- **FR-018**: Constancias en PDF y pagos automáticos en línea quedan explícitamente **fuera de alcance** de Fase 1 y del MVP de Fase 2 (diferidos a una etapa posterior).

### Key Entities

- **ContentCategory**: Categoría administrable con ámbito (`actividad` o `preventivo`), nombre, slug único, orden y visibilidad.
- **ContentItem**: Pieza gratuita perteneciente a una categoría, con tipo (`actividad_video`, `preventivo_articulo`, `preventivo_video`), título, slug único, resumen, cuerpo de texto (artículos), referencia de video local, imagen de portada opcional, duración en segundos, estado (`borrador` | `publicado`) y orden.
- **MediaAsset**: Archivo de imagen o video almacenado de forma controlada fuera de recursos estáticos públicos, con tipo MIME validado, tamaño, duración (si es video) y estado de procesamiento.
- **SiteProfile (extensión)**: Añade configuración del slug del Acceso Directo oculto (`direct_access_slug`) y visibilidad de bloques en dicho acceso.
- **Course / CourseModule / CourseLesson / Enrollment / LessonProgress *(Fase 2)***: Jerarquía de cursos, inscripciones con estado (`pendiente` | `activa` | `revocada`) y registro de avance por alumno y lección.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un cliente en móvil (390 px) que abre el enlace del Acceso Directo llega a la pantalla de reserva o a un video gratuito en 1 toque y en menos de 2 segundos en red local.
- **SC-002**: Un video subido de hasta 300 MB queda optimizado y comienza a reproducirse en móvil y escritorio con búsqueda funcional en la barra de tiempo sin descargar el archivo completo antes de iniciar.
- **SC-003**: El 100% de las páginas públicas (inicio, servicios, agenda, actividades, preventivo, acceso directo) cargan sin desbordamiento horizontal a 390 px ni errores de consola.
- **SC-004**: El 0% de enlaces públicos o entradas del sitemap exponen la ruta del Acceso Directo oculto y el 0% de piezas en borrador son accesibles por visitantes no autenticados.
- **SC-005**: El profesional puede publicar un nuevo video de actividad o artículo preventivo desde el panel en menos de 3 minutos sin intervención técnica.
- **SC-006 *(Fase 2)***: El 100% de intentos no autorizados de acceder a un video de curso privado (sin sesión o sin inscripción activa) son rechazados.

## Assumptions

- Los usuarios finales acceden principalmente desde teléfonos móviles vía enlaces compartidos por WhatsApp.
- Durante la fase de pruebas iniciales (varios días) la aplicación opera en red local/Tailscale y posteriormente migra a un VPS único con dominio y HTTPS.
- La operación diaria (terapias, contenido y cursos) corresponde a 1 solo administrador/profesional.
- El volumen inicial de alumnos concurrentes reproduciendo video en el VPS será moderado (<15–20 simultáneos); si crece por encima de ese techo, el almacenamiento de video se trasladará a un proveedor externo sin alterar las pantallas ni el modelo de negocio.

# Mapa de impacto — Clínica de bienestar profesional (v2 enfocada)

> **Objetivo central:** Crear una página web para una clínica profesional donde se presenten sus distintos servicios y el equipo pueda **controlar visualmente todo lo que se muestra sin tocar código**.
>
> **Criterio de alcance:** Toda función incluida debe ayudar directamente a que un paciente entienda los servicios y contacte/agende, o a que una persona no técnica controle el sitio sin cometer errores. Todo lo que no aporta valor directo en esta etapa (cursos/LMS, pagos en línea, acortador/QR, biblioteca multimedia separada, moderación aparte de testimonios, roles sin uso) fue retirado del alcance.

---

## 1. Resultados esperados

| # | Resultado esperado | Indicador de éxito |
|---|---|---|
| **R1** | Presentar los servicios y la identidad de la clínica de forma clara y profesional | Visitante entiende qué servicios hay y cómo contactar en < 30 segundos (móvil y escritorio) |
| **R2** | Convertir visitas en citas o mensajes de WhatsApp | Citas registradas sin doble reserva o contacto directo desde cualquier servicio |
| **R3** | Autogestión visual sin código por una persona no técnica | Cambiar textos, fotos, datos de la clínica, servicios o secciones visibles en < 5 minutos sin ayuda técnica y sin riesgo de romper el sitio |

---

## 2. Actores

| Actor | Necesidades principales |
|---|---|
| **Paciente potencial** | Ver servicios claros (descripción, duración, modalidad, precio opcional, foto), conocer a la clínica y agendar o escribir por WhatsApp en pocos toques. |
| **Paciente con cita** | Consultar, cancelar o reprogramar su cita desde su enlace único (`/mi-cita/<token>`) sin llamar. |
| **Administrador (no técnico)** | Editar textos, fotos, paleta, datos de contacto, secciones activas, servicios y agenda desde un panel de 4 pantallas claras, con vista previa inmediata y sin código. |

---

## 3. Mapa de impacto

```mermaid
flowchart TD
    G["Meta: Clínica profesional con servicios claros y control visual sin código"]

    G --> R1["R1: Presentación clara de servicios e identidad"]
    G --> R2["R2: Conversión a cita o WhatsApp"]
    G --> R3["R3: Autogestión visual sin código"]

    A1["Paciente potencial"]
    A2["Paciente con cita"]
    A3["Administrador no técnico"]

    A1 --> T1["Explora portada y catálogo de servicios"]
    A1 --> T2["Agenda en línea o escribe por WhatsApp"]
    T1 --> R1
    T2 --> R2

    A2 --> T3["Revisa, reprograma o cancela con enlace único"]
    T3 --> R2

    A3 --> T4["Controla visualmente portada, secciones, datos, mapa y paleta"]
    A3 --> T5["Administra servicios (texto, orden, visibilidad, foto directa)"]
    A3 --> T6["Gestiona citas, profesionales, horarios y bloqueos en un solo lugar"]
    T4 --> R3
    T5 --> R3
    T6 --> R3
```

---

## 4. Epicas (4 epicas enfocadas)

### E1 — Sitio público y control visual de la clínica
*Impulsa: R1 y R3*

- **E1.1 Portada y secciones controlables:** activar/desactivar secciones de la portada (servicios, sobre nosotros, testimonios, ubicación/mapa, agenda, zona gratuita, blog) desde **Mi sitio** (`/admin/sitio`), reflejándose también en la navegación automáticamente.
- **E1.2 Identidad y datos reales editables sin código:** nombre de la clínica, subtítulo, titular de portada, foto de portada, presentación del equipo, WhatsApp, teléfono, correo, dirección, horarios generales, mapa y redes sociales editables desde el panel.
- **E1.3 Paleta curada accesible (AA):** elegir paletas pre-validadas con vista previa inmediata y soporte de modo claro/oscuro.
- **E1.4 Diseño mobile-first y accesibilidad AA:** contraste ≥ 4.5:1, objetivos táctiles ≥ 44 px, foco visible y aviso de privacidad LFPDPPP (`/privacidad`).

### E2 — Catálogo de servicios administrable (fuente única)
*Impulsa: R1 y R3*

- **E2.1 Catálogo y ficha de servicio:** lista filtrable en `/servicios` y ficha detallada en `/servicios/[slug]` con imagen, descripción, duración, modalidad, precio opcional, FAQ y botón directo a agendar o WhatsApp.
- **E2.2 Gestión visual unificada en `/admin/servicios`:** crear, editar, reordenar (↑/↓), mostrar/ocultar, subir imagen directamente en el servicio y eliminar con "Deshacer", todo en una sola pantalla.

### E3 — Conversión: agenda simple y contacto directo
*Impulsa: R2*

- **E3.1 Reserva en línea sin cuenta (`/agendar`):** flujo de pasos limpio con calendario mensual, anti-doble-reserva garantizada por BD (`ux_appt_slot` + `BEGIN IMMEDIATE`) y fallback claro a WhatsApp si la agenda está desactivada.
- **E3.2 Autogestión del paciente (`/mi-cita/[token]`):** consultar, cancelar o reprogramar según la anticipación configurada.
- **E3.3 Agenda consolidada en `/admin/horarios`:** un solo módulo con pestañas claras para **Citas** (ver, completar, cancelar), **Calendario y bloqueos**, **Profesionales y horarios** (única fuente de verdad) y **Política de citas**.

### E4 — Panel no técnico limpio y base confiable
*Impulsa: R3*

- **E4.1 Panel de 4 entradas claras:** `Inicio`, `Mi sitio`, `Servicios` y `Agenda` (+ `Blog y Gratis` solo si se encienden esas secciones en *Mi sitio*). Dashboard con métricas reales y botón directo "Ver sitio".
- **E4.2 Confiabilidad y seguridad básica:** esquema SQLite reproducible desde cero, `busy_timeout` ante concurrencia, subidas seguras sin XSS (sin SVG ejecutable), sesión firmada con cierre limpio y cero rutas rotas.

---

## 5. Qué se eliminó del alcance (y por qué)

| Retirado | Motivo |
|---|---|
| **Cursos, talleres y área de alumnos (antigua E6)** | Producto independiente (LMS + pagos); distrae de la presentación de servicios clínicos. |
| **Pagos Mercado Pago y Google Calendar** | Alta complejidad operativa innecesaria antes de validar el sitio con clientes reales. |
| **Acortador `/c/<slug>`, QR y gestor `/links` (antigua E7)** | Sin dominio público real no aporta valor operativo. |
| **Biblioteca `/admin/multimedia` separada** | Desconectada de los formularios; las fotos se suben directamente donde se usan (portada, equipo, servicio). |
| **Módulo `/admin/testimonios` separado** | Los testimonios viven como bloque simple dentro de *Mi sitio*, apagable con un clic. |
| **Editor manual del menú (`/admin/menu`)** | Riesgo de romper la navegación; el menú se deriva de las secciones activas. |
| **RBAC multi-rol fantasma (`/admin/usuarios`, rol Asistente, recuperación falsa)** | Pantallas sin uso real en esta etapa; se simplifica a Administrador y Terapeuta funcionales. |
| **Auditoría visible (`/admin/auditoria` 404) y vista anual de 12 meses** | Ruido visual para un usuario no técnico; la auditoría interna permanece en BD. |

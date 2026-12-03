# Backlog enfocado — Clínica de bienestar profesional (v2)

> **Alineado con:** [MAPA_IMPACTO.md](./MAPA_IMPACTO.md) (4 epicas: E1–E4).
> **Principio rector:** Solo trabajo que impacte la presentación profesional de servicios, el control visual sin código o la estabilidad real de la plataforma.

---

## E1 — Sitio público y control visual de la clínica

| ID | Tarea técnica | Prioridad | Estado |
|---|---|---|---|
| **1.01** | Extender `site_settings` en SQLite con identidad editable (nombre, tagline, titular/subtítulo/foto de portada, sobre nosotros, WhatsApp, teléfono, correo, dirección, horario, toggles de secciones y testimonios simples) | P0 | Hecho |
| **1.02** | Crear módulo **Mi sitio** (`/admin/sitio`) con 4 pestañas visuales: Secciones (interruptores con vista previa), Portada y Paleta (presets AA + foto directa), Nosotros y Testimonios, Contacto/Mapa/Redes | P0 | Hecho |
| **1.03** | Conectar `Header`, `Footer`, `WhatsAppFloat`, portada (`/`), `/nosotros` y `/contacto` a la configuración viva de BD (eliminar textos/datos hardcodeados en `lib/data.ts`) | P0 | Hecho |
| **1.04** | Derivar navegación pública automáticamente de las secciones encendidas (sin Cursos ni enlaces muertos) | P0 | Hecho |
| **1.05** | Mantener accesibilidad WCAG 2.2 AA en modo claro y oscuro, `<head>` válido y `suppressHydrationWarning` en `app/layout.tsx` | P0 | Hecho |
| **1.06** | Optimizar portada (`/`) con muestra `pinned` GSAP fluida en PC y móvil (2 segmentos × 3 tarjetas: Psicología y Masajes), sin Three.js ni cuellos de botella de scroll | P0 | Hecho |

## E2 — Catálogo de servicios administrable

| ID | Tarea técnica | Prioridad | Estado |
|---|---|---|---|
| **2.01** | Añadir campo `image` (foto) y `price` (precio opcional) a `services` y mostrarlos en `ServiceCard` y `/servicios/[slug]` | P0 | Hecho |
| **2.02** | Convertir `/admin/servicios` en el CRUD visual completo (crear, editar, foto directa con subida inline, reordenar ↑/↓, ocultar/mostrar y borrar con Deshacer) | P0 | Hecho |
| **2.03** | Corregir colisión de clave primaria tras borrado blando al recrear un servicio/artículo/recurso con slug previo | P0 | Hecho |

## E3 — Agenda simple y contacto directo

| ID | Tarea técnica | Prioridad | Estado |
|---|---|---|---|
| **3.01** | Consolidar `/admin/horarios` en un único módulo con pestañas: **Citas** (ver, completar, cancelar), **Calendario y bloqueos**, **Profesionales y horarios** y **Política de citas** | P0 | Hecho |
| **3.02** | Corregir bugs críticos de agenda: `CREATE` antes de `ALTER` en `lib/db.ts`, 12 parámetros en `seedProfessionalsIfEmpty`, desactivación de días quitados en `upsertRulesForPro`, prioridad de bloqueos completos sobre parciales en `lib/schedule.ts` y profesional histórico en `rowToView` | P0 | Hecho |
| **3.03** | Corregir pantalla en blanco en paso 4 de `BookingFlow` cuando un horario se ocupa al confirmar, etiquetas dinámicas de días y botón WhatsApp cuando la agenda está apagada | P0 | Hecho |

## E4 — Panel no técnico limpio y base confiable

| ID | Tarea técnica | Prioridad | Estado |
|---|---|---|---|
| **4.01** | Reducir sidebar del panel a 4 ítems principales (`Inicio`, `Mi sitio`, `Servicios`, `Agenda`) + `Blog y Gratis` solo si esas secciones están encendidas | P0 | Hecho |
| **4.02** | Rehacer Dashboard (`/admin`) con métricas reales, accesos válidos por rol y botón "Ver sitio"; retirar tarjeta rota `/admin/auditoria`, ítem `"Próximamente"` y recuperación falsa | P0 | Hecho |
| **4.03** | Endurecer seguridad base: `PRAGMA busy_timeout = 5000`, rechazar SVG ejecutable en subidas, `X-Content-Type-Options: nosniff` en `/uploads/[name]`, RBAC en `listMedia`, corregir `i.ytimg.com` en `next.config.ts`, `lg:pl-64` en `AdminLayout` y `clearStoredSession()` antes de `signOut()` | P0 | Hecho |
| **4.04** | Retirar módulos/rutas que no aportan valor en esta etapa (`/admin/multimedia`, `/admin/enlaces`, `/admin/testimonios`, `/admin/menu`, `/admin/ajustes`, `/admin/profesionales`, `/admin/login/[action]`, pestaña Cursos) | P0 | Hecho |

---

## Siguiente etapa (solo al pasar a dominio público real)
- Configurar dominio propio + HTTPS (`SITE_BASE_URL`) y activar envíos de correo con Resend (`scripts/process-notifications.mjs`).
- Sustituir credenciales demo por gestión real de usuarios en BD.
- Medición con Lighthouse ≥ 90 y analítica sin cookies si se requiere.

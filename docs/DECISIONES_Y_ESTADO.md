# Decisiones, Herramientas y Estado del Proyecto — Clínica de Bienestar (`r4-b`)

> **Última actualización:** 2026-12-03
> **Rama activa:** `r4-b` (repositorio `https://github.com/aficado/clinica-psi.git`; rama principal `main` sin fusionar todavía)
> **Objetivo del proyecto:** Construir el sitio web de una clínica profesional para presentar sus servicios de forma clara y atractiva, permitiendo que una persona no técnica controle el contenido visual, los servicios y la agenda sin tocar código.

---

## 1. Estado actual del proyecto

| Aspecto | Estado actual |
|---|---|
| **Build de producción (`npm run build`)** | Verde (`0` errores de TypeScript, `0` errores/advertencias de consola en Playwright) |
| **Peso de portada (`/`)** | `50.3 kB` propios / `160 kB` First Load JS (se redujo ~137 kB tras retirar Three.js y limpiar portada) |
| **Portada (`/`)** | Enfocada y ligera: **Hero editorial** → **Muestra `pinned` GSAP (2 segmentos × 3 tarjetas: Terapia psicológica y Masajes terapéuticos, funcional en PC y móvil)** → **Acerca de nosotros** → **Ubicación/Contacto y CTA** |
| **Catálogo completo y rutas secundarias** | `/servicios` (12 servicios reales, 3 por especialidad), `/servicios/[slug]`, `/agendar`, `/mi-cita/[token]`, `/nosotros`, `/contacto`, `/privacidad`, más `/gratis` y `/aprende` opcionales |
| **Panel de administración (`/admin`)** | Simplificado a **4 secciones principales**: `Inicio`, `Mi sitio` (`/admin/sitio`), `Servicios` (`/admin/servicios`) y `Agenda` (`/admin/horarios`), más `Blog y Gratis` solo si se activan en *Mi sitio* |
| **Persistencia local** | SQLite nativa (`node:sqlite`, `data/clinica-bienestar.db`, ignorada en Git) sembrada automáticamente desde `lib/data.ts`; fotos subidas en runtime (`public/uploads/rv-*`) ignoradas en Git |
| **Modo claro / oscuro y accesibilidad** | Soporte completo Light + Dark con contraste WCAG AA verificado y `0` desbordamiento horizontal en PC (`1280×720`) y móvil (`390×844`) |

### Cómo continuar el trabajo en otra PC (en la misma rama `r4-b`)
```bash
git clone -b r4-b https://github.com/aficado/clinica-psi.git
cd clinica-psi
npm install
npm run dev
```

---

## 2. Tecnologías utilizadas

| Capa | Tecnología | Uso concreto |
|---|---|---|
| **Framework** | Next.js `15.5` (App Router) + React `19.1` | Renderizado servidor (`force-dynamic` en páginas con datos vivos de SQLite), Server Actions y rutas API |
| **Lenguaje** | TypeScript `5.8` | Tipado estricto de contenido, agenda, visual config y acciones |
| **Estilos** | Tailwind CSS `v4.1` + tokens CSS (`app/globals.css`) | Sistema visual adaptable en vivo desde `/admin/sitio` y modo oscuro AA |
| **Animaciones** | GSAP `3.15` (`ScrollTrigger`) | Reveal de portada, muestra `pinned` cinética de 2 segmentos × 3 tarjetas (PC + móvil), revelados al scroll y botones magnéticos |
| **Base de datos** | `node:sqlite` (Node 22 nativa) | Almacenamiento local sin dependencias nativas externas, con `PRAGMA busy_timeout = 5000` y bloqueo anti-doble-reserva (`ux_appt_slot` + `BEGIN IMMEDIATE`) |
| **Utilidades** | `qrcode` | Generación auxiliar en rutas existentes |
| **Verificación** | Playwright MCP + `tsc --noEmit` + `next build` | Validación real en navegador (PC y móvil), capturas visuales y conteo de errores de consola |

---

## 3. Skills y servidores MCP instalados

### Skills instaladas
| Skill | Ubicación | Propósito |
|---|---|---|
| **`frontend-design`** (`anthropics/skills`) | Global (`~/.agents/skills/frontend-design`) | Dirección estética editorial, tipografía, jerarquía visual y evitar diseños genéricos |
| **`ui-ux-pro-max`** (`nextlevelbuilder/ui-ux-pro-max-skill`) | Global (`~/.agents/skills/ui-ux-pro-max`) | Guía consultable de paletas, tipografías, patrones UX, accesibilidad y buenas prácticas GSAP |
| **`spec-kit`** (`github/spec-kit` / `specify-cli`) | Proyecto (`.specify/` y `.agents/skills/speckit-*`) | Gobernanza de especificación, planificación y constitución del proyecto (`.specify/memory/constitution.md`) |

### Servidores MCP instalados (`~/.gemini/config/mcp_config.json`)
| Servidor MCP | Configuración clave | Propósito |
|---|---|---|
| **`context7`** | Estándar | Consulta actualizada de documentación de librerías y frameworks |
| **`playwright`** | `--headless`, `--no-sandbox` | Navegación real, inspección de DOM/estilos, pruebas de scroll `pinned`, verificación en escritorio/móvil y capturas |
| **`chrome-devtools`** | `--headless`, `--chrome-arg=--no-sandbox` | Depuración avanzada de consola, red, rendimiento y CSS en Chromium |

---

## 4. Qué se quitó, qué se añadió y por qué

### Qué se añadió (y por qué)
| Añadido | Archivo(s) principal(es) | Motivo |
|---|---|---|
| **Control visual unificado `Mi sitio`** | `app/admin/sitio/page.tsx`, `components/admin/SiteVisualEditor.tsx`, `lib/site-visual-core.ts` | Permite a una persona no técnica editar nombre, titular, fotos, paleta AA, datos de contacto, mapa y prender/apagar secciones sin tocar código |
| **Gestión visual directa de servicios + foto inline** | `app/admin/servicios/page.tsx`, `components/admin/ServicesManager.tsx`, `components/admin/InlineImageField.tsx` | Crear, editar, reordenar, mostrar/ocultar y subir foto directamente dentro de cada servicio (en lugar de ir a una biblioteca aparte) |
| **Agenda consolidada en pestañas** | `app/admin/horarios/page.tsx`, `components/admin/AgendaHub.tsx` | Unifica Citas, Calendario/Bloqueos, Profesionales/Horarios y Políticas en un solo lugar coherente |
| **3 servicios reales por cada especialidad (12 total)** | `lib/data.ts` + SQLite | Garantiza catálogo rico y agendable para Psicología (3), Masajes (3), Medicina china (3) y Nutrición (3) |
| **Muestra `pinned` GSAP fluida (PC y móvil)** | `components/PinnedServicesShowcase.tsx` | Muestra 2 segmentos × 3 tarjetas (*Terapia psicológica* y *Masajes terapéuticos*) con deslizamiento cinético en GPU al scrollear, sin obligar al usuario a dar clics en filtros |
| **Orquestador GSAP ligero y barra de progreso sin re-renders** | `components/HomeMotionOrchestrator.tsx`, `components/ScrollProgress.tsx` | Animaciones limpias en GPU (`transform` + `opacity`) y progreso de lectura sin causar reflujos ni lag |
| **Endurecimiento técnico y correcciones de bugs** | `lib/db.ts`, `lib/schedule.ts`, `components/BookingFlow.tsx`, `app/api/media/upload/route.ts`, `app/uploads/[name]/route.ts`, `app/layout.tsx` | Se corrigieron errores de inicialización SQLite, bloqueo de días, paso 4 en blanco en reservas concurrentes, bloqueo de SVG ejecutable (XSS), cabecera `nosniff` y favicon 404 |
| **Regla `.gitignore` para subidas locales** | `.gitignore` | Excluye `public/uploads/rv-*` para no versionar imágenes de prueba locales en Git |

### Qué se quitó (y por qué)
| Quitado | Motivo |
|---|---|
| **Three.js (`HeroThreeCanvas.tsx`, `three`, `@types/three`)** | Añadía ~137 kB al bundle inicial y carga WebGL innecesaria; además una geometría 3D abstracta no encajaba con la identidad tranquila y profesional de una clínica |
| **Segundo `pinned` (`PinnedCareJourney.tsx`)** | Alargaba la página sin justificar un segundo bloqueo de scroll; un único `pinned` enfocado en servicios es más claro y ágil |
| **Filtro manual de categorías en portada (`HomeServicesShowcase.tsx`)** | Obligaba al visitante a pulsar pestañas en inicio; se sustituyó por la muestra `pinned` de 2 segmentos y enlace a `/servicios` para ver el catálogo completo |
| **Bloques de `Gratis`, `Artículos` y `Testimonios` en `/` (portada)** | Recargaban la página principal; se dejó la portada enfocada en propuesta de valor, muestra de servicios, *Acerca de nosotros* y contacto/ubicación |
| **Rutas y pantallas admin redundantes** (`/admin/multimedia`, `/admin/enlaces`, `/admin/login/[action]`, pestaña de Cursos, enlaces rotos a `/admin/auditoria`) | Generaban confusión a usuarios no técnicos y duplicaban funciones que no aportan valor en etapa de pruebas |
| **Cuellos de botella de rendimiento CSS/JS** (`scroll-behavior: smooth` global, `blur-3xl`, `backdrop-blur` en capas fijadas, `setState` durante scroll, `transition: transform` sobre tarjetas GSAP) | Eran la causa directa del lag en escritorio y de la falta de fluidez en móvil; eliminarlos dejó las animaciones suaves a 60 fps |

---

## 5. Decisiones clave de diseño y arquitectura

1. **Una sola fuente de verdad visual:** Todo texto principal, fotos de portada/equipo, datos de contacto, paleta y toggles viven en `site_settings` (`getSiteVisualConfig()`) y se reflejan automáticamente en `Header`, `Footer`, `WhatsAppFloat`, portada, `/nosotros` y `/contacto`.
2. **Animaciones `pinned` 100% en compositor GPU (0 `setState` en scroll):** Ambos segmentos (Psicología y Masajes) permanecen montados en el DOM y una única línea de tiempo GSAP (`scrub`) anima únicamente `xPercent`, `y`, `rotation`, `scale` y `autoAlpha`. Esto elimina tirones y hace que la transición tenga movimiento físico real y funcione tanto en PC como en teléfono móvil.
3. **Referencia visual editorial (`tasteskill.dev` adaptada a clínica):** Se tomó la disciplina de atmósferas limpias con gradientes puros (sin WebGL pesado ni blur costoso), encuadres arquitectónicos finos, tipografía clara y transiciones con intención, adaptándolo a una paleta cálida y serena de salud (salvia, arena y terracota).
4. **Rama de trabajo separada (`r4-b`):** Todos los cambios se versionan en `r4-b` hasta validación final antes de fusionar a `main`.

---

## 6. Matriz de valor (qué aporta valor hoy vs. qué no)

### Lo que SÍ aporta valor en esta etapa
- **Portada rápida, intuitiva y memorable:** Hero claro + muestra `pinned` fluida (Psicología y Masajes, 3 tarjetas cada uno) + *Acerca de nosotros* + ubicación/contacto.
- **Control visual sin código (`/admin/sitio`):** Editar identidad, fotos, textos, paleta accesible y secciones visibles en minutos.
- **Catálogo real de servicios (`/admin/servicios` y `/servicios`):** Información clara (duración, modalidad, enfoque, foto, precio opcional) conectada directo a reserva o WhatsApp.
- **Agenda confiable sin cuentas (`/agendar`, `/mi-cita/[token]`, `/admin/horarios`):** Evita dobles reservas desde SQLite y concentra horarios, citas y bloqueos en una sola vista.
- **Rendimiento real en PC y móvil:** Carga ligera (`160 kB` First Load JS), sin lag de scroll y legible en pantallas de 390 px.

### Lo que NO aporta valor en esta etapa (pospuesto o descartado)
- **Efectos 3D pesados (Three.js/WebGL)** sin relación directa con el servicio clínico.
- **Módulos de producto secundarios** antes de validar pacientes reales: LMS/cursos, pagos en línea (Mercado Pago), acortador de enlaces/QR (`/c/<slug>`, `/links`), sincronización con Google Calendar.
- **Pantallas administrativas fragmentadas:** Biblioteca multimedia independiente, moderación separada de testimonios, pantallas duplicadas de profesionales/menú/ajustes o flujos demo falsos (recuperación de contraseña simulada).
- **Saturar la portada (`/`)** con recursos gratuitos, blog completo y múltiples secciones `pinned` extensas.

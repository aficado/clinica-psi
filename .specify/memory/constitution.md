# Clínica Bienestar (Raíz Viva) — Constitución del Proyecto

## Principios Fundamentales

### I. Valor primero, cero relleno
Cada módulo, pantalla y botón debe servir directamente a presentar los servicios de la clínica, facilitar el contacto/reserva o dar control visual real sin código. No se incluyen módulos "Próximamente", métricas falsas ni herramientas desconectadas de la web pública.

### II. Control visual no técnico (una sola fuente de verdad)
Toda información visible para el paciente (identidad, portada, secciones activas, servicios con foto, datos de contacto, mapa y agenda) debe editarse desde un único lugar en el panel administrativo, con vista previa inmediata y sin necesidad de tocar código ni duplicar formularios.

### III. Diseño sereno, editorial y accesible (WCAG 2.2 AA)
La interfaz pública y administrativa sigue estándares de claridad visual: contraste AA verificado en modo claro y oscuro, objetivos táctiles ≥ 44 px, etiquetas visibles en todos los formularios, voz activa en botones y mensajes de error accionables.

### IV. Integridad de datos y seguridad base
Toda mutación pasa por server actions con validación de sesión y permisos en servidor. La base de datos SQLite (`node:sqlite`) debe inicializarse limpiamente desde cero, operar con `WAL` y `busy_timeout`, garantizar cero dobles reservas por índice único parcial (`ux_appt_slot`) y validar archivos subidos sin permitir SVG ejecutables.

## Gobernanza

Esta constitución rige las decisiones de diseño, alcance y código del proyecto. Cualquier nueva funcionalidad propuesta debe justificar qué resultado del Mapa de Impacto impulsa antes de añadir complejidad al panel.

**Versión**: 1.0.0 | **Ratificada**: 2026-12-02 | **Última actualización**: 2026-12-02

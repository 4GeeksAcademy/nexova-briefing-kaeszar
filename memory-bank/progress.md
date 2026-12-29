# Progress — Nexova Solutions

## Estado Actual

Fase de **desarrollo inicial**. Se ha establecido la estructura del monorepo, el sistema de reglas/skills para agentes, y el sitio web público corporativo.

## Hitos Completados

- [x] Estructura base del monorepo (carpetas y READMEs)
- [x] `memory-bank/` inicializado con contexto de Nexova
- [x] `AGENTS.md` — protocolo de agente creado (lectura contexto, flujo commit, archivos protegidos)
- [x] `.agents/rules/context-loading.md` — regla always-active de carga de contexto
- [x] `.agents/skills/candidate-screening/SKILL.md` — skill de screening de candidatos
- [x] `uis/website/` — Web corporativa Next.js con 8 componentes reutilizables
- [x] `services/api/` — FastAPI backend con endpoints de departamentos y KPIs
- [x] `uis/backoffice/` — Panel interno con dashboard, departamentos y KPIs

## Hitos Pendientes

- [ ] `CONTEXT.md` — copiar briefing de Nexova como fuente de verdad del dominio
- [ ] `agents/` — Primer agente de producto (soporte o selección)
- [ ] `data/` — Estructura de datos y primer dataset de ejemplo
- [ ] Infraestructura de telemetría y logging
- [ ] Conexión backoffice ↔ API (fetch a services/api/)

## Notas y Decisiones Recientes

- **2026-09-21:** Se creó `uis/website/` con Next.js 15, Tailwind CSS v4, App Router. 8 componentes reutilizables: Header, Hero, ServiceCard, Services, Stats, About, CTA, Footer. Identidad visual: Navy (#1a3a8a) + Teal (#0d9488). Ruta `/` renderiza landing page corporativa alineada con briefing Nexova.
- **2026-09-21:** Se creó la estructura `.agents/` con regla de context-loading y skill de candidate-screening. La skill está alineada con el departamento de Operaciones de Selección (principal fuente de ingresos de Nexova).
- **Decisión:** Se prioriza la automatización de screening de candidatos porque impacta a 40 consultores y es el core business.
- **Decisión:** El sistema de reglas usa frontmatter YAML con 3 alcances: `always-active`, `file-pattern`, `on-demand`.
- **Decisión:** Se usa Next.js App Router para el frontend (moderno, SSR/SSG, good para corporate sites).
- **2026-09-21:** Se creó `services/api/` con FastAPI. Endpoints: `/api/v1/departments/`, `/api/v1/departments/{id}`, `/api/v1/kpis/`, `/api/v1/kpis/staff`, `/api/v1/kpis/revenue`. Datos hardcodeados del briefing (7 departamentos con heads, pain points, needs).
- **2026-09-21:** Se creó `uis/backoffice/` con Next.js 15. Layout con sidebar de navegación. 3 páginas: Dashboard (KPIs + distribución de personal + directores), Departamentos (cards con pain points), KPIs (métricas por categoría). Mismo sistema de diseño que website (Navy + Teal). Puerto 3001.

## Seguimiento — Backoffice de inventario

**2026-12-29:** Las cuatro vistas y el cliente de inventario están implementados en `feat/backoffice-inventory`, pero no se ha verificado su integración completa. El backend de inventario está en `feat/inventory-sqlmodel-supabase`, todavía en revisión y sin fusionar.

Pendiente cuando el backend esté disponible:

- [ ] Integrar el backend aprobado y comprobar su configuración y conexión con el Backoffice. En la revisión, el backend local devolvía 404 en las rutas de inventario y el proxy del Backoffice devolvía 500 incluso para `/api/backend/health`; revisar `API_INTERNAL_URL` y la conectividad.
- [ ] Revisar la protección del backend: en la rama en revisión, las lecturas de productos e historial no exigían autenticación. La protección de las páginas no sustituye la de la API.
- [ ] Probar las cuatro vistas con datos reales y verificar el token Bearer, la redirección al login y los estados de carga, vacío y error.
- [ ] Verificar el stock y sus indicadores; registrar una entrada y comprobar que limpia el formulario y muestra confirmación.
- [ ] Verificar que la salida actualiza el stock al seleccionar otro producto, advierte si se supera y muestra junto a la cantidad el mensaje de un 400. La rama backend devuelve actualmente ese mensaje en inglés.
- [ ] Comprobar el historial completo: producto, cantidad, tipo, fecha y `user_uuid`, sin acciones de edición ni borrado.
- [ ] Confirmar el alcance de la regla «sin `fetch` directo»: inventario utiliza su cliente dedicado, pero login y registro aún usan `fetch` directamente.
- [ ] Ejecutar comprobación de TypeScript y pruebas pertinentes cuando estén disponibles: el acceso al compilador fue bloqueado por la política de exclusión de la organización.

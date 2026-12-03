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

- [ ] `agents/` — Primer agente de producto (soporte o selección)
- [ ] `data/` — Estructura de datos y primer dataset de ejemplo
- [ ] Infraestructura de telemetría y logging
- [ ] Conexión backoffice ↔ API (fetch a services/api/)

## Feature 1 — Modelo de Usuario y CRUD ✅

- [x] Modelo `User` con `UserRole` enum (admin/manager/user)
- [x] TinyDB storage: tablas `users` y `profiles` en `auth.json`
- [x] Password hashing con bcrypt via libpass (importado como `passlib`)
- [x] CRUD service layer (create, read, update, delete, get-by-email)
- [x] CRUD REST router: `POST /users/`, `GET /users/`, `GET /users/{id}`, `PUT /users/{id}`, `DELETE /users/{id}`
- [x] Profile vinculado al crear usuario (name, phone, address opcionales)
- [x] Rutas protegidas con permisos (self/admin)

## Feature 2 — Modelo de Proveedores ✅

- [x] `suppliers.json` con datos semilla de 4 proveedores
- [x] Endpoints: `GET /suppliers/`, `GET /suppliers/{id}`, `GET /suppliers/{id}/performance`
- [x] DB sqlite con `suppliers` y `performance_records`

## Feature 3 — Endpoints de Autenticación ✅

- [x] `POST /auth/login` — valida email+password, devuelve JWT (Bearer)
- [x] `GET /auth/me` — protegida, devuelve email+role+profile vinculado
- [x] Manejo de errores: 401 para credenciales inválidas, token ausente o inválido

## Feature 4 — Token JWT y Dependencia get_current_user ✅

- [x] `auth/jwt.py` — `create_access_token()` y `decode_access_token()` con HS256
- [x] `auth/dependencies.py` — `get_current_user` extrae Bearer token, decodifica JWT, recupera usuario, lanza 401 si algo falla
- [x] `RoleChecker` — dependencia factory para permisos por rol (jerarquía user < manager < admin)
- [x] Expiración configurable vía `ACCESS_TOKEN_EXPIRE_MINUTES` (default 60)
- [x] Clave de firma en `.env` (`SECRET_KEY`), nunca hardcodeada

## Feature 5 — Protección de Rutas ✅

- [x] `POST /users/` público (registro), resto de `/users` protegido con `get_current_user`
- [x] `GET /auth/me` protegido con `get_current_user`
- [x] Suppliers (5 endpoints): GET, GET/{id}, POST, PATCH/rate, PATCH/status protegidos
- [x] Suppliers PATCH/rate y PATCH/status requieren `RoleChecker(UserRole.MANAGER)`
- [x] Suppliers DELETE requiere `RoleChecker(UserRole.ADMIN)`
- [x] Incidents (2 endpoints): POST/analyze y GET/results/export protegidos
- [x] Departments (2 endpoints): GET y GET/{id} protegidos
- [x] KPIs (3 endpoints): GET, GET/staff, GET/revenue protegidos
- [x] 401 para solicitudes no autenticadas, 403 para permisos insuficientes

## Notas y Decisiones Recientes

- **2026-09-21:** Se creó `uis/website/` con Next.js 15, Tailwind CSS v4, App Router. 8 componentes reutilizables: Header, Hero, ServiceCard, Services, Stats, About, CTA, Footer. Identidad visual: Navy (#1a3a8a) + Teal (#0d9488). Ruta `/` renderiza landing page corporativa alineada con briefing Nexova.
- **2026-09-21:** Se creó la estructura `.agents/` con regla de context-loading y skill de candidate-screening. La skill está alineada con el departamento de Operaciones de Selección (principal fuente de ingresos de Nexova).
- **Decisión:** Se prioriza la automatización de screening de candidatos porque impacta a 40 consultores y es el core business.
- **Decisión:** El sistema de reglas usa frontmatter YAML con 3 alcances: `always-active`, `file-pattern`, `on-demand`.
- **Decisión:** Se usa Next.js App Router para el frontend (moderno, SSR/SSG, good para corporate sites).
- **2026-09-21:** Se creó `services/api/` con FastAPI. Endpoints: `/api/v1/departments/`, `/api/v1/departments/{id}`, `/api/v1/kpis/`, `/api/v1/kpis/staff`, `/api/v1/kpis/revenue`. Datos hardcodeados del briefing (7 departamentos con heads, pain points, needs).
- **2026-09-21:** Se creó `uis/backoffice/` con Next.js 15. Layout con sidebar de navegación. 3 páginas: Dashboard (KPIs + distribución de personal + directores), Departamentos (cards con pain points), KPIs (métricas por categoría). Mismo sistema de diseño que website (Navy + Teal). Puerto 3001.
- **2026-12-03:** Features de autenticación completadas: User CRUD, auth endpoints (login/me), JWT con HS256, dependencia get_current_user, RoleChecker, bcrypt via libpass, TinyDB auth.json, configuración vía .env.

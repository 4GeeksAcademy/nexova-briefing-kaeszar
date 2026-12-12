# `uis/backoffice/` — Panel Interno Nexova Solutions

Aplicación interna de gestión para el equipo de Nexova. Incluye vistas informativas de departamentos y KPIs, incidencias y un directorio de proveedores conectado a la API.

## Tech Stack

- **Framework:** Next.js 15 (App Router)
- **Language:** TypeScript
- **UI:** Tailwind CSS v4
- **Runtime:** React 19
- **Puerto:** 3001 (para no conflicto con website en 3000)

## Estructura

```
uis/backoffice/
├── src/
│   └── app/
│       ├── globals.css      # Tailwind v4 + tokens de Nexova
│       ├── layout.tsx       # Layout con sidebar (navegación interna)
│       ├── page.tsx         # Dashboard principal con KPIs
│       ├── suppliers/
│       │   └── page.tsx     # Directorio, filtros y gestión de proveedores
│       ├── departments/
│       │   └── page.tsx     # Lista de departamentos
│       └── kpis/
│           └── page.tsx     # KPIs detallados
├── package.json
├── tsconfig.json
├── next.config.ts
└── README.md
```

## Ejecutar las interfaces

Ejecuta cada servicio en una terminal independiente, desde la raíz del repositorio. La API es necesaria para login/registro, perfil, incidencias y proveedores; website, backoffice y tracker son procesos Next.js separados.

| Interfaz/servicio       | Comandos desde la raíz                                                                                        | URL local                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| API Nexova (FastAPI)    | `cd services/api`<br>`uv sync` (primera vez)<br>`uv run uvicorn main:app --reload --host 0.0.0.0 --port 8000` | API: `http://localhost:8000`<br>Swagger: `http://localhost:8000/docs` |
| Website público         | `cd uis/website`<br>`npm install` (primera vez)<br>`npm run dev -- --port 3002`                               | `http://localhost:3002`                                               |
| Backoffice              | `cd uis/backoffice`<br>`npm install` (primera vez)<br>`npm run dev`                                           | `http://localhost:3001`                                               |
| Talent Pipeline Tracker | `cd uis/talent-pipeline-tracker`<br>`npm install` (primera vez)<br>`npm run dev`                              | `http://localhost:3000`                                               |

El puerto 3002 para el website permite ejecutar las tres interfaces en paralelo; el Tracker usa el puerto 3000 y el Backoffice el 3001.

### URL de autenticación y perfil

En entorno local, Backoffice y Tracker usan por defecto `http://localhost:8000` para los endpoints Nexova. Si la API está en otra dirección, establece `NEXT_PUBLIC_NEXOVA_API_URL` antes de iniciar cada frontend (o en su `.env.local`) y permite el origen del frontend mediante `CORS_ORIGINS` en la API. Reinicia los procesos después de cambiar estas variables.

```bash
# Ejemplo desde la carpeta del frontend
NEXT_PUBLIC_NEXOVA_API_URL="https://<host-de-la-api>" npm run dev
```

## Directorio de proveedores

En la navegación lateral, abre **Proveedores** (`/suppliers`). La página permite:

- Consultar proveedores con país, categorías, tarifa mensual y estado.
- Filtrar por país o categoría; la lista se actualiza sin recargar la página.
- Registrar proveedores. El país determina la moneda (Spain → EUR, USA → USD); se requiere nombre, país, categoría y tarifa positiva.
- Editar la tarifa mensual y activar o suspender registros.

Los datos se solicitan a `GET /api/v1/suppliers/`. El backend devuelve errores de validación y la interfaz los muestra en la página. La API debe estar ejecutándose para que estas funciones estén disponibles.

### URL de la API

Por defecto, el navegador de la interfaz usa `http://localhost:8000/api/v1`. Si la API tiene otra dirección —por ejemplo, un puerto reenviado en Codespaces— define `NEXT_PUBLIC_API_URL` **antes de iniciar Next.js**, con el origen y prefijo API, pero sin `/suppliers/` al final:

```bash
NEXT_PUBLIC_API_URL="https://<url-reenviada-de-la-api>/api/v1" npm run dev
```

Configura también el backend para permitir mediante `CORS_ORIGINS` el origen desde el que se abre el backoffice. Consulta `services/api/README.md` para iniciar la API, cargar proveedores iniciales y conocer los endpoints.

## Otras páginas

Los datos de departamentos y KPIs continúan definidos localmente en sus páginas; el directorio de proveedores es la vista conectada a la API.

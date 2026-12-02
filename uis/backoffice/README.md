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

## Cómo ejecutar

```bash
cd uis/backoffice
npm install
npm run dev
```

Abre `http://localhost:3001`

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

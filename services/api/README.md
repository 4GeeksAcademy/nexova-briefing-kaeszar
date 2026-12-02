# `services/api/` — API Centralizada Nexova Solutions

Backend FastAPI que expone datos de la empresa para dashboards, agentes y automatizaciones.

## Tech Stack

- **Framework:** FastAPI (Python 3.11+)
- **Server:** Uvicorn
- **Docs:** Swagger UI en `/docs`

## Endpoints

| Método | Ruta                            | Descripción                                              |
| ------ | ------------------------------- | -------------------------------------------------------- |
| GET    | `/`                             | Health check general                                     |
| GET    | `/health`                       | Health check                                             |
| GET    | `/api/v1/departments/`          | Lista todos los departamentos con métricas y necesidades |
| GET    | `/api/v1/departments/{id}`      | Detalle de un departamento específico                    |
| GET    | `/api/v1/kpis/`                 | KPIs generales de la empresa                             |
| GET    | `/api/v1/kpis/staff`            | Distribución de personal por departamento                |
| GET    | `/api/v1/kpis/revenue`          | Métricas de facturación                                  |
| POST   | `/api/incidents/analyze`        | Valida un CSV multipart y devuelve métricas agregadas    |
| GET    | `/api/incidents/results/export` | Descarga los agregados del último análisis               |

### Directorio de proveedores

Los endpoints del directorio usan el prefijo `/api/v1/suppliers/`:

| Método | Ruta                                     | Descripción                                                                    |
| ------ | ---------------------------------------- | ------------------------------------------------------------------------------ |
| POST   | `/api/v1/suppliers/`                     | Crea un proveedor y devuelve sus datos, `id` y `updated_at` (201).             |
| GET    | `/api/v1/suppliers/`                     | Lista todos los proveedores; acepta filtros opcionales `country` y `category`. |
| GET    | `/api/v1/suppliers/{supplier_id}`        | Devuelve un proveedor o 404.                                                   |
| PATCH  | `/api/v1/suppliers/{supplier_id}/rate`   | Actualiza la tarifa y genera un nuevo `updated_at`.                            |
| PATCH  | `/api/v1/suppliers/{supplier_id}/status` | Cambia el estado a `active` o `suspended`.                                     |
| DELETE | `/api/v1/suppliers/{supplier_id}`        | Elimina un proveedor; devuelve 204 o 404 si no existe.                         |

Valores permitidos:

- Países: `Spain`, `USA`.
- Categorías: `job_boards`, `ats_software`, `assessment_tools`, `training_platforms`, `payroll_and_hr_software`, `video_interview`, `background_check`, `office_and_facilities`, `it_and_software_licenses`.
- Estados: `active`, `suspended`.
- Monedas: `EUR` para España y `USD` para USA.
- `monthly_rate` debe ser mayor que cero. `updated_at` es gestionado por el sistema y no se admite como entrada.

Ejemplos de filtros:

```text
GET http://localhost:8000/api/v1/suppliers/?country=Spain
GET http://localhost:8000/api/v1/suppliers/?category=job_boards
```

## Cómo ejecutar

```bash
cd services/api
uv sync
uv run uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Swagger UI: `http://localhost:8000/docs`

El host `0.0.0.0` permite conexiones reenviadas (por ejemplo, desde Codespaces). En entornos donde el frontend y la API no comparten `localhost`, configura la URL pública de la API en el backoffice y permite el origen del frontend mediante `CORS_ORIGINS`.

### Datos iniciales y persistencia

El directorio almacena los registros en TinyDB, por defecto en `services/api/suppliers.json`. Se puede cambiar la ubicación definiendo `SUPPLIERS_DB_PATH`. El archivo permanece entre reinicios del proceso; no se debe borrar si se quieren conservar los datos.

Para cargar los 15 proveedores iniciales del briefing, desde `services/api` ejecuta:

```bash
uv run seed
```

El seeder informa en consola cuántos registros insertó y omite proveedores cuyo nombre ya exista; por eso, al repetirlo, no crea duplicados.

### Validación y respuestas

FastAPI/Pydantic devuelve `422 Unprocessable Entity` cuando la entrada incumple el esquema (por ejemplo, estado no permitido, tarifa cero o negativa, categoría inválida o moneda incompatible con el país). El `POST` exitoso responde `201`; las lecturas y actualizaciones exitosas responden `200`; la eliminación exitosa responde `204`; los IDs inexistentes responden `404`.

El analizador de incidencias procesa CSV UTF-8 de hasta 10 MB en memoria. Solo conserva métricas agregadas del último análisis en el proceso; los datos de origen y la información personal no se devuelven ni se incluyen en la exportación. La lógica Python común se instala desde `packages/shared/python` mediante las dependencias del servicio.

## Datos

Los datos generales de departamentos y KPIs provienen del briefing de Nexova y están definidos en el backend. El directorio de proveedores tiene su propio modelo Pydantic, datos iniciales del briefing y persistencia local en TinyDB.

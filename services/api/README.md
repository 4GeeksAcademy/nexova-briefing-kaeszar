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

## Autenticación

La API protege todos los endpoints sensibles mediante **JWT (HS256)**. El flujo para consumir la API desde Swagger UI o desde un cliente HTTP es:

### 1. Registro (solo la primera vez)

```http
POST /users/
Content-Type: application/json

{
  "email": "usuario@nexova.com",
  "password": "mi-contraseña-segura",
  "role": "user",
  "name": "Nombre Apellido",
  "phone": "+34 600 000 000",
  "address": "Dirección opcional"
}
```

> `POST /users/` es público (registro). El resto de endpoints de `/users/` requieren autenticación.

### 2. Login — obtener el JWT

```http
POST /auth/login
Content-Type: application/json

{
  "email": "usuario@nexova.com",
  "password": "mi-contraseña-segura"
}
```

Respuesta:

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "token_type": "bearer"
}
```

### 3. Usar el token en rutas protegidas

Incluir el token en la cabecera `Authorization`:

```http
GET /auth/me
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

Respuesta (200):

```json
{
  "id": 1,
  "email": "usuario@nexova.com",
  "is_active": true,
  "role": "user",
  "created_at": "2026-12-03T22:00:00.000000Z",
  "profile": {
    "id": 1,
    "user_id": 1,
    "name": "Nombre Apellido",
    "phone": "+34 600 000 000",
    "address": "Dirección opcional"
  }
}
```

### 4. Probar desde Swagger UI

1. Abrir `http://localhost:8000/docs`
2. Hacer `POST /auth/login` con las credenciales
3. Copiar el `access_token` devuelto
4. Hacer clic en **Authorize** (botón superior derecho)
5. Pegar el token en el campo `Value` (sin añadir "Bearer", Swagger lo añade solo)
6. Hacer clic en **Authorize** y cerrar el diálogo
7. Ahora cualquier petición protegida desde Swagger incluirá el token automáticamente

### 5. Esquema de permisos por rol

| Rol       | Nivel | Acceso                                                        |
| --------- | ----- | ------------------------------------------------------------- |
| `user`    | 0     | Lectura de datos, modificación de su propio perfil de usuario |
| `manager` | 1     | Todo lo anterior + modificar tasas y estados de proveedores   |
| `admin`   | 2     | Todo lo anterior + eliminar proveedores, gestionar usuarios   |

### 6. Códigos de error de autenticación

| Código | Situación                          | Respuesta                                      |
| ------ | ---------------------------------- | ---------------------------------------------- |
| 401    | Sin token                          | `{"detail": "Not authenticated"}`              |
| 401    | Token inválido o mal formado       | `{"detail": "Could not validate credentials"}` |
| 401    | Token expirado                     | `{"detail": "Could not validate credentials"}` |
| 401    | Credenciales de login incorrectas  | `{"detail": "Invalid email or password"}`      |
| 403    | Token válido pero rol insuficiente | `{"detail": "Not enough permissions"}`         |

### 7. Variables de entorno

| Variable                      | Default                          | Descripción                                          |
| ----------------------------- | -------------------------------- | ---------------------------------------------------- |
| `SECRET_KEY`                  | `ch4ng3-m3-pl34s3-in-p70duct10n` | Clave de firma HMAC para JWT (cambiar en producción) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `60`                             | Minutos hasta que expira el token                    |
| `AUTH_DB_PATH`                | `auth.json`                      | Ruta al archivo TinyDB de usuarios                   |

> ⚠️ **Producción:** Generar una `SECRET_KEY` segura con `python3 -c "import secrets; print(secrets.token_urlsafe(32))"` y definirla en el entorno. Copiar `.env.example` a `.env`.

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

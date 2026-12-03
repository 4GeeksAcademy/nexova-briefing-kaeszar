# Tech Context — Nexova Solutions

## Stack Tecnológico

| Capa          | Tecnología                | Estado                |
| ------------- | ------------------------- | --------------------- |
| Backend API   | FastAPI (Python)          | Por definir           |
| Frontend      | React / Next.js           | Por definir           |
| Base de datos | PostgreSQL                | Principal             |
| RAG           | Embeddings + vector store | Por definir           |
| CRM           | HubSpot                   | En uso (40% adoption) |
| Helpdesk      | Zendesk legacy            | En uso, obsoleto      |
| Productividad | Google Workspace          | En uso                |
| ATS           | Sistema custom (2010)     | En uso, legacy        |
| Despliegue    | Docker                    | Por configurar        |
| Orquestación  | n8n / workflows           | Por configurar        |
| Telemetría    | No existe                 | Por construir         |

## Arquitectura

```text
[Clientes/Consultores] → [uis/ (dashboards, portales)]
                              ↓
                    [services/ (FastAPI API)]
                      ↓           ↓
              [data/ (pipelines)]  [agents/ (IA)]
                      ↓                ↓
            [PostgreSQL + VectorDB]  [RAG, LLMs]
                      ↑
    [HubSpot, Zendesk, Google Workspace] (fuentes de datos)
```

## Dependencias Clave

- **HubSpot API** — CRM de ventas,.sync de contactos y deals
- **Zendesk API** — Tickets de soporte (legacy, puede requerir migración)
- **Google Workspace API** — Docs, Forms, Calendar para RRHH y formación
- **LLM Provider** — Para agentes de IA, RAG y scoring (por definir: OpenAI, Azure, local)

## Authentication Architecture (Reglas firmes)

> ⚠️ Estas reglas vinculan a todos los agentes y desarrolladores.
> No se modifican sin aprobación explícita del equipo.

### 1. TinyDB como almacén único de identidad

User y Profile se almacenan **siempre** en TinyDB, ahora y después de añadir
Supabase. No se crean tablas de usuarios ni perfiles en Supabase/SQLModel.
Las tablas PostgreSQL de inventario y otros módulos guardan solo el TinyDB
`doc_id` como `user_uuid`.

### 2. Autenticación JWT stateless (no sesiones)

Este proyecto implementa únicamente auth JWT stateless. No se usan
autenticación basada en sesiones ni cookies. El token viaja en el header
`Authorization: Bearer <token>`.

### 3. Contraseñas solo con bcrypt vía libpass

- Usar **libpass[bcrypt]** (fork mantenido de passlib), no el passlib
  original sin mantenimiento.
- El import en Python sigue siendo `from passlib` (libpass es drop-in
  compatible con passlib).
- Nunca almacenar ni comparar contraseñas en texto plano.

## Convenciones de Desarrollo

- **Lenguaje del código:** Inglés
- **Lenguaje de documentación:** Español (contexto de Nexova)
- **Idioma de commits:** Inglés
- **Testing:** pytest para backend, Jest/Vitest para frontend
- **API design:** REST, versionado por URL (`/api/v1/...`)
- **Seguridad:** No exponer datos personales de candidatos en logs. PII handling según GDPR (empresa en España).
- **Archivos nuevos:** Siempre incluir README.md descriptivo

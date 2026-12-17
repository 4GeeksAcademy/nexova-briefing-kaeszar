# Incident registration route

Authenticated Backoffice page for creating incidents through `POST /api/incidents`. The form includes all incident fields, Spanish labels for the categories and lifecycle values, and the Valencia, Miami, and central office choices. The central option is used when no specific office applies.

API origin is configured with `NEXT_PUBLIC_API_URL` (defaults to `http://localhost:8000`). Requests use the shared `fetchProtectedApi` helper to attach the Backoffice bearer token.

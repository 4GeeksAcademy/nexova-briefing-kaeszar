"use client";

import { ChangeEvent, DragEvent, useCallback, useEffect, useMemo, useState } from "react";
import { fetchProtectedApi } from "../../nexova-api";

type IncidentStatus = "open" | "in_progress" | "resolved" | "discarded";
type IncidentOrigin = "customer" | "branch" | "internal";
type IncidentCategory = "ACCESS" | "BILLING" | "COMPLAINT" | "HR_QUERY" | "TECHNICAL";

type Incident = {
  id: string;
  title: string;
  description: string;
  category: IncidentCategory;
  status: IncidentStatus;
  origin: IncidentOrigin;
  branch: string;
  created_at: string;
  updated_at: string;
};

type IncidentSummary = {
  total: number;
  by_status: Record<string, number>;
  by_category: Record<string, number>;
  by_origin: Record<string, number>;
  by_branch: Record<string, number>;
};

type IncidentAnalysis = {
  total_rows: number;
  valid_rows: number;
  invalid_rows: number;
  invalid_reasons: Record<string, number>;
  invalid_records: Array<{ row_number: number; reasons: string[] }>;
  categories: Record<string, number>;
  statuses: Record<string, number>;
  closed_scored_count: number;
  average_closed_satisfaction: number | null;
};

const API_BASE_URL = "/api/backend";

const STATUS_LABELS: Record<IncidentStatus, string> = {
  open: "Abierta",
  in_progress: "En curso",
  resolved: "Resuelta",
  discarded: "Descartada",
};
const ORIGIN_LABELS: Record<IncidentOrigin, string> = {
  customer: "Cliente",
  branch: "Sede",
  internal: "Interna",
};
const CATEGORY_LABELS: Record<IncidentCategory, string> = {
  ACCESS: "Acceso",
  BILLING: "Facturación",
  COMPLAINT: "Queja",
  HR_QUERY: "Consulta de RR. HH.",
  TECHNICAL: "Técnica",
};
const STATUS_TRANSITIONS: Record<IncidentStatus, IncidentStatus[]> = {
  open: ["in_progress", "discarded"],
  in_progress: ["resolved", "discarded"],
  resolved: [],
  discarded: [],
};
const SUMMARY_STATUS_LABELS: Record<string, string> = {
  ...STATUS_LABELS,
};
const SUMMARY_ORIGIN_LABELS: Record<string, string> = {
  ...ORIGIN_LABELS,
};
const SUMMARY_CATEGORY_LABELS: Record<string, string> = {
  ...CATEGORY_LABELS,
};

async function readApiError(response: Response, fallback: string): Promise<string> {
  try {
    const payload = await response.json();
    if (typeof payload?.detail === "object" && Array.isArray(payload.detail.errors)) {
      return "Revisa los datos enviados e inténtalo de nuevo.";
    }
  } catch {
    // Use a friendly fallback when the response has no JSON body.
  }
  return `${fallback}. Inténtalo de nuevo más tarde.`;
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Fecha no disponible" : new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

const ISSUE_LABELS: Record<string, string> = {
  "missing_required_field:ticket_id": "Falta el identificador del ticket.",
  "missing_required_field:date": "Falta la fecha.",
  "missing_required_field:client_company": "Falta la empresa cliente.",
  "missing_required_field:category": "Falta la categoría.",
  "missing_required_field:description": "Falta la descripción.",
  "missing_required_field:agent_id": "Falta el identificador del agente.",
  "missing_required_field:status": "Falta el estado.",
  "missing_required_field:customer_email": "Falta el correo del cliente.",
  "value_out_of_range:category": "La categoría no está entre los valores admitidos por el CSV.",
  "value_out_of_range:status": "El estado no está entre los valores admitidos por el CSV.",
  "invalid_format:date": "La fecha no tiene un formato válido.",
  "value_out_of_range:satisfaction_score": "La puntuación está fuera del rango permitido por la validación actual (1–5).",
  "invalid_format:satisfaction_score": "La puntuación no es numérica.",
  "invalid_record_structure:extra_columns": "La fila contiene más columnas que el encabezado.",
};

function friendlyIssue(reason: string) {
  return ISSUE_LABELS[reason] ?? "El registro no cumple la validación del CSV.";
}

function MetricCard({ label, value }: { label: string; value: string | number }) {
  return (
    <article className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
      <p className="text-sm text-neutral-500">{label}</p>
      <p className="mt-2 text-3xl font-semibold text-primary-800">{value}</p>
    </article>
  );
}

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [originFilter, setOriginFilter] = useState("");
  const [branchFilter, setBranchFilter] = useState("");
  const [isLoadingIncidents, setIsLoadingIncidents] = useState(true);
  const [incidentsError, setIncidentsError] = useState("");
  const [updatingIncidentIds, setUpdatingIncidentIds] = useState<string[]>([]);
  const [statusUpdateError, setStatusUpdateError] = useState("");
  const [incidentSummary, setIncidentSummary] = useState<IncidentSummary | null>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(true);
  const [summaryError, setSummaryError] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analysis, setAnalysis] = useState<IncidentAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const loadIncidents = useCallback(async () => {
    try {
      const response = await fetchProtectedApi(`${API_BASE_URL}/api/incidents`, { cache: "no-store" });
      if (!response.ok) throw new Error(await readApiError(response, "No se pudieron cargar las incidencias"));
      const payload: unknown = await response.json();
      if (!Array.isArray(payload)) throw new Error("La API devolvió una lista de incidencias con un formato inesperado.");
      setIncidents(payload as Incident[]);
    } catch {
      setIncidentsError("No se pudieron cargar las incidencias. Comprueba la conexión e inténtalo de nuevo.");
    } finally {
      setIsLoadingIncidents(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadIncidents);
  }, [loadIncidents]);

  const loadIncidentSummary = useCallback(async () => {
    try {
      const response = await fetchProtectedApi(`${API_BASE_URL}/api/incidents/summary`, { cache: "no-store" });
      if (!response.ok) throw new Error(await readApiError(response, "No se pudo cargar el resumen de incidencias"));
      const payload: unknown = await response.json();
      if (
        !payload
        || typeof payload !== "object"
        || typeof (payload as IncidentSummary).total !== "number"
        || !(payload as IncidentSummary).by_status
        || !(payload as IncidentSummary).by_category
        || !(payload as IncidentSummary).by_origin
        || !(payload as IncidentSummary).by_branch
      ) {
        throw new Error("La API devolvió el resumen con un formato inesperado.");
      }
      setIncidentSummary(payload as IncidentSummary);
    } catch {
      setSummaryError("No se pudo cargar el resumen de incidencias. Inténtalo de nuevo.");
    } finally {
      setIsLoadingSummary(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadIncidentSummary);
  }, [loadIncidentSummary]);

  function retryLoadIncidents() {
    setIsLoadingIncidents(true);
    setIncidentsError("");
    void loadIncidents();
  }

  function retryLoadIncidentSummary() {
    setIsLoadingSummary(true);
    setSummaryError("");
    void loadIncidentSummary();
  }

  const branches = useMemo(
    () => Array.from(new Set(incidents.map((incident) => incident.branch))).sort((left, right) => left.localeCompare(right, "es")),
    [incidents],
  );
  const filteredIncidents = useMemo(
    () => incidents.filter((incident) =>
      (!statusFilter || incident.status === statusFilter)
      && (!originFilter || incident.origin === originFilter)
      && (!branchFilter || incident.branch === branchFilter),
    ),
    [incidents, statusFilter, originFilter, branchFilter],
  );

  async function updateIncidentStatus(incident: Incident, nextStatus: IncidentStatus) {
    if (nextStatus === incident.status || updatingIncidentIds.includes(incident.id)) return;
    const previousStatus = incident.status;
    setStatusUpdateError("");
    setUpdatingIncidentIds((current) => [...current, incident.id]);
    setIncidents((current) => current.map((item) => item.id === incident.id ? { ...item, status: nextStatus } : item));

    try {
      const response = await fetchProtectedApi(`${API_BASE_URL}/api/incidents/${incident.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!response.ok) throw new Error(await readApiError(response, "No se pudo actualizar el estado"));
      const updated: Incident = await response.json();
      setIncidents((current) => current.map((item) => item.id === updated.id ? updated : item));
      retryLoadIncidentSummary();
    } catch {
      setIncidents((current) => current.map((item) => item.id === incident.id ? { ...item, status: previousStatus } : item));
      setStatusUpdateError("No se pudo actualizar el estado. Se ha restaurado el estado anterior. Inténtalo de nuevo.");
    } finally {
      setUpdatingIncidentIds((current) => current.filter((id) => id !== incident.id));
    }
  }

  function selectFile(file?: File) {
    setError(null);
    setAnalysis(null);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setSelectedFile(null);
      setError("Selecciona un archivo con extensión .csv.");
      return;
    }
    setSelectedFile(file);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    selectFile(event.target.files?.[0]);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    selectFile(event.dataTransfer.files?.[0]);
  }

  async function analyzeFile() {
    if (!selectedFile) return;
    setIsLoading(true);
    setError(null);
    setAnalysis(null);

    const formData = new FormData();
    formData.append("file", selectedFile);
    try {
      const response = await fetchProtectedApi(`${API_BASE_URL}/api/incidents/analyze`, {
        method: "POST",
        body: formData,
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        const detail = "No se pudo analizar el CSV. Revisa el archivo e inténtalo de nuevo.";
        throw new Error(detail);
      }
      if (!payload || typeof payload !== "object") throw new Error("La respuesta no tiene un formato válido. Inténtalo de nuevo.");
      setAnalysis(payload as IncidentAnalysis);
    } catch {
      setError("No se pudo analizar el archivo. Comprueba la conexión e inténtalo de nuevo.");
    } finally {
      setIsLoading(false);
    }
  }

  async function downloadResults() {
    setError(null);
    setIsDownloading(true);
    try {
      const response = await fetchProtectedApi(`${API_BASE_URL}/api/incidents/results/export`);
      if (!response.ok) {
        throw new Error("No se pudo descargar el resumen. Inténtalo de nuevo.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "results.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError("No se pudo descargar el resumen. Inténtalo de nuevo.");
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-accent-700">Atención al cliente</p>
        <h1 className="mt-2 text-3xl font-bold text-primary-900">Panel de incidencias</h1>
        <p className="mt-2 max-w-3xl text-neutral-600">
          Consulta las incidencias registradas, filtra por estado, origen o sede y actualiza su estado desde el listado.
        </p>
        <a href="/incidents/new" className="mt-5 inline-flex rounded-lg bg-primary-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-800">
          Registrar incidencia
        </a>
      </header>

      <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm" aria-labelledby="incident-summary-title">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 id="incident-summary-title" className="text-lg font-semibold text-primary-900">Resumen de incidencias</h2>
            <p className="mt-1 text-sm text-neutral-500">Totales agrupados por estado, categoría, origen y sede.</p>
          </div>
          {!isLoadingSummary && summaryError && (
            <button type="button" onClick={retryLoadIncidentSummary} className="self-start rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-800 hover:bg-red-50">
              Reintentar
            </button>
          )}
        </div>

          {isLoadingSummary ? (
          <div role="status" className="mt-5 flex items-center gap-3 rounded-xl bg-neutral-50 px-4 py-6 text-sm text-neutral-600">
            <span aria-hidden="true" className="h-5 w-5 animate-spin rounded-full border-2 border-primary-200 border-t-primary-700" />
            Cargando métricas…
          </div>
        ) : summaryError ? (
          <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {summaryError} El resto del panel sigue disponible.
            <button type="button" onClick={retryLoadIncidentSummary} className="ml-2 font-semibold underline">Reintentar</button>
          </p>
        ) : incidentSummary ? (
          <div className="mt-5 space-y-5" aria-live="polite">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <MetricCard label="Total de incidencias" value={incidentSummary.total} />
              <SummaryMetricCard title="Por estado" values={incidentSummary.by_status} labels={SUMMARY_STATUS_LABELS} emptyLabel="Sin datos de estado." />
              <SummaryMetricCard title="Por categoría" values={incidentSummary.by_category} labels={SUMMARY_CATEGORY_LABELS} emptyLabel="Sin datos de categoría." />
              <SummaryMetricCard title="Por origen" values={incidentSummary.by_origin} labels={SUMMARY_ORIGIN_LABELS} emptyLabel="Sin datos de origen." />
              <SummaryMetricCard title="Por sede" values={incidentSummary.by_branch} emptyLabel="Sin datos de sede." />
            </div>
          </div>
        ) : (
          <p className="mt-5 text-sm text-neutral-500">No hay métricas de resumen disponibles.</p>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm" aria-labelledby="incident-list-title">
        <div className="flex flex-col gap-4 border-b border-neutral-200 p-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 id="incident-list-title" className="text-lg font-semibold text-primary-900">Incidencias registradas</h2>
            <p className="mt-1 text-sm text-neutral-500" aria-live="polite">
              {isLoadingIncidents ? "Cargando incidencias…" : `${filteredIncidents.length} de ${incidents.length} incidencias`}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <label className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Estado
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="mt-1 block min-w-36 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-normal text-neutral-800">
                <option value="">Todos</option>
                {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Origen
              <select value={originFilter} onChange={(event) => setOriginFilter(event.target.value)} className="mt-1 block min-w-36 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-normal text-neutral-800">
                <option value="">Todos</option>
                {Object.entries(ORIGIN_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Sede
              <select value={branchFilter} onChange={(event) => setBranchFilter(event.target.value)} className="mt-1 block min-w-40 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-normal text-neutral-800">
                <option value="">Todas</option>
                {branches.map((branch) => <option key={branch} value={branch}>{branch}</option>)}
              </select>
            </label>
          </div>
        </div>

        {statusUpdateError && <p role="alert" className="border-b border-red-200 bg-red-50 px-5 py-3 text-sm text-red-800">{statusUpdateError}</p>}
        {incidentsError && (
          <div role="alert" className="m-5 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between">
            <p>{incidentsError}</p>
            <button type="button" onClick={retryLoadIncidents} disabled={isLoadingIncidents} className="shrink-0 rounded-lg border border-red-300 px-3 py-2 font-semibold hover:bg-red-100 disabled:opacity-60">
              {isLoadingIncidents ? "Reintentando…" : "Reintentar"}
            </button>
          </div>
        )}

        {isLoadingIncidents ? (
          <div role="status" className="flex items-center justify-center gap-3 px-5 py-14 text-sm text-neutral-600">
            <span aria-hidden="true" className="h-5 w-5 animate-spin rounded-full border-2 border-primary-200 border-t-primary-700" />
            Obteniendo incidencias…
          </div>
        ) : !incidentsError && filteredIncidents.length === 0 ? (
          <p className="px-5 py-14 text-center text-sm text-neutral-500">
            {incidents.length === 0 ? "Todavía no hay incidencias registradas." : "No hay incidencias que coincidan con los filtros seleccionados."}
          </p>
        ) : !incidentsError && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-sm">
              <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
                <tr><th className="px-5 py-3">Incidencia</th><th className="px-5 py-3">Categoría</th><th className="px-5 py-3">Origen</th><th className="px-5 py-3">Sede</th><th className="px-5 py-3">Creada</th><th className="px-5 py-3">Estado</th></tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredIncidents.map((incident) => (
                  <tr key={incident.id} className="align-top hover:bg-neutral-50">
                    <td className="max-w-md px-5 py-4"><p className="font-semibold text-neutral-900">{incident.title}</p><p className="mt-1 line-clamp-2 text-neutral-600">{incident.description}</p><p className="mt-2 text-xs text-neutral-400">ID {incident.id}</p></td>
                    <td className="px-5 py-4">{CATEGORY_LABELS[incident.category] ?? incident.category}</td>
                    <td className="px-5 py-4">{ORIGIN_LABELS[incident.origin] ?? incident.origin}</td>
                    <td className="px-5 py-4">{incident.branch}</td>
                    <td className="whitespace-nowrap px-5 py-4">{formatDate(incident.created_at)}</td>
                    <td className="px-5 py-4">
                      <label className="sr-only" htmlFor={`status-${incident.id}`}>Estado de {incident.title}</label>
                      <select
                        id={`status-${incident.id}`}
                        value={incident.status}
                        disabled={updatingIncidentIds.includes(incident.id) || STATUS_TRANSITIONS[incident.status].length === 0}
                        onChange={(event) => void updateIncidentStatus(incident, event.target.value as IncidentStatus)}
                        className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-neutral-500"
                      >
                        <option value={incident.status}>{STATUS_LABELS[incident.status]}</option>
                        {STATUS_TRANSITIONS[incident.status].map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
                      </select>
                      {updatingIncidentIds.includes(incident.id) && <span className="ml-2 text-xs text-neutral-500">Guardando…</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="csv-analysis-title" className="space-y-6">
        <header>
          <h2 id="csv-analysis-title" className="text-xl font-semibold text-primary-900">Análisis de incidencias desde CSV</h2>
          <p className="mt-1 text-sm text-neutral-600">Carga un archivo para validar registros y obtener métricas agregadas.</p>
        </header>

      <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm" aria-labelledby="upload-title">
        <h2 id="upload-title" className="text-lg font-semibold text-primary-900">Archivo de origen</h2>
        <label
          onDragOver={(event) => { event.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`mt-4 flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 text-center transition ${isDragging ? "border-accent-500 bg-accent-50" : "border-neutral-300 hover:border-primary-400"}`}
        >
          <span className="font-medium text-neutral-800">Arrastra aquí el CSV o selecciónalo</span>
          <span className="mt-1 text-sm text-neutral-500">Formato CSV UTF-8, máximo 10 MB</span>
          <input type="file" accept=".csv,text/csv" className="sr-only" onChange={handleFileChange} />
        </label>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <p className="min-w-0 flex-1 truncate text-sm text-neutral-600" aria-live="polite">
            {selectedFile ? `Archivo seleccionado: ${selectedFile.name}` : "Ningún archivo seleccionado"}
          </p>
          <button
            type="button"
            onClick={analyzeFile}
            disabled={!selectedFile || isLoading}
            className="rounded-lg bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? "Analizando…" : "Analizar CSV"}
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
            {selectedFile && <button type="button" onClick={() => void analyzeFile()} disabled={isLoading} className="ml-3 font-semibold underline disabled:opacity-60">{isLoading ? "Analizando…" : "Reintentar"}</button>}
            {analysis && <button type="button" onClick={() => void downloadResults()} disabled={isDownloading} className="ml-3 font-semibold underline disabled:opacity-60">{isDownloading ? "Preparando descarga…" : "Reintentar descarga"}</button>}
          </p>
        )}
      </section>

      {analysis && (
        <section className="space-y-6" aria-live="polite">
          <div className="grid gap-4 sm:grid-cols-3">
            <MetricCard label="Registros procesados" value={analysis.total_rows} />
            <MetricCard label="Registros válidos" value={analysis.valid_rows} />
            <MetricCard label="Registros inválidos" value={analysis.invalid_rows} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <article className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-primary-900">Incidencias por categoría</h2>
              <SummaryList values={analysis.categories} emptyLabel="No hay categorías para mostrar." />
            </article>
            <article className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-primary-900">Incidencias por estado</h2>
              <SummaryList values={analysis.statuses} emptyLabel="No hay estados para mostrar." />
            </article>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <article className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-primary-900">Validación</h2>
              {analysis.invalid_records.length ? (
                <ul className="mt-4 space-y-3">
                  {analysis.invalid_records.map((record) => (
                    <li key={record.row_number} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
                      <p className="font-semibold">Fila {record.row_number}</p>
                      <ul className="mt-1 list-inside list-disc">
                        {record.reasons.map((reason) => <li key={reason}>{friendlyIssue(reason)}</li>)}
                      </ul>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-neutral-500">No se encontraron registros inválidos.</p>
              )}
            </article>
            <article className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-primary-900">Satisfacción en casos cerrados</h2>
              <p className="mt-5 text-3xl font-semibold text-primary-800">
                {analysis.average_closed_satisfaction === null ? "N/D" : `${analysis.average_closed_satisfaction.toFixed(2)} / 5`}
              </p>
              <p className="mt-2 text-sm text-neutral-500">
                {analysis.closed_scored_count} casos CLOSED con puntuación
              </p>
            </article>
          </div>

          <div className="flex justify-end">
            <button type="button" onClick={downloadResults} disabled={isDownloading} className="rounded-lg border border-primary-700 px-5 py-2.5 text-sm font-semibold text-primary-800 hover:bg-primary-50 disabled:opacity-60">
              {isDownloading ? "Preparando descarga…" : "Descargar resultados CSV"}
            </button>
          </div>
        </section>
      )}
      </section>
    </div>
  );
}

function SummaryList({ values, emptyLabel }: { values: Record<string, number>; emptyLabel: string }) {
  const entries = Object.entries(values);
  if (entries.length === 0) return <p className="mt-4 text-sm text-neutral-500">{emptyLabel}</p>;
  return (
    <ul className="mt-4 divide-y divide-neutral-100">
      {entries.map(([label, value]) => (
        <li key={label} className="flex justify-between gap-4 py-2.5 text-sm">
          <span className="break-all text-neutral-600">{label}</span>
          <span className="font-semibold text-neutral-900">{value}</span>
        </li>
      ))}
    </ul>
  );
}

function SummaryMetricCard({
  title,
  values,
  labels = {},
  emptyLabel,
}: {
  title: string;
  values: Record<string, number>;
  labels?: Record<string, string>;
  emptyLabel: string;
}) {
  const entries = Object.entries(values);
  return (
    <article className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4">
      <h3 className="text-sm font-semibold text-primary-900">{title}</h3>
      {entries.length === 0 ? (
        <p className="mt-3 text-xs text-neutral-500">{emptyLabel}</p>
      ) : (
        <ul className="mt-2 divide-y divide-neutral-200">
          {entries.map(([key, value]) => (
            <li key={key} className="flex justify-between gap-2 py-2 text-xs">
              <span className="break-words text-neutral-600">{labels[key] ?? key}</span>
              <span className="shrink-0 font-semibold text-neutral-900">{value}</span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

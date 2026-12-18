"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { fetchProtectedApi } from "../../nexova-api";

type Supplier = {
  id: number;
  name: string;
  country: "Spain" | "USA";
  categories: string[];
  monthly_rate: number;
  currency: "EUR" | "USD";
  updated_at: string;
  status: "active" | "suspended";
  contract_renewal_date?: string | null;
  contact_email?: string | null;
  notes?: string | null;
};

const API_URL = "/api/backend/api/v1/suppliers/";
const CATEGORIES = [
  "job_boards",
  "ats_software",
  "assessment_tools",
  "training_platforms",
  "payroll_and_hr_software",
  "video_interview",
  "background_check",
  "office_and_facilities",
  "it_and_software_licenses",
];

const categoryLabels: Record<string, string> = {
  job_boards: "Portales de empleo",
  ats_software: "Software ATS",
  assessment_tools: "Herramientas de evaluación",
  training_platforms: "Plataformas de formación",
  payroll_and_hr_software: "Nóminas y RR. HH.",
  video_interview: "Entrevistas por vídeo",
  background_check: "Verificación de antecedentes",
  office_and_facilities: "Oficina e instalaciones",
  it_and_software_licenses: "Licencias IT y software",
};

async function readError(response: Response): Promise<string> {
  try {
    const body = await response.json();
    if (Array.isArray(body?.detail)) {
      return "Revisa los datos introducidos e inténtalo de nuevo.";
    }
  } catch {
    // Responses without JSON use the same safe message.
  }
  return "No se pudo completar la operación. Inténtalo de nuevo.";
}

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [country, setCountry] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingRateId, setEditingRateId] = useState<number | null>(null);
  const [rateValue, setRateValue] = useState("");
  const [savingRateId, setSavingRateId] = useState<number | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<number | null>(null);

  const loadSuppliers = useCallback(async () => {
    const params = new URLSearchParams();
    if (country) params.set("country", country);
    if (category) params.set("category", category);
    try {
      const response = await fetchProtectedApi(`${API_URL}?${params.toString()}`, { cache: "no-store" });
      if (!response.ok) throw new Error(await readError(response));
      const payload: unknown = await response.json();
      if (!Array.isArray(payload)) throw new Error("invalid-response");
      if (payload.some((supplier) => !supplier || typeof supplier !== "object" || !Array.isArray((supplier as Supplier).categories))) {
        throw new Error("invalid-response");
      }
      setSuppliers(payload as Supplier[]);
    } catch {
      setLoadError(true);
      setError("No se pudo cargar el directorio. Comprueba la conexión e inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  }, [country, category]);

  useEffect(() => {
    void Promise.resolve().then(loadSuppliers);
  }, [loadSuppliers]);

  function retryLoadSuppliers() {
    setLoading(true);
    setError("");
    setLoadError(false);
    void loadSuppliers();
  }

  async function createSupplier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setSaving(true);
    setError("");
    const form = new FormData(formElement);
    const supplier = {
      name: String(form.get("name") ?? "").trim(),
      country: String(form.get("country")),
      categories: [String(form.get("category"))],
      monthly_rate: Number(form.get("monthly_rate")),
      currency: String(form.get("country")) === "Spain" ? "EUR" : "USD",
      status: "active",
      contract_renewal_date: String(form.get("contract_renewal_date") ?? "") || null,
      contact_email: String(form.get("contact_email") ?? "").trim() || null,
      notes: String(form.get("notes") ?? "").trim() || null,
    };
    try {
      const response = await fetchProtectedApi(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(supplier),
      });
      if (!response.ok) throw new Error(await readError(response));
      formElement.reset();
      setLoading(true);
      setError("");
      setLoadError(false);
      await loadSuppliers();
    } catch {
      setError("No se pudo registrar el proveedor. Revisa los datos e inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  async function updateRate(supplier: Supplier) {
    const nextRate = Number(rateValue);
    if (!Number.isFinite(nextRate) || nextRate <= 0) {
      setError("La tarifa mensual debe ser un número mayor que cero.");
      return;
    }
    setError("");
    setSavingRateId(supplier.id);
    try {
      const response = await fetchProtectedApi(`${API_URL}${supplier.id}/rate`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monthly_rate: nextRate }),
      });
      if (!response.ok) throw new Error(await readError(response));
      const updated: Supplier = await response.json();
      setSuppliers((current) => current.map((item) => item.id === updated.id ? updated : item));
      setEditingRateId(null);
    } catch {
      setError("No se pudo actualizar la tarifa. Inténtalo de nuevo.");
    } finally {
      setSavingRateId(null);
    }
  }

  async function toggleStatus(supplier: Supplier) {
    setError("");
    setUpdatingStatusId(supplier.id);
    const nextStatus = supplier.status === "active" ? "suspended" : "active";
    try {
      const response = await fetchProtectedApi(`${API_URL}${supplier.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!response.ok) throw new Error(await readError(response));
      const updated: Supplier = await response.json();
      setSuppliers((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch {
      setError("No se pudo cambiar el estado. Inténtalo de nuevo.");
    } finally {
      setUpdatingStatusId(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <header>
        <p className="text-sm font-semibold uppercase tracking-widest text-accent-600">Gestión de compras</p>
        <h1 className="mt-2 text-3xl font-bold text-neutral-900">Directorio de proveedores</h1>
        <p className="mt-2 text-neutral-500">Registro centralizado de plataformas, servicios y tarifas de Nexova.</p>
      </header>

      {error && (
        <div role="alert" className="flex items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <span>{error} {loadError && <button type="button" onClick={retryLoadSuppliers} disabled={loading} className="ml-2 font-semibold underline disabled:opacity-60">Reintentar carga</button>}</span>
          <button type="button" onClick={() => setError("")} aria-label="Cerrar error" className="font-bold">×</button>
        </div>
      )}

      <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <div className="mb-5">
          <h2 className="text-lg font-semibold">Registrar proveedor</h2>
          <p className="mt-1 text-sm text-neutral-500">La moneda se asigna automáticamente según el país seleccionado.</p>
        </div>
        <form onSubmit={createSupplier} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <label className="text-sm font-medium text-neutral-700">Nombre
            <input name="name" required minLength={1} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 font-normal" placeholder="Nombre comercial" />
          </label>
          <label className="text-sm font-medium text-neutral-700">País
            <select name="country" required className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 font-normal">
              <option value="Spain">Spain</option><option value="USA">USA</option>
            </select>
          </label>
          <label className="text-sm font-medium text-neutral-700">Categoría
            <select name="category" required className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 font-normal">
              {CATEGORIES.map((value) => <option key={value} value={value}>{categoryLabels[value]}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-neutral-700">Tarifa mensual
            <input name="monthly_rate" type="number" required min="0.01" step="0.01" className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 font-normal" placeholder="0,00" />
          </label>
          <label className="text-sm font-medium text-neutral-700">Renovación (opcional)
            <input name="contract_renewal_date" type="date" className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 font-normal" />
          </label>
          <label className="text-sm font-medium text-neutral-700">Email de contacto (opcional)
            <input name="contact_email" type="email" className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 font-normal" placeholder="contacto@proveedor.com" />
          </label>
          <label className="text-sm font-medium text-neutral-700 sm:col-span-2">Notas (opcional)
            <input name="notes" className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 font-normal" placeholder="Observaciones internas" />
          </label>
          <div className="flex items-end">
            <button disabled={saving} className="w-full rounded-lg bg-primary-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-800 disabled:opacity-60">
              {saving ? "Guardando…" : "Añadir proveedor"}
            </button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-neutral-200 p-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Proveedores</h2>
            <p className="mt-1 text-sm text-neutral-500">{loading ? "Cargando directorio…" : `${suppliers.length} proveedores`}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <label className="text-xs font-semibold uppercase tracking-wide text-neutral-500">País
              <select value={country} onChange={(event) => { setLoading(true); setError(""); setLoadError(false); setCountry(event.target.value); }} className="mt-1 block min-w-36 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-normal text-neutral-800">
                <option value="">Todos</option><option value="Spain">Spain</option><option value="USA">USA</option>
              </select>
            </label>
            <label className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Categoría
              <select value={category} onChange={(event) => { setLoading(true); setError(""); setLoadError(false); setCategory(event.target.value); }} className="mt-1 block min-w-52 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-normal text-neutral-800">
                <option value="">Todas</option>
                {CATEGORIES.map((value) => <option key={value} value={value}>{categoryLabels[value]}</option>)}
              </select>
            </label>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
              <tr><th className="px-5 py-3">Proveedor</th><th className="px-5 py-3">País</th><th className="px-5 py-3">Categorías</th><th className="px-5 py-3">Tarifa mensual</th><th className="px-5 py-3">Estado</th><th className="px-5 py-3">Acciones</th></tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {loading ? <tr><td colSpan={6} className="px-5 py-12 text-center text-neutral-600"><span role="status">Cargando proveedores…</span></td></tr> : null}
              {!loading && !error && suppliers.length === 0 && <tr><td colSpan={6} className="px-5 py-12 text-center text-neutral-500">No hay proveedores para estos filtros.</td></tr>}
              {!loading && !error && suppliers.map((supplier) => (
                <tr key={supplier.id} className={supplier.status === "suspended" ? "bg-neutral-50/70 text-neutral-500" : "hover:bg-neutral-50"}>
                  <td className="px-5 py-4"><p className="font-semibold text-neutral-900">{supplier.name}</p><p className="mt-1 text-xs text-neutral-400">ID {supplier.id}</p></td>
                  <td className="px-5 py-4">{supplier.country}</td>
                  <td className="px-5 py-4"><div className="flex flex-wrap gap-1.5">{(supplier.categories ?? []).map((item) => <span key={item} className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-medium text-primary-700">{categoryLabels[item] ?? item}</span>)}</div></td>
                  <td className="px-5 py-4">
                    {editingRateId === supplier.id ? (
                      <div className="flex items-center gap-2">
                        <input aria-label={`Nueva tarifa de ${supplier.name}`} type="number" min="0.01" step="0.01" value={rateValue} onChange={(event) => setRateValue(event.target.value)} className="w-28 rounded-md border border-neutral-300 px-2 py-1" />
                        <button type="button" disabled={savingRateId === supplier.id} onClick={() => void updateRate(supplier)} className="font-semibold text-accent-700 hover:text-accent-900 disabled:opacity-60">{savingRateId === supplier.id ? "Guardando…" : "Guardar"}</button>
                        <button type="button" onClick={() => setEditingRateId(null)} className="text-neutral-500 hover:text-neutral-800">Cancelar</button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3"><span className="font-semibold text-neutral-900">{new Intl.NumberFormat("es-ES", { style: "currency", currency: supplier.currency }).format(supplier.monthly_rate)}</span><button type="button" onClick={() => { setEditingRateId(supplier.id); setRateValue(String(supplier.monthly_rate)); }} className="text-xs font-medium text-primary-700 hover:underline">Editar</button></div>
                    )}
                  </td>
                  <td className="px-5 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${supplier.status === "active" ? "bg-emerald-100 text-emerald-800" : "bg-neutral-200 text-neutral-700"}`}>{supplier.status === "active" ? "Activo" : "Suspendido"}</span></td>
                  <td className="px-5 py-4"><button type="button" disabled={updatingStatusId === supplier.id} onClick={() => void toggleStatus(supplier)} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:border-primary-500 hover:text-primary-700 disabled:opacity-60">{updatingStatusId === supplier.id ? "Actualizando…" : supplier.status === "active" ? "Suspender" : "Activar"}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

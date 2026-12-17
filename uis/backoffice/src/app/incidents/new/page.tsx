"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { fetchProtectedApi } from "../../../nexova-api";

type IncidentStatus = "open" | "in_progress" | "resolved" | "discarded";
type IncidentOrigin = "customer" | "branch" | "internal";
type IncidentCategory = "ACCESS" | "BILLING" | "COMPLAINT" | "HR_QUERY" | "TECHNICAL";
type IncidentField = "title" | "description" | "category" | "status" | "origin" | "branch";
type FieldErrors = Partial<Record<IncidentField, string>>;
type IncidentForm = Record<IncidentField, string>;

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
const INITIAL_FORM: IncidentForm = {
  title: "",
  description: "",
  category: "",
  status: "open",
  origin: "customer",
  branch: "",
};

const CATEGORIES: Array<{ value: IncidentCategory; label: string }> = [
  { value: "ACCESS", label: "Acceso" },
  { value: "BILLING", label: "Facturación" },
  { value: "COMPLAINT", label: "Queja" },
  { value: "HR_QUERY", label: "Consulta de RR. HH." },
  { value: "TECHNICAL", label: "Técnica" },
];
const STATUSES: Array<{ value: IncidentStatus; label: string }> = [
  { value: "open", label: "Abierta" },
  { value: "in_progress", label: "En curso" },
  { value: "resolved", label: "Resuelta" },
  { value: "discarded", label: "Descartada" },
];
const ORIGINS: Array<{ value: IncidentOrigin; label: string }> = [
  { value: "customer", label: "Cliente" },
  { value: "branch", label: "Sede" },
  { value: "internal", label: "Interna" },
];
const BRANCHES = [
  { value: "Valencia", label: "Valencia (sede principal)" },
  { value: "Miami", label: "Miami (oficina de expansión)" },
  { value: "central", label: "Central (sin sede específica)" },
];
const FIELD_LABELS: Record<IncidentField, string> = {
  title: "Título",
  description: "Descripción",
  category: "Categoría",
  status: "Estado",
  origin: "Origen",
  branch: "Sede",
};

function friendlyFieldError(field: string): string | undefined {
  if (!(field in FIELD_LABELS)) return undefined;
  const label = FIELD_LABELS[field as IncidentField];
  return field === "category" || field === "status" || field === "origin" || field === "branch"
    ? `Selecciona una opción válida para ${label.toLowerCase()}.`
    : `Revisa el campo ${label.toLowerCase()}.`;
}

export default function NewIncidentPage() {
  const [form, setForm] = useState<IncidentForm>(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updateField(field: IncidentField, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setFormError("");
    setSuccessMessage("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setFormError("");
    setSuccessMessage("");
    setIsSubmitting(true);

    try {
      const response = await fetchProtectedApi(`${API_BASE_URL}/api/incidents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        const errors: FieldErrors = {};
        const apiErrors: unknown = payload?.detail?.errors;
        if (Array.isArray(apiErrors)) {
          for (const issue of apiErrors) {
            if (issue && typeof issue.field === "string") {
              const field = issue.field.split(".").at(-1) ?? "";
              const friendlyMessage = friendlyFieldError(field);
              if (friendlyMessage) errors[field as IncidentField] = friendlyMessage;
            }
          }
        }
        setFieldErrors(errors);
        setFormError(
          Object.keys(errors).length
            ? "No se pudo registrar la incidencia. Revisa los campos señalados."
            : "No se pudo registrar la incidencia. Comprueba los datos e inténtalo de nuevo.",
        );
        return;
      }

      setForm(INITIAL_FORM);
      setSuccessMessage("Incidencia registrada correctamente.");
    } catch {
      setFormError("No se pudo conectar con el servicio. Comprueba tu conexión e inténtalo de nuevo.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const inputClass = "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-neutral-900 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-100";

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header>
        <Link href="/incidents" className="text-sm font-medium text-primary-700 hover:underline">← Volver a incidencias</Link>
        <p className="mt-5 text-sm font-semibold uppercase tracking-wide text-accent-700">Atención al cliente</p>
        <h1 className="mt-2 text-3xl font-bold text-primary-900">Registrar incidencia</h1>
        <p className="mt-2 max-w-2xl text-neutral-600">Completa los datos para crear una incidencia en el registro centralizado.</p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
        {formError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{formError}</p>}
        {successMessage && <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-900">{successMessage}</p>}

        <div>
          <label htmlFor="title" className="block text-sm font-medium text-neutral-800">Título <span aria-hidden="true">*</span></label>
          <input id="title" name="title" value={form.title} onChange={(event) => updateField("title", event.target.value)} required maxLength={200} aria-invalid={Boolean(fieldErrors.title)} aria-describedby={fieldErrors.title ? "title-error" : undefined} className={inputClass} />
          {fieldErrors.title && <FieldError id="title-error">{fieldErrors.title}</FieldError>}
        </div>

        <div>
          <label htmlFor="description" className="block text-sm font-medium text-neutral-800">Descripción <span aria-hidden="true">*</span></label>
          <textarea id="description" name="description" value={form.description} onChange={(event) => updateField("description", event.target.value)} required rows={5} aria-invalid={Boolean(fieldErrors.description)} aria-describedby={fieldErrors.description ? "description-error" : undefined} className={inputClass} />
          {fieldErrors.description && <FieldError id="description-error">{fieldErrors.description}</FieldError>}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField label="Categoría" name="category" value={form.category} options={CATEGORIES} error={fieldErrors.category} onChange={(value) => updateField("category", value)} placeholder="Selecciona una categoría" />
          <SelectField label="Estado" name="status" value={form.status} options={STATUSES} error={fieldErrors.status} onChange={(value) => updateField("status", value)} />
          <SelectField label="Origen" name="origin" value={form.origin} options={ORIGINS} error={fieldErrors.origin} onChange={(value) => updateField("origin", value)} />
          <div className={`rounded-xl border p-3 transition-colors ${form.origin === "branch" ? "border-accent-500 bg-accent-50 ring-2 ring-accent-100" : "border-transparent bg-neutral-50"}`}>
            <SelectField label="Sede" name="branch" value={form.branch} options={BRANCHES} error={fieldErrors.branch} onChange={(value) => updateField("branch", value)} placeholder="Selecciona una sede" required />
            {form.origin === "branch" && <p className="mt-2 text-xs font-medium text-accent-800">Has indicado que el origen es una sede. Selecciona la sede desde la que reportas.</p>}
          </div>
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-neutral-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-neutral-500">Los campos marcados con * son obligatorios.</p>
          <button type="submit" disabled={isSubmitting} className="inline-flex min-w-48 items-center justify-center gap-2 rounded-lg bg-primary-700 px-5 py-3 text-sm font-semibold text-white hover:bg-primary-800 disabled:cursor-wait disabled:opacity-60">
            {isSubmitting && <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
            {isSubmitting ? "Enviando…" : "Enviar incidencia"}
          </button>
        </div>
      </form>
    </div>
  );
}

function FieldError({ id, children }: { id: string; children: string }) {
  return <p id={id} className="mt-1 text-sm text-red-700">{children}</p>;
}

function SelectField<T extends string>({
  label,
  name,
  value,
  options,
  error,
  placeholder,
  required = true,
  onChange,
}: {
  label: string;
  name: IncidentField;
  value: string;
  options: Array<{ value: T; label: string }>;
  error?: string;
  placeholder?: string;
  required?: boolean;
  onChange: (value: string) => void;
}) {
  const errorId = `${name}-error`;
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-medium text-neutral-800">{label} {required && <span aria-hidden="true">*</span>}</label>
      <select id={name} name={name} value={value} onChange={(event) => onChange(event.target.value)} required={required} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-neutral-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100">
        {placeholder && <option value="" disabled>{placeholder}</option>}
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}

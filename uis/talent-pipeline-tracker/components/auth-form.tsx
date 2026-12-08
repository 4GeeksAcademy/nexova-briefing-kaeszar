"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type AuthMode = "login" | "register";
type FieldErrors = Partial<Record<"email" | "password" | "name" | "phone" | "address", string>>;

const API_BASE_URL = (process.env.NEXT_PUBLIC_NEXOVA_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
const TOKEN_KEY = "nexova_access_token";

async function readApiError(response: Response): Promise<{ message: string; fields: FieldErrors }> {
  try {
    const payload = await response.json();
    if (Array.isArray(payload.detail)) {
      const fields: FieldErrors = {};
      for (const issue of payload.detail) {
        const field = issue.loc?.at(-1);
        if (["email", "password", "name", "phone", "address"].includes(field)) {
          fields[field as keyof FieldErrors] = issue.msg ?? "Revisa este campo.";
        }
      }
      return { message: "Revisa los campos indicados.", fields };
    }
    return {
      message: typeof payload.detail === "string" ? payload.detail : `La API respondió con un error (${response.status}).`,
      fields: {},
    };
  } catch {
    return { message: `La API respondió con un error (${response.status}).`, fields: {} };
  }
}

export default function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const isRegister = mode === "register";
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setFormError("");
    setIsSubmitting(true);

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();
    const phone = String(form.get("phone") ?? "").trim();
    const address = String(form.get("address") ?? "").trim();
    const validationErrors: FieldErrors = {};

    if (!email) validationErrors.email = "Introduce tu correo electrónico.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) validationErrors.email = "Introduce un correo electrónico válido.";
    if (!password) validationErrors.password = "Introduce tu contraseña.";
    else if (isRegister && password.length < 8) validationErrors.password = "La contraseña debe tener al menos 8 caracteres.";
    if (isRegister && name.length > 120) validationErrors.name = "El nombre no puede superar 120 caracteres.";
    if (isRegister && phone.length > 30) validationErrors.phone = "El teléfono no puede superar 30 caracteres.";
    if (isRegister && address.length > 250) validationErrors.address = "La dirección no puede superar 250 caracteres.";

    if (Object.keys(validationErrors).length) {
      setErrors(validationErrors);
      setIsSubmitting(false);
      return;
    }

    try {
      if (isRegister) {
        let registration: Response;
        try {
          registration = await fetch(`${API_BASE_URL}/users/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password, name: name || null, phone: phone || null, address: address || null }),
          });
        } catch {
          throw new Error("No se pudo conectar con el servicio de registro. Comprueba la conexión e inténtalo de nuevo.");
        }
        if (!registration.ok) {
          const apiError = await readApiError(registration);
          setErrors(apiError.fields);
          setFormError(Object.keys(apiError.fields).length ? "Revisa los campos indicados." : apiError.message);
          return;
        }
      }

      let login: Response;
      try {
        login = await fetch(`${API_BASE_URL}/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
      } catch {
        throw new Error(isRegister
          ? "La cuenta se creó, pero no se pudo iniciar sesión. Inténtalo desde la pantalla de acceso."
          : "No se pudo conectar con el servicio de autenticación. Comprueba la conexión e inténtalo de nuevo.");
      }

      if (!login.ok) {
        const apiError = await readApiError(login);
        setFormError(isRegister
          ? "La cuenta se creó, pero no se pudo iniciar sesión. Inténtalo desde la pantalla de acceso."
          : apiError.message);
        return;
      }

      const tokenResponse = await login.json();
      if (typeof tokenResponse.access_token !== "string" || !tokenResponse.access_token) {
        throw new Error("La respuesta de autenticación no contiene un token válido.");
      }

      window.localStorage.setItem(TOKEN_KEY, tokenResponse.access_token);
      router.replace("/");
      router.refresh();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "No se pudo completar la solicitud. Inténtalo de nuevo.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const inputClass = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100";

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 text-slate-900">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <Link href="/" className="text-sm font-semibold text-teal-800 hover:underline">Talent Pipeline Tracker</Link>
        <h1 className="mt-6 text-2xl font-bold">{isRegister ? "Crear cuenta" : "Iniciar sesión"}</h1>
        <p className="mt-2 text-sm text-slate-600">{isRegister ? "Registra una cuenta para acceder al pipeline." : "Accede a la gestión interna de candidaturas."}</p>

        {formError && <p role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{formError}</p>}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          {isRegister && <>
            <Field label="Nombre (opcional)" name="name" error={errors.name} className={inputClass} autoComplete="name" />
            <Field label="Teléfono (opcional)" name="phone" error={errors.phone} className={inputClass} autoComplete="tel" />
            <Field label="Dirección (opcional)" name="address" error={errors.address} className={inputClass} autoComplete="street-address" />
          </>}
          <Field label="Correo electrónico" name="email" error={errors.email} className={inputClass} type="email" autoComplete="email" required />
          <Field label="Contraseña" name="password" error={errors.password} className={inputClass} type="password" autoComplete={isRegister ? "new-password" : "current-password"} required minLength={isRegister ? 8 : undefined} />
          <button type="submit" disabled={isSubmitting} className="w-full rounded-lg bg-teal-800 px-4 py-3 font-semibold text-white hover:bg-teal-900 disabled:cursor-wait disabled:opacity-60">
            {isSubmitting ? "Procesando…" : isRegister ? "Crear cuenta" : "Entrar"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          {isRegister ? "¿Ya tienes una cuenta? " : "¿Aún no tienes una cuenta? "}
          <Link href={isRegister ? "/login" : "/register"} className="font-semibold text-teal-800 hover:underline">{isRegister ? "Inicia sesión" : "Regístrate"}</Link>
        </p>
      </section>
    </main>
  );
}

function Field({
  label,
  name,
  error,
  className,
  type = "text",
  ...inputProps
}: {
  label: string;
  name: keyof FieldErrors;
  error?: string;
  className: string;
  type?: string;
  autoComplete?: string;
  required?: boolean;
  minLength?: number;
}) {
  const errorId = `${name}-error`;
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-medium">{label}</label>
      <input id={name} name={name} type={type} className={className} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} {...inputProps} />
      {error && <p id={errorId} className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}

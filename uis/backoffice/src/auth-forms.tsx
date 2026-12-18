"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type AuthMode = "login" | "register";
type FieldErrors = Partial<Record<"email" | "password" | "name" | "phone" | "address", string>>;

const API_BASE_URL = "/api/backend";
const TOKEN_KEY = "nexova_access_token";

async function readApiError(response: Response): Promise<{ message: string; fields: FieldErrors }> {
  try {
    const payload: unknown = await response.json();
    if (payload && typeof payload === "object" && Array.isArray((payload as { detail?: unknown }).detail)) {
      const fields: FieldErrors = {};
      for (const issue of (payload as { detail: Array<{ loc?: unknown[] }> }).detail) {
        const field = issue.loc?.at(-1);
        if (typeof field === "string" && ["email", "password", "name", "phone", "address"].includes(field)) {
          fields[field as keyof FieldErrors] = "Revisa este campo.";
        }
      }
      return { message: "Revisa los campos indicados.", fields };
    }
  } catch {
    // Ignore malformed API bodies and use a safe message below.
  }
  if (response.status === 401) return { message: "El correo o la contraseña no son correctos.", fields: {} };
  if (response.status === 409) return { message: "No se pudo crear la cuenta con esos datos. Comprueba la información e inténtalo de nuevo.", fields: {} };
  return { message: "No se pudo completar la solicitud. Comprueba los datos e inténtalo de nuevo.", fields: {} };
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
      setFormError("Revisa los campos indicados.");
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
          setFormError("No se pudo conectar con el servicio de registro. Comprueba la conexión e inténtalo de nuevo.");
          return;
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
        setFormError(isRegister
          ? "La cuenta se creó, pero no se pudo iniciar sesión. Inténtalo desde la pantalla de acceso."
          : "No se pudo conectar con el servicio de autenticación. Comprueba la conexión e inténtalo de nuevo.");
        return;
      }

      if (!login.ok) {
        const apiError = await readApiError(login);
        setFormError(isRegister
          ? "La cuenta se creó, pero no se pudo iniciar sesión. Inténtalo desde la pantalla de acceso."
          : apiError.message);
        return;
      }

      let tokenResponse: unknown;
      try {
        tokenResponse = await login.json();
      } catch {
        setFormError("No se pudo completar el inicio de sesión. Inténtalo de nuevo.");
        return;
      }
      if (!tokenResponse || typeof tokenResponse !== "object" ||
          typeof (tokenResponse as { access_token?: unknown }).access_token !== "string" ||
          !(tokenResponse as { access_token: string }).access_token) {
        setFormError("No se pudo completar el inicio de sesión. Inténtalo de nuevo.");
        return;
      }

      try {
        window.localStorage.setItem(TOKEN_KEY, (tokenResponse as { access_token: string }).access_token);
      } catch {
        setFormError("No se pudo guardar la sesión en este navegador. Comprueba la configuración de almacenamiento e inténtalo de nuevo.");
        return;
      }
      router.replace("/");
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  const inputClass = "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-neutral-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100";

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-10">
      <section className="w-full max-w-lg rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
        <Link href="/" className="text-sm font-semibold text-primary-700 hover:underline">Nexova · Backoffice</Link>
        <h1 className="mt-6 text-2xl font-bold text-neutral-900">{isRegister ? "Crear cuenta" : "Iniciar sesión"}</h1>
        <p className="mt-2 text-sm text-neutral-600">{isRegister ? "Registra una cuenta para acceder al panel interno." : "Accede al panel interno de Nexova."}</p>

        {formError && <p role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{formError}</p>}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          {isRegister && <>
            <Field label="Nombre (opcional)" name="name" error={errors.name} className={inputClass} autoComplete="name" />
            <Field label="Teléfono (opcional)" name="phone" error={errors.phone} className={inputClass} autoComplete="tel" />
            <Field label="Dirección (opcional)" name="address" error={errors.address} className={inputClass} autoComplete="street-address" />
          </>}
          <Field label="Correo electrónico" name="email" error={errors.email} className={inputClass} type="email" autoComplete="email" required />
          <Field label="Contraseña" name="password" error={errors.password} className={inputClass} type="password" autoComplete={isRegister ? "new-password" : "current-password"} required minLength={isRegister ? 8 : undefined} />
          <button type="submit" disabled={isSubmitting} className="w-full rounded-lg bg-primary-700 px-4 py-3 font-semibold text-white hover:bg-primary-800 disabled:cursor-wait disabled:opacity-60">
            {isSubmitting ? "Procesando…" : isRegister ? "Crear cuenta" : "Entrar"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-neutral-600">
          {isRegister ? "¿Ya tienes una cuenta? " : "¿Aún no tienes una cuenta? "}
          <Link href={isRegister ? "/login" : "/register"} className="font-semibold text-primary-700 hover:underline">{isRegister ? "Inicia sesión" : "Regístrate"}</Link>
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
      <label htmlFor={name} className="block text-sm font-medium text-neutral-800">{label}</label>
      <input id={name} name={name} type={type} className={className} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} {...inputProps} />
      {error && <p id={errorId} className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}

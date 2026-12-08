"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

type CurrentUser = {
  id: number;
  email: string;
  profile: { name: string | null; phone: string | null; address: string | null } | null;
};

const API_BASE_URL = (process.env.NEXT_PUBLIC_NEXOVA_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
const TOKEN_KEY = "nexova_access_token";

export default function AccountProfile() {
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      const token = window.localStorage.getItem(TOKEN_KEY);
      if (!token) {
        router.replace("/login");
        return;
      }
      try {
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        if (!response.ok) {
          if (response.status === 401) {
            router.replace("/login");
            return;
          }
          const payload = await response.json().catch(() => null);
          throw new Error(typeof payload?.detail === "string" ? payload.detail : `No se pudo cargar el perfil (${response.status}).`);
        }
        const currentUser = (await response.json()) as CurrentUser;
        if (active) {
          setUser(currentUser);
          setName(currentUser.profile?.name ?? "");
          setPhone(currentUser.profile?.phone ?? "");
          setAddress(currentUser.profile?.address ?? "");
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "No se pudo cargar el perfil.");
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void loadProfile();
    return () => { active = false; };
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError("");
    setNotice("");
    setIsSaving(true);
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setError("Tu sesión no está disponible. Inicia sesión de nuevo.");
      setIsSaving(false);
      return;
    }
    try {
      const response = await fetch(`${API_BASE_URL}/profiles/${user.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: name.trim() || null, phone: phone.trim() || null, address: address.trim() || null }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(typeof payload?.detail === "string" ? payload.detail : `No se pudieron guardar los cambios (${response.status}).`);
      }
      const profile = await response.json();
      setUser({ ...user, profile });
      setNotice("Los datos de perfil se guardaron correctamente.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron guardar los cambios.");
    } finally {
      setIsSaving(false);
    }
  }

  const inputClass = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100";

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:px-8">
      <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <Link href="/" className="text-sm font-semibold text-teal-800 hover:underline">← Volver al pipeline</Link>
        <h1 className="mt-5 text-2xl font-bold">Mi perfil</h1>
        <p className="mt-2 text-sm text-slate-600">Consulta y actualiza tus datos de contacto.</p>
        {isLoading ? <p role="status" className="mt-6 text-sm text-slate-600">Cargando perfil…</p> : error && !user ? (
          <div role="alert" className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error} <Link href="/login" className="font-semibold underline">Iniciar sesión</Link></div>
        ) : user ? (
          <>
            {error && <p role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            {notice && <p role="status" className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
            <form onSubmit={saveProfile} className="mt-6 space-y-4">
              <div>
                <label htmlFor="profile-email" className="block text-sm font-medium">Correo electrónico</label>
                <input id="profile-email" value={user.email} readOnly className={`${inputClass} bg-slate-100 text-slate-600`} />
              </div>
              <div>
                <label htmlFor="profile-name" className="block text-sm font-medium">Nombre</label>
                <input id="profile-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} className={inputClass} autoComplete="name" />
              </div>
              <div>
                <label htmlFor="profile-phone" className="block text-sm font-medium">Teléfono</label>
                <input id="profile-phone" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={30} className={inputClass} autoComplete="tel" />
              </div>
              <div>
                <label htmlFor="profile-address" className="block text-sm font-medium">Dirección</label>
                <input id="profile-address" value={address} onChange={(event) => setAddress(event.target.value)} maxLength={250} className={inputClass} autoComplete="street-address" />
              </div>
              <button type="submit" disabled={isSaving} className="rounded-lg bg-teal-800 px-5 py-2.5 font-semibold text-white hover:bg-teal-900 disabled:cursor-wait disabled:opacity-60">{isSaving ? "Guardando…" : "Guardar cambios"}</button>
            </form>
          </>
        ) : null}
      </section>
    </main>
  );
}

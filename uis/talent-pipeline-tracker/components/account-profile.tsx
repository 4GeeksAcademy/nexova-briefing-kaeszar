"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { fetchProtectedNexovaApi } from "@/lib/nexova-api";

type CurrentUser = {
  id: number;
  email: string;
  profile: { name: string | null; phone: string | null; address: string | null } | null;
};

const API_BASE_URL = (process.env.NEXT_PUBLIC_NEXOVA_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

export default function AccountProfile() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      try {
        const response = await fetchProtectedNexovaApi(`${API_BASE_URL}/auth/me`, {
          cache: "no-store",
        });
        if (!response.ok) throw new Error("load-failed");
        const payload: unknown = await response.json();
        if (!payload || typeof payload !== "object" || typeof (payload as CurrentUser).email !== "string") throw new Error("invalid-response");
        const currentUser = payload as CurrentUser;
        if (active) {
          setUser(currentUser);
          setName(currentUser.profile?.name ?? "");
          setPhone(currentUser.profile?.phone ?? "");
          setAddress(currentUser.profile?.address ?? "");
        }
      } catch {
        if (active) setError("No se pudo cargar el perfil. Comprueba la conexión e inténtalo de nuevo.");
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void loadProfile();
    return () => { active = false; };
  }, [retry]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError("");
    setNotice("");
    setIsSaving(true);
    try {
      const response = await fetchProtectedNexovaApi(`${API_BASE_URL}/profiles/me`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() || null, phone: phone.trim() || null, address: address.trim() || null }),
      });
      if (!response.ok) throw new Error("save-failed");
      const profile = await response.json();
      setUser({ ...user, profile });
      setNotice("Los datos de perfil se guardaron correctamente.");
    } catch {
      setError("No se pudieron guardar los cambios. Revisa la conexión e inténtalo de nuevo.");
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
          <div role="alert" className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error} <button type="button" onClick={() => { setError(""); setIsLoading(true); setRetry((value) => value + 1); }} className="ml-2 font-semibold underline">Reintentar</button> <Link href="/login" className="ml-2 font-semibold underline">Iniciar sesión</Link></div>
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

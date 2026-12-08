"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { fetchProtectedNexovaApi } from "@/lib/nexova-api";

const API_BASE_URL = (process.env.NEXT_PUBLIC_NEXOVA_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
const PUBLIC_PATHS = new Set(["/login", "/register"]);

type GuardState = "checking" | "authenticated" | "unavailable";

export default function AuthRouteGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [state, setState] = useState<GuardState>("checking");
  const [verifiedPath, setVerifiedPath] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const isPublicPath = PUBLIC_PATHS.has(pathname);

  useEffect(() => {
    if (isPublicPath) return;

    let active = true;
    async function verifySession() {
      setState("checking");
      try {
        const response = await fetchProtectedNexovaApi(`${API_BASE_URL}/auth/me`, {
          cache: "no-store",
        });
        if (!active) return;
        if (response.ok) {
          setVerifiedPath(pathname);
          setState("authenticated");
          return;
        }
        setState("unavailable");
      } catch {
        if (active) setState("unavailable");
      }
    }

    void verifySession();
    return () => { active = false; };
  }, [isPublicPath, pathname, retry, router]);

  if (isPublicPath) return children;
  if (state === "authenticated" && verifiedPath === pathname) return children;
  if (state === "unavailable") {
    return (
      <div role="alert" className="mx-auto max-w-lg rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
        <p>No se pudo verificar la sesión con la API. Comprueba la conexión e inténtalo de nuevo.</p>
        <button type="button" onClick={() => setRetry((attempt) => attempt + 1)} className="mt-4 rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white hover:bg-teal-900">
          Reintentar
        </button>
      </div>
    );
  }
  return <p role="status" className="p-6 text-sm text-slate-600">Verificando sesión…</p>;
}

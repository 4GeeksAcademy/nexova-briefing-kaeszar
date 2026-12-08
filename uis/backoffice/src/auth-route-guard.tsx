"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

const API_BASE_URL = (process.env.NEXT_PUBLIC_NEXOVA_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
const TOKEN_KEY = "nexova_access_token";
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
        if (!active) return;
        if (response.ok) {
          setVerifiedPath(pathname);
          setState("authenticated");
          return;
        }
        if (response.status === 401 || response.status === 403) {
          window.localStorage.removeItem(TOKEN_KEY);
          router.replace("/login");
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
        <button type="button" onClick={() => setRetry((attempt) => attempt + 1)} className="mt-4 rounded-lg bg-primary-800 px-4 py-2 font-semibold text-white hover:bg-primary-900">
          Reintentar
        </button>
      </div>
    );
  }
  return <p role="status" className="p-6 text-sm text-neutral-600">Verificando sesión…</p>;
}

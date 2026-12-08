"use client";

import { useRouter } from "next/navigation";

const TOKEN_KEY = "nexova_access_token";

export default function LogoutButton() {
  const router = useRouter();

  function logout() {
    window.localStorage.removeItem(TOKEN_KEY);
    router.replace("/login");
  }

  return (
    <button type="button" onClick={logout} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
      Cerrar sesión
    </button>
  );
}

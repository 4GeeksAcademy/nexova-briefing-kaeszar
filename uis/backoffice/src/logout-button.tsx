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
    <button type="button" onClick={logout} className="mt-3 w-full rounded-lg border border-primary-700 px-3 py-2 text-left text-sm text-primary-200 hover:bg-primary-800 hover:text-white">
      Cerrar sesión
    </button>
  );
}

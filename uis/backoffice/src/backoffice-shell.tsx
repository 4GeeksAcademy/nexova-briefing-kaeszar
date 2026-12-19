"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import LogoutButton from "./logout-button";

const PUBLIC_PATHS = new Set(["/login", "/register"]);

export default function BackofficeShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (PUBLIC_PATHS.has(pathname)) return children;

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-64 flex-col bg-primary-900 text-white">
        <div className="border-b border-primary-800 p-6">
          <h1 className="text-lg font-bold tracking-tight">
            <span className="text-accent-400">N</span> Nexova
          </h1>
          <p className="mt-1 text-xs text-primary-300">Backoffice</p>
        </div>
        <nav className="flex-1 space-y-1 p-4">
          <Link href="/" className="block rounded-lg bg-primary-800 px-3 py-2 text-sm font-medium text-white">Dashboard</Link>
          <a href="/departments" className="block rounded-lg px-3 py-2 text-sm text-primary-200 hover:bg-primary-800">Departamentos</a>
          <a href="/kpis" className="block rounded-lg px-3 py-2 text-sm text-primary-200 hover:bg-primary-800">KPIs</a>
          <a href="/incidents" className="block rounded-lg px-3 py-2 text-sm text-primary-200 hover:bg-primary-800">Incidencias</a>
          <a href="/incidents/new" className="block rounded-lg px-3 py-2 pl-6 text-sm text-primary-200 hover:bg-primary-800">Registrar incidencia</a>
          <a href="/suppliers" className="block rounded-lg px-3 py-2 text-sm text-primary-200 hover:bg-primary-800">Proveedores</a>
          <a href="/account/profile" className="block rounded-lg px-3 py-2 text-sm text-primary-200 hover:bg-primary-800">Mi perfil</a>
        </nav>
        <div className="border-t border-primary-800 p-4">
          <p className="text-xs text-primary-400">v0.1.0</p>
          <LogoutButton />
        </div>
      </aside>
      <main className="flex-1 p-8">{children}</main>
    </div>
  );
}

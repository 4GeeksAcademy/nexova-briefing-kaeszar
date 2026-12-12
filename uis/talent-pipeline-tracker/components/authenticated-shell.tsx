"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import LogoutButton from "@/components/logout-button";

const PUBLIC_PATHS = new Set(["/login", "/register"]);

export default function AuthenticatedShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (PUBLIC_PATHS.has(pathname)) return children;

  return (
    <>
      <div className="flex justify-end border-b border-slate-200 bg-white px-4 py-3 sm:px-8">
        <LogoutButton />
      </div>
      {children}
    </>
  );
}

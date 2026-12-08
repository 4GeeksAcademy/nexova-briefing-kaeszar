import type { Metadata } from "next";
import AuthRouteGuard from "../auth-route-guard";
import BackofficeShell from "../backoffice-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nexova Solutions — Backoffice",
  description: "Panel de gestión interna de Nexova Solutions",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body className="bg-neutral-50 text-neutral-900 antialiased">
        <div className="flex min-h-screen">
          <BackofficeShell>
            <AuthRouteGuard>{children}</AuthRouteGuard>
          </BackofficeShell>
        </div>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import AuthRouteGuard from "@/components/auth-route-guard";
import AuthenticatedShell from "@/components/authenticated-shell";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Talent Pipeline Tracker",
  description: "Gestión interna de candidaturas de Nexova.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Suspense fallback={<p role="status" className="p-6 text-sm text-slate-600">Cargando…</p>}>
          <AuthenticatedShell>
            <AuthRouteGuard>{children}</AuthRouteGuard>
          </AuthenticatedShell>
        </Suspense>
      </body>
    </html>
  );
}

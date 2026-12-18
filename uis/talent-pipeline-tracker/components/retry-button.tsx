"use client";

import { useRouter } from "next/navigation";

export default function RetryButton({ className = "" }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => router.refresh()}
      className={`mt-4 rounded-lg border border-rose-300 px-4 py-2 text-sm font-semibold text-rose-900 hover:bg-rose-100 ${className}`}
    >
      Reintentar
    </button>
  );
}
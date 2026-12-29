"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getInventoryProducts, type InventoryProduct } from "@/lib/inventory";

type ProductsState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "loaded"; products: InventoryProduct[] };

function stockLevel(stock: number) {
  // Stock 0 is exhausted, 1–4 is low, and 5 or more is healthy.
  if (stock <= 0) return { label: "Agotado", className: "bg-red-100 text-red-800" };
  if (stock < 5) return { label: "Bajo", className: "bg-amber-100 text-amber-800" };
  return { label: "Disponible", className: "bg-green-100 text-green-800" };
}

export default function InventoryProductsPage() {
  const [state, setState] = useState<ProductsState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadProducts() {
      try {
        const products = await getInventoryProducts();
        if (active) setState({ status: "loaded", products });
      } catch (error) {
        if (active) {
          setState({
            status: "error",
            message: error instanceof Error ? error.message : "No se pudieron cargar los productos.",
          });
        }
      }
    }

    void loadProducts();
    return () => { active = false; };
  }, [attempt]);

  function retry() {
    setState({ status: "loading" });
    setAttempt((current) => current + 1);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <header>
        <p className="text-sm font-semibold uppercase tracking-widest text-accent-600">Inventario</p>
        <h1 className="mt-2 text-3xl font-bold text-neutral-900">Productos</h1>
        <p className="mt-2 text-neutral-500">Consulta el stock actual de cada producto.</p>
      </header>

      {state.status === "loading" && <p role="status">Cargando productos…</p>}
      {state.status === "error" && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <p>{state.message}</p>
          <button type="button" onClick={retry} className="mt-2 font-semibold underline">
            Reintentar
          </button>
        </div>
      )}
      {state.status === "loaded" && (
        state.products.length === 0 ? (
          <p>No hay productos registrados.</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-neutral-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-neutral-50 text-neutral-700">
                <tr>
                  <th scope="col" className="px-5 py-3">Producto</th>
                  <th scope="col" className="px-5 py-3">SKU</th>
                  <th scope="col" className="px-5 py-3">Stock actual</th>
                  <th scope="col" className="px-5 py-3">Estado</th>
                  <th scope="col" className="px-5 py-3">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {state.products.map((product) => {
                  const level = stockLevel(product.current_stock);
                  return (
                    <tr key={product.id}>
                      <td className="px-5 py-4 font-medium text-neutral-900">{product.name}</td>
                      <td className="px-5 py-4">{product.sku}</td>
                      <td className="px-5 py-4">{product.current_stock}</td>
                      <td className="px-5 py-4">
                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${level.className}`}>
                          {level.label}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-4">
                          <Link href={`/backoffice/inventory/orders/inbound?product_id=${product.id}`} className="font-semibold text-primary-800 underline">
                            Registrar entrada
                          </Link>
                          <Link href={`/backoffice/inventory/orders/outbound?product_id=${product.id}`} className="font-semibold text-primary-800 underline">
                            Registrar salida
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}

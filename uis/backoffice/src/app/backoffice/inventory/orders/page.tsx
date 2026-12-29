"use client";

import { useEffect, useState } from "react";
import { getInventoryOrders, type InventoryMovement } from "@/lib/inventory";

type OrdersState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "loaded"; orders: InventoryMovement[] };

const orderTypes: Record<InventoryMovement["order_type"], { label: string; className: string }> = {
  inbound: { label: "Entrada", className: "bg-green-100 text-green-800" },
  outbound: { label: "Salida", className: "bg-amber-100 text-amber-800" },
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Fecha no válida";
  return new Intl.DateTimeFormat("es", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

export default function InventoryOrdersPage() {
  const [state, setState] = useState<OrdersState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadOrders() {
      try {
        const orders = await getInventoryOrders();
        if (active) setState({ status: "loaded", orders });
      } catch (error) {
        if (active) {
          setState({
            status: "error",
            message: error instanceof Error ? error.message : "No se pudo cargar el historial de órdenes.",
          });
        }
      }
    }

    void loadOrders();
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
        <h1 className="mt-2 text-3xl font-bold text-neutral-900">Historial de órdenes</h1>
        <p className="mt-2 text-neutral-500">Consulta las entradas y salidas de stock registradas.</p>
      </header>

      {state.status === "loading" && <p role="status">Cargando órdenes…</p>}
      {state.status === "error" && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <p>{state.message}</p>
          <button type="button" onClick={retry} className="mt-2 font-semibold underline">Reintentar</button>
        </div>
      )}
      {state.status === "loaded" && (
        state.orders.length === 0 ? (
          <p>No hay órdenes registradas.</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-neutral-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-neutral-50 text-neutral-700">
                <tr>
                  <th scope="col" className="px-5 py-3">Producto</th>
                  <th scope="col" className="px-5 py-3">Cantidad</th>
                  <th scope="col" className="px-5 py-3">Tipo de orden</th>
                  <th scope="col" className="px-5 py-3">Fecha de creación</th>
                  <th scope="col" className="px-5 py-3">Usuario (UUID)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {state.orders.map((order) => {
                  const orderType = orderTypes[order.order_type];
                  return (
                    <tr key={`${order.order_type}-${order.id}`}>
                      <td className="px-5 py-4 font-medium text-neutral-900">{order.product_name}</td>
                      <td className="px-5 py-4">{order.quantity}</td>
                      <td className="px-5 py-4">
                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${orderType?.className ?? "bg-neutral-100 text-neutral-800"}`}>
                          {orderType?.label ?? "Tipo desconocido"}
                        </span>
                      </td>
                      <td className="px-5 py-4">{formatDate(order.created_at)}</td>
                      <td className="px-5 py-4">{order.user_uuid}</td>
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

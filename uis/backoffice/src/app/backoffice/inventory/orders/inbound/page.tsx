"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  createInboundOrder,
  getInventoryProducts,
  type InventoryProduct,
} from "@/lib/inventory";

type ProductsState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "loaded"; products: InventoryProduct[] };

export default function InboundOrderPage() {
  const [productsState, setProductsState] = useState<ProductsState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProducts() {
      try {
        const products = await getInventoryProducts();
        if (!active) return;
        const requestedId = new URLSearchParams(window.location.search).get("product_id");
        if (requestedId && products.some((product) => String(product.id) === requestedId)) {
          setProductId(requestedId);
        }
        setProductsState({ status: "loaded", products });
      } catch (loadError) {
        if (active) {
          setProductsState({
            status: "error",
            message: loadError instanceof Error ? loadError.message : "No se pudieron cargar los productos.",
          });
        }
      }
    }

    void loadProducts();
    return () => { active = false; };
  }, [attempt]);

  function retry() {
    setProductsState({ status: "loading" });
    setAttempt((current) => current + 1);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const selectedProduct = productsState.status === "loaded"
      ? productsState.products.find((product) => String(product.id) === productId)
      : undefined;
    const parsedQuantity = Number(quantity);
    if (!selectedProduct || !Number.isSafeInteger(parsedQuantity) || parsedQuantity <= 0) {
      setError("Selecciona un producto e introduce una cantidad entera mayor que cero.");
      return;
    }

    setSubmitting(true);
    try {
      await createInboundOrder({ product_id: selectedProduct.id, quantity: parsedQuantity });
      setProductId("");
      setQuantity("");
      setSuccess("La entrada de stock se registró correctamente.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "No se pudo registrar la entrada de stock.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header>
        <p className="text-sm font-semibold uppercase tracking-widest text-accent-600">Inventario</p>
        <h1 className="mt-2 text-3xl font-bold text-neutral-900">Registrar entrada de stock</h1>
        <p className="mt-2 text-neutral-500">Registra las unidades recibidas de un producto.</p>
      </header>

      {productsState.status === "loading" && <p role="status">Cargando productos…</p>}
      {productsState.status === "error" && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <p>{productsState.message}</p>
          <button type="button" onClick={retry} className="mt-2 font-semibold underline">Reintentar</button>
        </div>
      )}
      {productsState.status === "loaded" && (
        productsState.products.length === 0 ? (
          <p>No hay productos disponibles para registrar una entrada.</p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
            {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
            {success && <p role="status" className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">{success}</p>}
            <label className="block text-sm font-medium text-neutral-700">
              Producto
              <select
                required
                value={productId}
                onChange={(event) => setProductId(event.target.value)}
                disabled={submitting}
                className="mt-1 block w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 font-normal"
              >
                <option value="">Selecciona un producto</option>
                {productsState.products.map((product) => (
                  <option key={product.id} value={product.id}>{product.name}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium text-neutral-700">
              Cantidad
              <input
                type="number"
                required
                min="1"
                step="1"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                disabled={submitting}
                className="mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2 font-normal"
              />
            </label>
            <button type="submit" disabled={submitting} className="rounded-lg bg-primary-800 px-4 py-2 font-semibold text-white disabled:opacity-60">
              {submitting ? "Registrando…" : "Registrar entrada"}
            </button>
          </form>
        )
      )}
    </div>
  );
}

"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  createOutboundOrder,
  getInventoryProducts,
  InventoryApiError,
  type InventoryProduct,
} from "@/lib/inventory";

type ProductsState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "loaded"; products: InventoryProduct[] };

type StockState =
  | { status: "idle" | "loading" }
  | { status: "error"; message: string }
  | { status: "loaded"; quantity: number };

export default function OutboundOrderPage() {
  const [productsState, setProductsState] = useState<ProductsState>({ status: "loading" });
  const [productsAttempt, setProductsAttempt] = useState(0);
  const [productId, setProductId] = useState("");
  const [stockState, setStockState] = useState<StockState>({ status: "idle" });
  const [stockAttempt, setStockAttempt] = useState(0);
  const [quantity, setQuantity] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [quantityError, setQuantityError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProducts() {
      try {
        const products = await getInventoryProducts();
        if (!active) return;
        const requestedId = new URLSearchParams(window.location.search).get("product_id");
        if (requestedId && products.some((product) => String(product.id) === requestedId)) {
          setStockState({ status: "loading" });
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
  }, [productsAttempt]);

  useEffect(() => {
    if (!productId) return;
    let active = true;

    async function loadStock() {
      try {
        const products = await getInventoryProducts();
        if (!active) return;
        const product = products.find((item) => String(item.id) === productId);
        if (!product) {
          setStockState({ status: "error", message: "El producto seleccionado ya no está disponible." });
          return;
        }
        setStockState({ status: "loaded", quantity: product.current_stock });
      } catch (loadError) {
        if (active) {
          setStockState({
            status: "error",
            message: loadError instanceof Error ? loadError.message : "No se pudo consultar el stock.",
          });
        }
      }
    }

    void loadStock();
    return () => { active = false; };
  }, [productId, stockAttempt]);

  function selectProduct(value: string) {
    setProductId(value);
    setStockState({ status: value ? "loading" : "idle" });
    setQuantity("");
    setError("");
    setQuantityError("");
    setSuccess("");
  }

  const exceedsStock = stockState.status === "loaded"
    && quantity !== ""
    && Number(quantity) > stockState.quantity;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setQuantityError("");
    setSuccess("");

    const selectedProduct = productsState.status === "loaded"
      ? productsState.products.find((product) => String(product.id) === productId)
      : undefined;
    const parsedQuantity = Number(quantity);
    if (!selectedProduct || stockState.status !== "loaded") {
      setError("Selecciona un producto y espera a que se consulte su stock.");
      return;
    }
    if (!Number.isSafeInteger(parsedQuantity) || parsedQuantity <= 0) {
      setQuantityError("Introduce una cantidad entera mayor que cero.");
      return;
    }
    if (parsedQuantity > stockState.quantity) {
      setQuantityError("La cantidad supera el stock disponible.");
      return;
    }

    setSubmitting(true);
    try {
      await createOutboundOrder({ product_id: selectedProduct.id, quantity: parsedQuantity });
      setProductId("");
      setStockState({ status: "idle" });
      setQuantity("");
      setSuccess("La salida de stock se registró correctamente.");
    } catch (submitError) {
      if (submitError instanceof InventoryApiError && submitError.status === 400) {
        setQuantityError(submitError.message);
      } else {
        setError(submitError instanceof Error ? submitError.message : "No se pudo registrar la salida de stock.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header>
        <p className="text-sm font-semibold uppercase tracking-widest text-accent-600">Inventario</p>
        <h1 className="mt-2 text-3xl font-bold text-neutral-900">Registrar salida de stock</h1>
        <p className="mt-2 text-neutral-500">Registra las unidades consumidas o retiradas de un producto.</p>
      </header>

      {productsState.status === "loading" && <p role="status">Cargando productos…</p>}
      {productsState.status === "error" && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <p>{productsState.message}</p>
          <button type="button" onClick={() => {
            setProductsState({ status: "loading" });
            setProductsAttempt((current) => current + 1);
          }} className="mt-2 font-semibold underline">Reintentar</button>
        </div>
      )}
      {productsState.status === "loaded" && (
        productsState.products.length === 0 ? (
          <p>No hay productos disponibles para registrar una salida.</p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
            {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
            {success && <p role="status" className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">{success}</p>}
            <label className="block text-sm font-medium text-neutral-700">
              Producto
              <select required value={productId} onChange={(event) => selectProduct(event.target.value)} disabled={submitting}
                className="mt-1 block w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 font-normal">
                <option value="">Selecciona un producto</option>
                {productsState.products.map((product) => (
                  <option key={product.id} value={product.id}>{product.name}</option>
                ))}
              </select>
            </label>

            {stockState.status === "loading" && <p role="status">Consultando stock disponible…</p>}
            {stockState.status === "error" && (
              <div role="alert" className="text-sm text-red-800">
                <p>{stockState.message}</p>
                <button type="button" onClick={() => {
                  setStockState({ status: "loading" });
                  setStockAttempt((current) => current + 1);
                }} className="mt-2 font-semibold underline">Reintentar consulta</button>
              </div>
            )}
            {stockState.status === "loaded" && (
              <p className="text-sm font-semibold text-neutral-700">Stock disponible: {stockState.quantity}</p>
            )}

            <label className="block text-sm font-medium text-neutral-700">
              Cantidad
              <input type="number" required min="1" step="1" value={quantity}
                onChange={(event) => { setQuantity(event.target.value); setQuantityError(""); }}
                disabled={submitting || stockState.status !== "loaded"}
                aria-invalid={Boolean(quantityError || exceedsStock)}
                aria-describedby={quantityError || exceedsStock ? "quantity-error" : undefined}
                className="mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2 font-normal disabled:bg-neutral-100"
              />
            </label>
            {(quantityError || exceedsStock) && (
              <p id="quantity-error" role="alert" className="text-sm text-red-800">
                {quantityError || "La cantidad supera el stock disponible."}
              </p>
            )}
            <button type="submit" disabled={submitting || stockState.status !== "loaded" || exceedsStock}
              className="rounded-lg bg-primary-800 px-4 py-2 font-semibold text-white disabled:opacity-60">
              {submitting ? "Registrando…" : "Registrar salida"}
            </button>
          </form>
        )
      )}
    </div>
  );
}

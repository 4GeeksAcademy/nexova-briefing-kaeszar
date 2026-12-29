import { fetchProtectedApi } from "@/nexova-api";

const API_BASE_URL = "/api/backend/inventory";

export interface InventoryProduct {
  id: number;
  name: string;
  sku: string;
  current_stock: number;
}

export interface InventoryMovement {
  id: number;
  order_type: "inbound" | "outbound";
  product_id: number;
  product_name: string;
  sku: string;
  quantity: number;
  created_at: string;
  user_uuid: string;
}

export interface InventoryMovementResponse {
  id: number;
  product_id: number;
  quantity: number;
  created_at: string;
  user_uuid: string;
}

export interface InventoryMovementPayload {
  product_id: number;
  quantity: number;
}

interface ApiErrorDetail {
  message?: unknown;
  errors?: unknown;
}

interface ApiErrorBody {
  detail?: unknown;
  message?: unknown;
}

export class InventoryApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "InventoryApiError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getErrorMessage(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (!isRecord(value)) return undefined;

  const detail = value.detail as ApiErrorDetail | undefined;
  if (isRecord(detail) && typeof detail.message === "string" && detail.message.trim()) {
    return detail.message.trim();
  }
  if (typeof value.message === "string" && value.message.trim()) return value.message.trim();

  const errors = isRecord(detail) ? detail.errors : undefined;
  if (Array.isArray(errors)) {
    const messages = errors
      .map((error) => {
        if (!isRecord(error)) return undefined;
        const field = typeof error.field === "string" ? error.field : undefined;
        const message = typeof error.message === "string" ? error.message : undefined;
        return message ? (field ? `${field}: ${message}` : message) : undefined;
      })
      .filter((message): message is string => Boolean(message));
    if (messages.length) return messages.join(" ");
  }

  if (typeof value.detail === "string" && value.detail.trim()) return value.detail.trim();
  return undefined;
}

async function ensureSuccess(response: Response): Promise<void> {
  if (response.ok) return;

  let body: ApiErrorBody | unknown;
  try {
    body = await response.json();
  } catch {
    body = undefined;
  }

  const message = getErrorMessage(body);
  throw new InventoryApiError(
    message ?? `No se pudo completar la operación de inventario (error ${response.status}).`,
    response.status,
  );
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetchProtectedApi(`${API_BASE_URL}${path}`, { cache: "no-store" });
  await ensureSuccess(response);
  return response.json() as Promise<T>;
}

async function postJson<T>(path: string, payload: InventoryMovementPayload): Promise<T> {
  const response = await fetchProtectedApi(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  await ensureSuccess(response);
  return response.json() as Promise<T>;
}

export function getInventoryProducts(): Promise<InventoryProduct[]> {
  return getJson<InventoryProduct[]>("/products");
}

export function getInventoryOrders(): Promise<InventoryMovement[]> {
  return getJson<InventoryMovement[]>("/orders");
}

export function createInboundOrder(payload: InventoryMovementPayload): Promise<InventoryMovementResponse> {
  return postJson<InventoryMovementResponse>("/orders/inbound", payload);
}

export function createOutboundOrder(payload: InventoryMovementPayload): Promise<InventoryMovementResponse> {
  return postJson<InventoryMovementResponse>("/orders/outbound", payload);
}

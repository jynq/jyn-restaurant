import { ERROR_CODES, type ErrorCode, type Order, type OrderStatus } from "@jyn-restaurant/shared";

export type ClientErrorCode = ErrorCode | "offline" | "unknown";

export class ApiError extends Error {
  constructor(readonly code: ClientErrorCode, readonly status: number) {
    super(code);
  }
}

export const errorCode = (error: unknown): ClientErrorCode => (error instanceof ApiError ? error.code : "unknown");

const isErrorCode = (value: unknown): value is ErrorCode => (ERROR_CODES as readonly unknown[]).includes(value);

async function call<T>(method: "GET" | "POST", path: string, body?: unknown, token?: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers: { ...(body ? { "content-type": "application/json" } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    throw new ApiError("offline", 0);
  }
  const data = (await response.json().catch(() => ({}))) as T & { error?: unknown };
  if (!response.ok) throw new ApiError(isErrorCode(data.error) ? data.error : "unknown", response.status);
  return data;
}

export interface OrderRequest {
  id: string;
  guest: string;
  table: number;
  items: { id: string; qty: number }[];
  note: string;
  simulateOnSite?: boolean;
}

export const createDemo = () => call<{ restaurant: string; token: string }>("POST", "demo");
export const checkRestaurant = (restaurant: string) => call("GET", `restaurants/${restaurant}`);
export const login = (restaurant: string, password: string) => call<{ token: string }>("POST", `restaurants/${restaurant}/login`, { password });
export const sendOrder = (restaurant: string, order: OrderRequest) => call<{ order: Order }>("POST", `restaurants/${restaurant}/orders`, order);
export const changeStatus = (restaurant: string, token: string, id: string, from: OrderStatus, to: OrderStatus) =>
  call("POST", `restaurants/${restaurant}/orders/${id}/status`, { from, to }, token);
export const saveNetwork = (restaurant: string, token: string) => call("POST", `restaurants/${restaurant}/network`, undefined, token);

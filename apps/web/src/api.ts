import type { Order, OrderStatus } from "@jyn-restaurant/shared";

/** Błąd z serwera ma `status`; brak odpowiedzi (brak sieci) ma `status` 0. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function call<T>(method: "GET" | "POST", path: string, body?: unknown, token?: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method,
      headers: { ...(body ? { "content-type": "application/json" } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    throw new ApiError("Brak połączenia. Sprawdź internet i spróbuj ponownie.", 0);
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ApiError(data.error ?? "Coś poszło nie tak. Spróbuj ponownie.", res.status);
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
export const checkRestaurant = (r: string) => call("GET", `restaurants/${r}`);
export const login = (r: string, password: string) => call<{ token: string }>("POST", `restaurants/${r}/login`, { password });
export const sendOrder = (r: string, order: OrderRequest) => call<{ order: Order }>("POST", `restaurants/${r}/orders`, order);
export const changeStatus = (r: string, token: string, id: string, from: OrderStatus, to: OrderStatus) =>
  call("POST", `restaurants/${r}/orders/${id}/status`, { from, to }, token);
export const saveNetwork = (r: string, token: string) => call("POST", `restaurants/${r}/network`, undefined, token);

import { dishById } from "./menu";

export const ORDER_STATUSES = ["new", "cooking", "ready", "served", "rejected"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Co kuchnia może zrobić z zamówieniem. */
const FORWARD: Record<OrderStatus, OrderStatus[]> = {
  new: ["cooking", "rejected"],
  cooking: ["ready"],
  ready: ["served"],
  served: [],
  rejected: [],
};

/** Krok naprzód albo cofnięcie jednego kroku (pomyłkowe kliknięcie w kuchni). */
export const canChangeStatus = (from: OrderStatus, to: OrderStatus) =>
  FORWARD[from].includes(to) || FORWARD[to].includes(from);

export const isActive = (s: OrderStatus) => s === "new" || s === "cooking" || s === "ready";

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  qty: number;
}

export interface Order {
  id: string;
  number: number;
  table: number;
  items: OrderItem[];
  note: string;
  status: OrderStatus;
  /** true = wysłane z sieci lokalu; false = obsługa ma sprawdzić stolik. */
  onSite: boolean;
  createdAt: number;
}

export const TABLE_COUNT = 20;
export const MAX_QTY = 20;
export const MAX_NOTE = 140;
/** Tyle nieprzyjętych zamówień może naraz czekać z jednego stolika. */
export const MAX_WAITING_PER_TABLE = 3;

export const isTable = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= TABLE_COUNT;

/** Identyfikator zamówienia i gościa: losowy UUID. */
export const isUuid = (s: unknown): s is string =>
  typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);

export interface NewOrder {
  id: string;
  guest: string;
  table: number;
  items: OrderItem[];
  note: string;
}

export type ParseResult = { ok: true; order: NewOrder } | { ok: false; error: string };

/** Sprawdza zamówienie z telefonu. Nazwy i ceny bierze z menu, nigdy od klienta. */
export function parseNewOrder(body: Record<string, unknown>): ParseResult {
  const fail = (error: string): ParseResult => ({ ok: false, error });
  if (!isUuid(body.id) || !isUuid(body.guest)) return fail("Nieprawidłowe zamówienie. Odśwież stronę.");
  if (!isTable(body.table)) return fail("Nie ma takiego stolika. Zeskanuj kod jeszcze raz.");
  if (!Array.isArray(body.items) || body.items.length === 0) return fail("Koszyk jest pusty.");

  const items: OrderItem[] = [];
  for (const raw of body.items as unknown[]) {
    const { id, qty } = (raw && typeof raw === "object" ? raw : {}) as { id?: unknown; qty?: unknown };
    const dish = typeof id === "string" ? dishById(id) : undefined;
    if (!dish || items.some((i) => i.id === dish.id)) return fail("Menu się zmieniło. Odśwież stronę.");
    if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) {
      return fail(`Jednego dania można zamówić od 1 do ${MAX_QTY} sztuk.`);
    }
    items.push({ id: dish.id, name: dish.name, price: dish.price, qty });
  }
  const note = typeof body.note === "string" ? body.note.trim().slice(0, MAX_NOTE) : "";
  return { ok: true, order: { id: body.id, guest: body.guest, table: body.table, items, note } };
}

export const orderTotal = (items: Pick<OrderItem, "price" | "qty">[]) => items.reduce((s, i) => s + i.price * i.qty, 0);
